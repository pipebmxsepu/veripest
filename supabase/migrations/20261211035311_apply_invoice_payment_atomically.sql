-- Install the columns required by the finance UI on databases built from the baseline.
do $$
begin
  if not exists (
    select from information_schema.columns
    where table_schema = 'public' and table_name = 'financial_incomes' and column_name = 'amount_paid'
  ) then
    alter table public.financial_incomes add column amount_paid numeric not null default 0;
    update public.financial_incomes set amount_paid = amount where payment_status = 'paid';
  end if;

  if exists (
    select from pg_constraint
    where conrelid = 'public.financial_incomes'::regclass
      and conname = 'financial_incomes_payment_status_check'
      and pg_get_constraintdef(oid) not like '%partial%'
  ) then
    alter table public.financial_incomes
      drop constraint financial_incomes_payment_status_check,
      add constraint financial_incomes_payment_status_check
        check (payment_status in ('pending', 'paid', 'overdue', 'partial'));
  end if;
end;
$$;

alter table public.financial_incomes add column if not exists tax_exempt boolean not null default false;

create or replace function public.apply_invoice_payment(
  invoice_ids uuid[],
  payment_amount numeric,
  paid_on date,
  method text,
  reference text
)
returns table (company_id uuid, client_id uuid, applied_amount numeric, invoice_count integer, leftover_amount numeric)
language plpgsql
security invoker
set search_path = ''
as $$
declare
  invoice public.financial_incomes%rowtype;
  account_company uuid := public.get_user_company_id();
  account_client uuid;
  selected_count integer := 0;
  changed_count integer := 0;
  available numeric := payment_amount;
  portion numeric;
  paid_amount numeric;
begin
  if auth.uid() is null or account_company is null then
    raise exception 'No se encontró la empresa';
  end if;

  if coalesce(cardinality(invoice_ids), 0) = 0 then
    raise exception 'Selecciona al menos una factura';
  end if;

  if payment_amount is null or payment_amount <= 0 or payment_amount::text in ('NaN', 'Infinity') then
    raise exception 'Monto inválido';
  end if;

  -- Use the same lock order for overlapping requests.
  for invoice in
    select incomes.*
    from public.financial_incomes as incomes
    where incomes.id = any(invoice_ids) and incomes.company_id = account_company
    order by incomes.id
    for update
  loop
    selected_count := selected_count + 1;
    account_client := coalesce(account_client, invoice.client_id);
    if account_client <> invoice.client_id then
      raise exception 'Las facturas seleccionadas pertenecen a distintos clientes';
    end if;
  end loop;

  if selected_count <> cardinality(invoice_ids) then
    raise exception 'No se encontraron todas las facturas seleccionadas';
  end if;

  for invoice in
    select incomes.*
    from public.financial_incomes as incomes
    where incomes.id = any(invoice_ids) and incomes.company_id = account_company
    order by coalesce(incomes.due_date::timestamp, incomes.created_at at time zone 'UTC'), incomes.id
  loop
    exit when available <= 0;
    portion := least(available, invoice.amount - coalesce(invoice.amount_paid, 0));
    continue when portion <= 0;
    paid_amount := coalesce(invoice.amount_paid, 0) + portion;

    update public.financial_incomes as incomes
    set amount_paid = paid_amount,
        payment_status = case when paid_amount >= invoice.amount then 'paid' else 'partial' end,
        payment_date = coalesce(paid_on, current_date),
        payment_method = method,
        payment_reference = reference
    where incomes.id = invoice.id;

    if not found then
      raise exception 'No se pudo actualizar una de las facturas seleccionadas';
    end if;
    available := available - portion;
    changed_count := changed_count + 1;
  end loop;

  if changed_count = 0 then
    raise exception 'No queda saldo pendiente en las facturas seleccionadas';
  end if;

  return query select account_company, account_client, payment_amount - available, changed_count, available;
end;
$$;

revoke execute on function public.apply_invoice_payment(uuid[], numeric, date, text, text) from public, anon;
grant execute on function public.apply_invoice_payment(uuid[], numeric, date, text, text) to authenticated;
