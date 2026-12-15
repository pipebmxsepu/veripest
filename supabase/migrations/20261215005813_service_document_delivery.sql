alter table public.service_executions
  add column certificate_valid_until date,
  add column certificate_requester_rut text,
  add column certificate_requester_address text,
  add column certificate_object_path text;

alter table public.financial_incomes add column invoice_object_path text;

create sequence public.service_certificate_number_seq as bigint;
select setval('public.service_certificate_number_seq',
  greatest(coalesce(max(substring(certificate_number from '^VP-([0-9]{1,16})$')::bigint),0)+1,1), false)
from public.service_executions;
grant usage on sequence public.service_certificate_number_seq to authenticated;

create or replace function public.reserve_service_certificate(execution_id uuid, valid_until date, requester_rut text, requester_address text)
returns text language plpgsql security invoker set search_path = '' as $$
declare
  record_row record;
  new_folio text;
  sequence_number text;
begin
  select e.certificate_number, e.certificate_valid_until, e.certificate_generated,
    e.certificate_url, e.certificate_object_path, e.started_at, s.scheduled_date, s.status
  into record_row
  from public.service_executions e
  join public.scheduled_services s on s.id=e.scheduled_service_id
  join public.user_profiles p on p.company_id=s.company_id
  where e.id=execution_id and p.id=(select auth.uid()) and p.role='company_admin' and p.is_active
  for update of e;

  if not found then raise exception 'Servicio no disponible para emisión'; end if;
  if record_row.status <> 'completed' then raise exception 'Valida la visita antes de emitir'; end if;
  if record_row.certificate_generated is true
    and (record_row.certificate_object_path is not null or record_row.certificate_url like 'https://%')
  then raise exception 'El certificado ya fue emitido'; end if;
  if valid_until is null or valid_until < coalesce(
    (record_row.started_at at time zone 'America/Santiago')::date, record_row.scheduled_date
  ) then raise exception 'Ingresa una fecha de término de vigencia válida'; end if;

  new_folio := nullif(btrim(record_row.certificate_number),'');
  if new_folio is null then
    sequence_number := nextval('public.service_certificate_number_seq')::text;
    new_folio := 'VP-' || lpad(sequence_number,greatest(length(sequence_number),6),'0');
  end if;

  update public.service_executions
  set certificate_number=new_folio, certificate_valid_until=valid_until,
      certificate_requester_rut=requester_rut, certificate_requester_address=requester_address
  where id=execution_id;
  return new_folio;
end;
$$;

revoke all on function public.reserve_service_certificate(uuid,date,text,text) from public, anon;
grant execute on function public.reserve_service_certificate(uuid,date,text,text) to authenticated;

create or replace function public.protect_issued_service_certificate()
returns trigger language plpgsql set search_path = '' as $$
begin
  if old.certificate_generated is true
     and (old.certificate_object_path is not null or old.certificate_url like 'https://%')
     and (new.certificate_number, new.certificate_url, new.certificate_valid_until, new.certificate_object_path, new.certificate_generated, new.certificate_requester_rut, new.certificate_requester_address)
        is distinct from (old.certificate_number, old.certificate_url, old.certificate_valid_until, old.certificate_object_path, old.certificate_generated, old.certificate_requester_rut, old.certificate_requester_address)
  then raise exception 'El certificado emitido no puede sobrescribirse'; end if;
  return new;
end;
$$;
create trigger protect_issued_service_certificate before update on public.service_executions
for each row execute function public.protect_issued_service_certificate();

create table public.service_document_deliveries (
  id uuid primary key default gen_random_uuid(),
  execution_id uuid not null references public.service_executions(id) on delete cascade,
  recipient text not null,
  document_kind text not null check (document_kind in ('certificate','invoice','both')),
  certificate_number text,
  invoice_number text,
  certificate_document_ref text,
  invoice_document_ref text,
  status text not null default 'pending' check (status in ('pending','sent','failed')),
  created_at timestamptz not null default now(),
  sent_at timestamptz,
  sent_by uuid not null default auth.uid()
);
create index service_document_deliveries_execution_idx on public.service_document_deliveries(execution_id, created_at desc);
alter table public.service_document_deliveries enable row level security;
grant select,insert on public.service_document_deliveries to authenticated;
revoke update on public.service_document_deliveries from authenticated;
grant update (status,sent_at) on public.service_document_deliveries to authenticated;
create unique index service_document_deliveries_pending_idx
  on public.service_document_deliveries(execution_id, recipient, document_kind) where status='pending';
create policy service_document_deliveries_admin_read on public.service_document_deliveries
for select to authenticated using (
  exists (select 1 from public.service_executions e join public.scheduled_services s on s.id=e.scheduled_service_id
  join public.user_profiles p on p.company_id=s.company_id
  where e.id=execution_id and p.id=(select auth.uid()) and p.role='company_admin' and p.is_active)
);
create policy service_document_deliveries_admin_create on public.service_document_deliveries
for insert to authenticated with check (
  sent_by=(select auth.uid()) and status='pending' and
  exists (select 1 from public.service_executions e join public.scheduled_services s on s.id=e.scheduled_service_id
  join public.user_profiles p on p.company_id=s.company_id
  where e.id=execution_id and p.id=(select auth.uid()) and p.role='company_admin' and p.is_active)
);
create policy service_document_deliveries_admin_update on public.service_document_deliveries
for update to authenticated using (sent_by=(select auth.uid()) and status='pending')
with check (
  sent_by=(select auth.uid()) and status in ('sent','failed') and
  exists (select 1 from public.service_executions e join public.scheduled_services s on s.id=e.scheduled_service_id
  join public.user_profiles p on p.company_id=s.company_id
  where e.id=execution_id and p.id=(select auth.uid()) and p.role='company_admin' and p.is_active)
);

insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('service-documents','service-documents',false,10485760,array['application/pdf'])
on conflict (id) do nothing;
create policy service_documents_admin_download on storage.objects for select to authenticated using (
  bucket_id='service-documents' and exists (
    select 1 from public.user_profiles p where p.id=(select auth.uid()) and p.role='company_admin' and p.is_active
      and p.company_id::text=(storage.foldername(name))[1]
  )
);
create policy service_documents_admin_upload on storage.objects for insert to authenticated with check (
  bucket_id='service-documents' and exists (
    select 1 from public.user_profiles p where p.id=(select auth.uid()) and p.role='company_admin' and p.is_active
      and p.company_id::text=(storage.foldername(name))[1]
  )
);
