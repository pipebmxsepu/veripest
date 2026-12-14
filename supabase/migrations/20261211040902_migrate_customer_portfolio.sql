alter table public.financial_incomes
  add column issued_on date,
  add column portfolio_location_id uuid references public.client_locations(id) on delete restrict,
  add column portfolio_issued_on date,
  add column portfolio_cutoff_on date,
  add column portfolio_currency text check (portfolio_currency in ('CLP', 'UF')),
  add column portfolio_original_total numeric,
  add column portfolio_uf_rate numeric,
  add column portfolio_uf_date date,
  add column portfolio_opening_paid numeric;

create index financial_incomes_portfolio_issued on public.financial_incomes(company_id, portfolio_issued_on)
  where portfolio_issued_on is not null;
create index financial_incomes_issued_period on public.financial_incomes(company_id, issued_on) where issued_on is not null;

create table public.portfolio_import_items (
  company_id uuid not null references public.companies(id) on delete cascade,
  source text not null,
  kind text not null,
  external_ref text not null,
  entity_id uuid not null,
  canonical_row jsonb not null,
  imported_by uuid references public.user_profiles(id) on delete set null,
  imported_at timestamptz not null default now(),
  primary key (company_id, source, kind, external_ref)
);

create table public.portfolio_payments (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  client_id uuid not null references public.clients(id) on delete restrict,
  paid_on date not null,
  amount numeric(14,0) not null check (amount > 0),
  method text,
  bank_reference text
);

create table public.portfolio_payment_allocations (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  payment_id uuid not null references public.portfolio_payments(id) on delete restrict,
  income_id uuid not null references public.financial_incomes(id) on delete restrict,
  amount numeric(14,0) not null check (amount > 0)
);
create index portfolio_allocations_income on public.portfolio_payment_allocations(income_id);
create index portfolio_allocations_payment on public.portfolio_payment_allocations(payment_id);
create index portfolio_payments_period on public.portfolio_payments(company_id, paid_on);

create table public.portfolio_direct_costs (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  client_id uuid references public.clients(id) on delete restrict,
  location_id uuid references public.client_locations(id) on delete restrict,
  technician_id uuid references public.user_profiles(id) on delete set null,
  incurred_on date not null,
  amount numeric(14,0) not null check (amount > 0),
  description text not null
);
create index portfolio_direct_costs_period on public.portfolio_direct_costs(company_id, incurred_on);

-- Callers can read their own company's totals. Write access is confined to the import function.
do $$
declare
  tab text;
begin
  foreach tab in array array['portfolio_import_items', 'portfolio_payments', 'portfolio_payment_allocations', 'portfolio_direct_costs'] loop
    execute format('alter table public.%I enable row level security', tab);
    execute format('revoke all on public.%I from public, anon, authenticated', tab);
    if tab <> 'portfolio_import_items' then
      execute format('grant select on public.%I to authenticated', tab);
      execute format('create policy portfolio_company_read on public.%I for select to authenticated using (
        company_id = (select public.get_user_company_id()) and (select public.get_user_role()) = %L
      )', tab, 'company_admin');
    end if;
  end loop;
end
$$;

create schema if not exists veripest_internal;
revoke all on schema veripest_internal from public, anon;
grant usage on schema veripest_internal to authenticated;

create function veripest_internal.import_customer_portfolio(workbook jsonb, validate_only boolean)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  tenant uuid;
  origin text := lower(btrim(workbook->>'source'));
  cutoff date := (workbook->>'cutoff')::date;
  local_today date := (now() at time zone 'America/Santiago')::date;
  section text;
  item jsonb;
  canonical jsonb;
  saved jsonb;
  key text;
  entity uuid;
  client uuid;
  site uuid;
  zone uuid;
  technician uuid;
  device_type uuid;
  income uuid;
  payment uuid;
  item_amount numeric;
  total numeric;
  allocated numeric;
  already_paid numeric;
  rate numeric;
  occurred date;
  currency text;
  doc_type text;
  last_payment date;
  created jsonb := '{}'::jsonb;
  reused jsonb := '{}'::jsonb;
  result jsonb;
  sheet_size integer := 0;
  current_paid numeric := 0;
  current_billed numeric := 0;
  current_balance numeric := 0;
  receipts numeric;
  unapplied numeric;
