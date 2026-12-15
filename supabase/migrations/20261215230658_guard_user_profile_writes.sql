create function public.enforce_user_profile_write()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  actor_id uuid := auth.uid();
  actor public.user_profiles%rowtype;
begin
  -- Provisioning from trusted server or database roles uses a separate path.
  if current_user in ('postgres', 'supabase_admin', 'service_role') then
    return new;
  end if;

  select * into actor from public.user_profiles where id = actor_id;
  if not found or actor.is_active is not true then
    raise insufficient_privilege using message = 'Se requiere un perfil activo para realizar este cambio';
  end if;

  if tg_op = 'INSERT' then
    if actor.role = 'global_admin'
      or (actor.role = 'company_admin' and new.role = 'technician'
          and actor.company_id = new.company_id) then
      return new;
    end if;

    raise insufficient_privilege using message = 'No autorizado para crear este perfil';
  end if;

  if new.id is distinct from old.id then
    raise insufficient_privilege using message = 'El identificador del perfil no puede cambiarse';
  end if;

  if old.id = actor_id then
    if new.role is distinct from old.role or new.company_id is distinct from old.company_id
      or new.is_active is distinct from old.is_active then
      raise insufficient_privilege using message = 'No autorizado para cambiar los permisos de tu propio perfil';
    end if;
    return new;
  end if;

  if actor.role = 'global_admin' then
    return new;
  end if;

  if actor.role = 'company_admin' and old.role = 'technician'
    and actor.company_id = old.company_id
    and new.role is not distinct from old.role
    and new.company_id is not distinct from old.company_id then
    return new;
  end if;

  raise insufficient_privilege using message = 'No autorizado para modificar este perfil';
end;
$$;

revoke execute on function public.enforce_user_profile_write() from public, anon, authenticated;

create trigger enforce_user_profile_write
before insert or update on public.user_profiles
for each row execute function public.enforce_user_profile_write();
