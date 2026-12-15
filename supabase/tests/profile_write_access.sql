\set ON_ERROR_STOP on
-- Run from an empty disposable PostgreSQL database as postgres.
-- The fixture deliberately requires a new auth schema and new public tables.
begin;

create schema auth;
create role anon;
create role authenticated;
create role service_role;

create function auth.uid() returns uuid language sql stable
as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant usage on schema auth to authenticated, anon, service_role;

create table public.user_profiles (
  id uuid primary key,
  company_id uuid,
  role text not null,
  is_active boolean not null,
  phone text
);
create table public.clients (
  id integer primary key,
  company_id uuid not null,
  name text not null
);

create function public.get_user_company_id() returns uuid
language sql stable security definer set search_path = ''
as $$ select company_id from public.user_profiles where id = auth.uid() $$;

grant select, insert, update on public.user_profiles to authenticated, service_role;
grant select, update on public.clients to authenticated;
alter table public.user_profiles enable row level security;
alter table public.clients enable row level security;
create policy "Users can view own profile" on public.user_profiles for select to authenticated
  using (auth.uid() = id or company_id = public.get_user_company_id());
create policy "Users can update own profile" on public.user_profiles for update to authenticated
  using (auth.uid() = id or company_id = public.get_user_company_id());
create policy "Users can insert own profile" on public.user_profiles for insert to authenticated
  with check (auth.uid() = id or company_id = public.get_user_company_id());
create policy client_tenant on public.clients for all to authenticated
  using (company_id = public.get_user_company_id())
  with check (company_id = public.get_user_company_id());

insert into public.user_profiles values
  ('00000000-0000-4000-8000-000000000011','00000000-0000-4000-8000-000000000001','company_admin',true,'111'),
  ('00000000-0000-4000-8000-000000000012','00000000-0000-4000-8000-000000000001','technician',true,'112'),
  ('00000000-0000-4000-8000-000000000021','00000000-0000-4000-8000-000000000002','company_admin',true,'221'),
  ('00000000-0000-4000-8000-000000000022','00000000-0000-4000-8000-000000000002','technician',true,'222');

insert into public.clients values
  (1,'00000000-0000-4000-8000-000000000001','Cliente Empresa A'),
  (2,'00000000-0000-4000-8000-000000000002','Cliente Empresa B');

\ir ../migrations/20261215230658_guard_user_profile_writes.sql

set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000012',true);

do $$
begin
  update public.user_profiles set phone = '123' where id = auth.uid();
  if not found then raise exception 'Técnico no pudo editar su propio teléfono'; end if;
  begin
    update public.user_profiles set role = 'company_admin' where id = auth.uid();
    raise exception 'El cambio del rol propio debió rechazarse';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.user_profiles set company_id = '00000000-0000-4000-8000-000000000002' where id = auth.uid();
    raise exception 'El cambio de empresa propia debió rechazarse';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.user_profiles set is_active = false where id = auth.uid();
    raise exception 'El cambio del estado propio debió rechazarse';
  exception when insufficient_privilege then null;
  end;
  if exists(select 1 from public.clients where id = 2) then
    raise exception 'El técnico pudo leer el cliente de otra empresa';
  end if;
  if exists(select 1 from public.user_profiles where id = '00000000-0000-4000-8000-000000000022') then
    raise exception 'El técnico pudo leer un perfil de otra empresa';
  end if;
  update public.clients set name = 'Edición indebida' where id = 2;
  if found then raise exception 'El técnico pudo modificar datos de otra empresa'; end if;
end;
$$;

select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000011',true);

do $$
begin
  update public.user_profiles set is_active = false where id = '00000000-0000-4000-8000-000000000012';
  if not found then raise exception 'Admin de A no pudo desactivar un técnico de A'; end if;
  if exists(select 1 from public.clients where id = 2) then
    raise exception 'Admin de A pudo leer un cliente de B';
  end if;
  update public.user_profiles set is_active = false where id = '00000000-0000-4000-8000-000000000022';
  if found then raise exception 'Admin de A pudo editar un perfil de B'; end if;
  update public.clients set name = 'Edición indebida' where id = 2;
  if found then raise exception 'Admin de A pudo editar un cliente de B'; end if;
  insert into public.user_profiles values
    ('00000000-0000-4000-8000-000000000013','00000000-0000-4000-8000-000000000001','technician',true,'113');
  begin
    insert into public.user_profiles values
      ('00000000-0000-4000-8000-000000000023','00000000-0000-4000-8000-000000000002','technician',true,'223');
    raise exception 'El alta de un técnico de B por admin A debió rechazarse';
  exception when insufficient_privilege then null;
  end;
end;
$$;

select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000099',true);
do $$
begin
  begin
    insert into public.user_profiles values
      (auth.uid(),'00000000-0000-4000-8000-000000000001','global_admin',true,'999');
    raise exception 'La autocreación de un perfil privilegiado debió rechazarse';
  exception when insufficient_privilege then null;
  end;
end;
$$;

reset role;
\ir ../rollbacks/20261215230658_guard_user_profile_writes.sql
do $$
begin
  if to_regprocedure('public.enforce_user_profile_write()') is not null then
    raise exception 'La reversa no eliminó la función nueva';
  end if;
  if not exists (select 1 from pg_policies where policyname = 'Users can update own profile' and tablename = 'user_profiles') then
    raise exception 'La reversa alteró una política preexistente';
  end if;
end;
$$;

rollback;
select 'OK: límites de perfil, aislamiento de dos empresas, operación del admin y reversa' as result;