begin
  select p.company_id into tenant from public.user_profiles p
    where p.id = actor and p.role = 'company_admin' and p.is_active;
  if tenant is null then raise exception 'Se requiere una cuenta de administración de empresa activa'; end if;
  if origin is null or origin !~ '^[a-z0-9][a-z0-9_.-]{0,79}$' then
    raise exception 'Código de origen inválido';
  end if;
  if cutoff is null or cutoff > local_today then raise exception 'La fecha de corte debe ser de hoy o anterior'; end if;

  foreach section in array array['clients', 'locations', 'zones', 'units', 'documents', 'payments', 'allocations', 'costs'] loop
    sheet_size := sheet_size + coalesce(jsonb_array_length(workbook->section), 0);
  end loop;
  if sheet_size < 1 or sheet_size > 3000 then raise exception 'Cada lote debe contener entre 1 y 3000 filas'; end if;

  -- Each company's imports are serialized, even if they use different source identifiers.
  perform pg_advisory_xact_lock(hashtextextended(tenant::text, 942741));

  begin
    foreach section in array array['clients', 'locations', 'zones', 'units', 'documents', 'payments', 'allocations', 'costs'] loop
      if exists (
        select 1 from jsonb_array_elements(workbook->section) as rows(element)
        group by element->>'ref' having count(*) > 1
      ) then raise exception 'Hay códigos repetidos en una misma hoja'; end if;

      for item in select * from jsonb_array_elements(workbook->section) loop
        key := item->>'ref';
        if key is null or key !~ '^[A-Za-z0-9][A-Za-z0-9_.-]{0,79}$' then raise exception 'Código inválido'; end if;
        canonical := item - 'row';
        if section = 'documents' then canonical := canonical || jsonb_build_object('cutoff', cutoff); end if;
        select i.canonical_row into saved from public.portfolio_import_items i
          where i.company_id = tenant and i.source = origin and i.kind = section and i.external_ref = key;
        if found then
          if saved is distinct from canonical then raise exception 'El código % ya se importó con valores distintos', key; end if;
          reused := jsonb_set(reused, array[section], to_jsonb(coalesce((reused->>section)::int,0) + 1));
          continue;
        end if;

        client := null;
        site := null;
        zone := null;
        begin
          if item ? 'technician' then
            select p.id into strict technician from public.user_profiles p join auth.users u on u.id=p.id
              where p.company_id = tenant and p.role = 'technician' and lower(btrim(u.email)) = lower(btrim(item->>'technician'));
          else technician := null;
          end if;
        exception when no_data_found or too_many_rows then raise exception 'El correo no identifica a un técnico de tu empresa'; end;
        if item ? 'client' then
          select c.id into client from public.portfolio_import_items i join public.clients c on c.id=i.entity_id and c.company_id=tenant
            where i.company_id=tenant and i.source=origin and i.kind='clients' and i.external_ref=item->>'client';
          if client is null then raise exception 'Cliente % no encontrado en el origen', item->>'client'; end if;
        end if;
        if item ? 'location' then
          select l.id, l.client_id into site, entity from public.portfolio_import_items i
            join public.client_locations l on l.id=i.entity_id
            join public.clients c on c.id=l.client_id and c.company_id=tenant
            where i.company_id=tenant and i.source=origin and i.kind='locations' and i.external_ref=item->>'location';
          if site is null then raise exception 'Sede % no encontrada en el origen', item->>'location'; end if;
          if client is not null and client <> entity then raise exception 'La sede pertenece a otro cliente'; end if;
          client := entity;
        end if;
        if item ? 'zone' then
          select z.id into zone from public.portfolio_import_items i join public.location_zones z on z.id=i.entity_id
            where i.company_id=tenant and i.source=origin and i.kind='zones' and i.external_ref=item->>'zone'
              and z.company_id=tenant and z.location_id=site;
          if zone is null then raise exception 'La zona no pertenece a la sede indicada'; end if;
        end if;

        case section
          when 'clients' then
            if nullif(btrim(item->>'name'), '') is null then raise exception 'Falta nombre del cliente'; end if;
            entity := null;
            if nullif(btrim(item->>'rut'), '') is not null then
              begin
                select c.id into strict entity from public.clients c where c.company_id=tenant
                  and regexp_replace(upper(c.client_rut), '[^0-9K]', '', 'g') =
                      regexp_replace(upper(item->>'rut'), '[^0-9K]', '', 'g');
              exception when no_data_found then entity := null;
                when too_many_rows then raise exception 'Hay varios clientes con el mismo RUT'; end;
            end if;
            if entity is null then
              insert into public.clients(company_id, client_name, client_rut, contact_person, contact_email, contact_phone, address, created_by)
              values (tenant, item->>'name', item->>'rut', item->>'contact', item->>'email', item->>'phone', item->>'address', actor)
              returning id into entity;
            end if;
          when 'locations' then
            if client is null or nullif(btrim(item->>'name'), '') is null or nullif(btrim(item->>'address'), '') is null then
              raise exception 'Indica cliente, nombre y dirección de la sede';
            end if;
            if coalesce((item->>'area')::numeric, 0) < 0 or coalesce((item->>'floors')::integer, 0) < 0 then
              raise exception 'La superficie y los pisos deben ser positivos';
            end if;
            begin
              select l.id into strict entity from public.client_locations l where l.client_id=client and lower(btrim(l.location_name))=lower(btrim(item->>'name'));
              if not exists (select 1 from public.client_locations l where l.id=entity and lower(btrim(l.address))=lower(btrim(item->>'address'))) then
                raise exception 'Ya existe una sede con ese nombre y otra dirección';
              end if;
            exception when no_data_found then
              insert into public.client_locations(client_id, location_name, address, city, region, square_meters, floors_count)
              values(client, item->>'name', item->>'address', item->>'city', item->>'region', (item->>'area')::numeric, (item->>'floors')::int)
              returning id into entity;
              when too_many_rows then raise exception 'Hay varias sedes con ese nombre';
            end;
          when 'zones' then
            if site is null or nullif(btrim(item->>'name'), '') is null then raise exception 'Indica sede y nombre para la zona'; end if;
            select z.id into entity from public.location_zones z where z.location_id=site and z.company_id=tenant and z.name=item->>'name';
            if entity is null then
              insert into public.location_zones(company_id, location_id, name, description)
              values(tenant, site, item->>'name', item->>'description') returning id into entity;
            end if;
          when 'units' then
            if site is null or nullif(btrim(item->>'number'),'') is null or nullif(btrim(item->>'type'),'') is null then
              raise exception 'Indica sede, número y tipo de dispositivo';
            end if;
            if zone is null and nullif(btrim(item->>'detail'),'') is null then raise exception 'Indica una zona o la ubicación física'; end if;
            select d.id into device_type from public.device_types d
              where d.company_id=tenant and d.service_category=item->>'category' and d.name=item->>'type';
            if device_type is null then
              insert into public.device_types(company_id, service_category, name)
              values(tenant, item->>'category', item->>'type') returning id into device_type;
            end if;
            begin
              select d.id into strict entity from public.client_location_devices d where d.location_id=site and d.device_number=item->>'number';
              if not exists (select 1 from public.client_location_devices d where d.id=entity and d.device_type_id=device_type and d.zone_id is not distinct from zone) then
                raise exception 'El número de unidad ya existe con otro tipo o zona';
              end if;
            exception when no_data_found then
              insert into public.client_location_devices(location_id, device_type_id, device_number, device_name, zone_id, location_detail)
              values(site, device_type, item->>'number', item->>'name', zone, item->>'detail') returning id into entity;
              when too_many_rows then raise exception 'El número de unidad es ambiguo en esta sede';
            end;
          when 'documents' then
            currency := upper(item->>'currency');
            doc_type := lower(item->>'kind');
            occurred := (item->>'issued')::date;
            rate := (item->>'rate')::numeric;
            item_amount := (item->>'total')::numeric;
            already_paid := coalesce((item->>'opening_paid')::numeric, 0);
            if client is null or occurred is null or occurred > cutoff or doc_type is null or doc_type not in ('factura','boleta','saldo')
                or currency is null or currency not in ('CLP','UF') or item_amount is null or item_amount <= 0 or item_amount::text = 'NaN' then
              raise exception 'Revisa cliente, fecha de emisión, tipo, moneda y total';
            end if;
            if (item->>'due')::date < occurred then raise exception 'El vencimiento es anterior al documento'; end if;
            if doc_type <> 'saldo' and nullif(btrim(item->>'folio'),'') is null then raise exception 'Para facturas y boletas se requiere folio'; end if;
            if currency='UF' then
              if rate is null or not (rate > 0 and rate < 1000000) or (item->>'rate_date')::date is distinct from occurred then
                raise exception 'Indica la UF histórica de la fecha del documento';
              end if;
              total := round(item_amount * rate);
            else
              if item_amount <> trunc(item_amount) or item ? 'rate' or item ? 'rate_date' then
                raise exception 'Un documento CLP requiere pesos enteros y ningún valor UF';
              end if;
              total := item_amount;
            end if;
            if total <= 0 or already_paid < 0 or already_paid > total or already_paid <> trunc(already_paid) then
              raise exception 'El total en pesos o el abono de apertura no cuadran';
            end if;
            if doc_type <> 'saldo' and exists (
              select 1 from public.financial_incomes i where i.company_id=tenant and i.document_type=doc_type
                and lower(btrim(i.invoice_number))=lower(btrim(item->>'folio'))
            ) then raise exception 'Ya existe un documento con el mismo tipo y folio'; end if;
            insert into public.financial_incomes(company_id, client_id, amount, amount_paid, payment_status, document_type,
              invoice_number, due_date, created_by, portfolio_location_id, portfolio_issued_on, portfolio_cutoff_on,
              portfolio_currency, portfolio_original_total, portfolio_uf_rate, portfolio_uf_date, portfolio_opening_paid)
            values(tenant, client, total, already_paid,
              case when already_paid=total then 'paid' when already_paid>0 then 'partial' else 'pending' end,
              case when doc_type='saldo' then 'none' else doc_type end, item->>'folio', (item->>'due')::date,
              actor, site, occurred, cutoff, currency, item_amount, rate, (item->>'rate_date')::date, already_paid)
            returning id into entity;
          when 'payments' then
            item_amount := (item->>'amount')::numeric;
            occurred := (item->>'date')::date;
            if client is null or occurred is null or occurred > cutoff or item_amount is null or item_amount <= 0 or item_amount <> trunc(item_amount) or item_amount::text='NaN' then
              raise exception 'Indica un cliente, monto entero positivo y fecha anterior o igual al corte';
            end if;
            insert into public.portfolio_payments(company_id, client_id, paid_on, amount, method, bank_reference)
            values(tenant, client, occurred, item_amount, item->>'method', item->>'reference') returning id into entity;
          when 'allocations' then
            item_amount := (item->>'amount')::numeric;
            select p.id, p.client_id, p.paid_on, p.amount into payment, client, occurred, total
              from public.portfolio_import_items i join public.portfolio_payments p on p.id=i.entity_id and p.company_id=tenant
              where i.company_id=tenant and i.source=origin and i.kind='payments' and i.external_ref=item->>'payment';
            select f.id, f.amount_paid, f.amount, f.payment_date into income, already_paid, allocated, last_payment
              from public.portfolio_import_items i join public.financial_incomes f on f.id=i.entity_id and f.company_id=tenant
              where i.company_id=tenant and i.source=origin and i.kind='documents' and i.external_ref=item->>'document'
                and f.client_id=client and occurred <= f.portfolio_cutoff_on
              for update of f;
            if payment is null or income is null or item_amount is null or item_amount <= 0 or item_amount <> trunc(item_amount) or item_amount::text='NaN' then
              raise exception 'El pago y el documento deben pertenecer al mismo cliente y estar dentro del corte';
            end if;
            if already_paid + item_amount > allocated then raise exception 'La aplicación supera el saldo del documento'; end if;
            if item_amount + coalesce((select sum(a.amount) from public.portfolio_payment_allocations a where a.payment_id=payment),0) > total then
              raise exception 'Las aplicaciones superan el total de la transferencia';
            end if;
            insert into public.portfolio_payment_allocations(company_id, payment_id, income_id, amount)
            values(tenant, payment, income, item_amount) returning id into entity;
            update public.financial_incomes f set amount_paid=already_paid+item_amount, payment_date=greatest(last_payment,occurred),
              payment_status=case when already_paid+item_amount=allocated then 'paid' else 'partial' end
              where f.id=income and f.company_id=tenant;
          when 'costs' then
            item_amount := (item->>'amount')::numeric;
            occurred := (item->>'date')::date;
            if occurred is null or occurred > cutoff or item_amount is null or item_amount <= 0 or item_amount <> trunc(item_amount)
                or item_amount::text='NaN' or nullif(btrim(item->>'description'),'') is null then
              raise exception 'Indica fecha, concepto y monto entero positivo del costo';
            end if;
            insert into public.portfolio_direct_costs(company_id, client_id, location_id, technician_id, incurred_on, amount, description)
            values(tenant, client, site, technician, occurred, item_amount, item->>'description') returning id into entity;
        end case;

        insert into public.portfolio_import_items(company_id,source,kind,external_ref,entity_id,canonical_row,imported_by)
        values(tenant,origin,section,key,entity,canonical,actor);
        created := jsonb_set(created, array[section], to_jsonb(coalesce((created->>section)::int,0) + 1));
      end loop;
    end loop;

    select coalesce(sum(f.amount),0), coalesce(sum(f.amount_paid),0), coalesce(sum(f.amount-f.amount_paid),0)
      into current_billed, current_paid, current_balance
      from public.financial_incomes f where f.company_id=tenant and f.portfolio_issued_on is not null
      and exists (select 1 from public.portfolio_import_items i where i.company_id=tenant and i.source=origin
        and i.kind='documents' and i.entity_id=f.id);
    select coalesce(sum(p.amount),0),
      coalesce(sum(p.amount - coalesce((select sum(a.amount) from public.portfolio_payment_allocations a where a.payment_id=p.id),0)),0)
      into receipts, unapplied from public.portfolio_payments p where p.company_id=tenant
      and exists (select 1 from public.portfolio_import_items i where i.company_id=tenant and i.source=origin
        and i.kind='payments' and i.entity_id=p.id);
    result := jsonb_build_object('new_codes',created,'reused_codes',reused,'document_total',current_billed,
      'amount_paid',current_paid,'balance',current_balance,'imported_receipts',receipts,'unapplied_receipts',unapplied);
    if validate_only is distinct from false then
      raise exception using errcode='VP001', message='Validación completada';
    end if;
    return result;
  exception when sqlstate 'VP001' then return result;
    when others then
      raise exception '% · fila % · %', section, coalesce(item->>'row','—'), sqlerrm;
  end;
end;
$$;

revoke execute on function veripest_internal.import_customer_portfolio(jsonb, boolean) from public, anon;
grant execute on function veripest_internal.import_customer_portfolio(jsonb, boolean) to authenticated;

create function public.import_customer_portfolio(workbook jsonb, validate_only boolean default true)
returns jsonb
language sql
security invoker
set search_path = ''
as $$
  select veripest_internal.import_customer_portfolio(workbook, validate_only);
$$;

revoke execute on function public.import_customer_portfolio(jsonb, boolean) from public, anon;
grant execute on function public.import_customer_portfolio(jsonb, boolean) to authenticated;

create function public.get_portfolio_month(start_on date)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  with period as (
    select public.get_user_company_id() as tenant,
      date_trunc('month', start_on::timestamp)::date as starts,
      (date_trunc('month', start_on::timestamp) + interval '1 month')::date as ends
    where public.get_user_role() = 'company_admin' and start_on is not null
  ),
  documents as (
    select f.* from public.financial_incomes f join period on f.company_id=period.tenant
    where f.portfolio_issued_on is not null
  ),
  monthly_documents as (
    select d.* from documents d cross join period p where d.portfolio_issued_on >= p.starts and d.portfolio_issued_on < p.ends
  ),
  native_documents as (
    select f.client_id, s.location_id, f.amount
      from public.financial_incomes f join period p on p.tenant=f.company_id
      left join public.scheduled_services s on s.id=f.work_order_id and s.company_id=p.tenant and s.client_id=f.client_id
      where f.portfolio_issued_on is null and f.document_type in ('factura','boleta')
        and f.issued_on >= p.starts and f.issued_on < p.ends
  ),
  payments as (
    select r.* from public.portfolio_payments r join period p on p.tenant=r.company_id
    where r.paid_on >= p.starts and r.paid_on < p.ends
  ),
  applications as (
    select p.id as payment_id, p.client_id, d.id as document_id, d.invoice_number,
      d.document_type, d.portfolio_location_id, d.portfolio_currency, d.portfolio_original_total,
      d.portfolio_uf_rate, d.portfolio_uf_date, a.amount
      from payments p join public.portfolio_payment_allocations a on a.payment_id=p.id
      join documents d on d.id=a.income_id
  ),
  costs as (
    select c.* from public.portfolio_direct_costs c join period p on p.tenant=c.company_id
    where c.incurred_on >= p.starts and c.incurred_on < p.ends
  ),
  materials as (
    select s.location_id, s.client_id, e.technician_id, e.total_product_cost as amount
      from public.service_executions e
      join public.scheduled_services s on e.scheduled_service_id=s.id
      join period p on p.tenant=s.company_id
      where e.execution_status in ('completed','validated')
        and e.completed_at >= (p.starts::timestamp at time zone 'America/Santiago')
        and e.completed_at < (p.ends::timestamp at time zone 'America/Santiago')
        and e.total_product_cost > 0
  ),
  locations as (
    select l.* from public.client_locations l join public.clients c on l.client_id=c.id join period p on p.tenant=c.company_id
  ),
  footprint as (
    select l.id, l.client_id,
      (select count(*) from public.location_zones z where z.location_id=l.id and z.is_active is not false) as zones,
      (select count(*) from public.client_location_devices u where u.location_id=l.id and u.is_active is not false) as units
    from locations l
  ),
  clients as (
    select c.id, coalesce(c.fantasy_name,c.client_name) as name,
      (select count(*) from footprint f where f.client_id=c.id) as sites,
      coalesce((select sum(f.zones) from footprint f where f.client_id=c.id),0) as zones,
      coalesce((select sum(f.units) from footprint f where f.client_id=c.id),0) as units,
      coalesce((select sum(d.amount) from monthly_documents d where d.client_id=c.id and d.document_type in ('factura','boleta')),0) as billed,
      coalesce((select sum(d.amount) from native_documents d where d.client_id=c.id),0) as native_billed,
      coalesce((select sum(p.amount) from payments p where p.client_id=c.id),0) as received,
      coalesce((select sum(d.amount-d.amount_paid) from documents d where d.client_id=c.id),0) as balance,
      coalesce((select sum(k.amount) from costs k where k.client_id=c.id),0) as direct_cost,
      coalesce((select sum(m.amount) from materials m where m.client_id=c.id),0) as material_cost
    from public.clients c join period p on p.tenant=c.company_id
    where exists (select 1 from footprint f where f.client_id=c.id)
      or exists (select 1 from documents d where d.client_id=c.id)
      or exists (select 1 from payments r where r.client_id=c.id)
      or exists (select 1 from costs k where k.client_id=c.id)
      or exists (select 1 from materials m where m.client_id=c.id)
      or exists (select 1 from native_documents d where d.client_id=c.id)
  ),
  sites as (
    select l.id, l.location_name as name, c.client_name, l.square_meters,
      coalesce((select sum(d.amount) from monthly_documents d where d.portfolio_location_id=l.id and d.document_type in ('factura','boleta')),0) as billed,
      coalesce((select sum(d.amount) from native_documents d where d.location_id=l.id),0) as native_billed,
      coalesce((select sum(a.amount) from applications a where a.portfolio_location_id=l.id),0) as applied,
      coalesce((select sum(d.amount-d.amount_paid) from documents d where d.portfolio_location_id=l.id),0) as balance,
      coalesce((select sum(k.amount) from costs k where k.location_id=l.id),0) as direct_cost,
      coalesce((select sum(m.amount) from materials m where m.location_id=l.id),0) as material_cost,
      f.zones, f.units
    from locations l join public.clients c on l.client_id=c.id join footprint f on f.id=l.id
  ),
  technicians as (
    select t.id, t.full_name as name,
      coalesce((select sum(k.amount) from costs k where k.technician_id=t.id),0) as direct_cost,
      coalesce((select sum(m.amount) from materials m where m.technician_id=t.id),0) as material_cost
      from public.user_profiles t join period p on p.tenant=t.company_id
      where exists (select 1 from costs k where k.technician_id=t.id)
        or exists (select 1 from materials m where m.technician_id=t.id)
  ),
  payment_details as (
    select p.id, p.paid_on, p.bank_reference, p.amount, coalesce(c.fantasy_name,c.client_name) as client_name,
      p.amount - coalesce((select sum(a.amount) from applications a where a.payment_id=p.id),0) as unapplied,
      coalesce((
        select jsonb_agg(to_jsonb(d) order by d.invoice_number,d.document_id)
        from (
          select a.document_id, a.invoice_number, a.document_type, a.portfolio_currency,
            a.portfolio_original_total, a.portfolio_uf_rate, a.portfolio_uf_date,
            sum(a.amount) as amount, l.location_name
          from applications a left join public.client_locations l on l.id=a.portfolio_location_id
          where a.payment_id=p.id
          group by a.document_id, a.invoice_number, a.document_type, a.portfolio_currency,
            a.portfolio_original_total, a.portfolio_uf_rate, a.portfolio_uf_date, l.location_name
        ) d
      ),'[]'::jsonb) as allocations
    from payments p join public.clients c on c.id=p.client_id and c.company_id=p.company_id
  )
  select jsonb_build_object(
    'billed', coalesce((select sum(amount) from monthly_documents where document_type in ('factura','boleta')),0),
    'native_billed', coalesce((select sum(amount) from native_documents),0),
    'received', coalesce((select sum(amount) from payments),0),
    'applied', coalesce((select sum(amount) from applications),0),
    'opening_paid_undated', coalesce((select sum(portfolio_opening_paid) from documents),0),
    'balance', coalesce((select sum(amount-amount_paid) from documents),0),
    'balance_without_site', coalesce((select sum(amount-amount_paid) from documents where portfolio_location_id is null),0),
    'direct_cost', coalesce((select sum(amount) from costs),0),
    'material_cost', coalesce((select sum(amount) from materials),0),
    'payment_details', coalesce((select jsonb_agg(to_jsonb(r) order by paid_on desc,id) from payment_details r),'[]'::jsonb),
    'cost_without_site', coalesce((select sum(amount) from costs where location_id is null),0),
    'cost_without_technician', coalesce((select sum(amount) from costs where technician_id is null),0),
    'clients', coalesce((select jsonb_agg(to_jsonb(c) order by (billed + native_billed) desc,c.id) from clients c),'[]'::jsonb),
    'sites', coalesce((select jsonb_agg(to_jsonb(s) order by client_name,name,id) from sites s),'[]'::jsonb),
    'technicians', coalesce((select jsonb_agg(to_jsonb(t) order by direct_cost desc,id) from technicians t),'[]'::jsonb)
  )
  from period;
$$;

revoke execute on function public.get_portfolio_month(date) from public, anon;
grant execute on function public.get_portfolio_month(date) to authenticated;
