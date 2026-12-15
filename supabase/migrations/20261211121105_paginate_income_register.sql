-- List completed services with their latest visible income, including services awaiting invoicing.
create index if not exists income_register_completed_services_idx
  on public.scheduled_services (company_id, scheduled_date desc, id desc)
  where status = 'completed';

create index if not exists income_register_latest_document_idx
  on public.financial_incomes (company_id, work_order_id, created_at desc, id desc);

create index if not exists income_register_reminders_idx
  on public.financial_income_reminders (financial_income_id, sent_at desc);

create view public.income_register with (security_invoker = true) as
select
  s.company_id,
  s.scheduled_date as service_date,
  s.id as service_id,
  concat_ws(' ', c.client_name, c.fantasy_name, site.location_name, income.invoice_number) as search_text,
  balance.payment_status,
  jsonb_build_object(
    'id', income.id,
    'serviceId', s.id,
    'clientId', coalesce(s.client_id::text, ''),
    'clientName', coalesce(nullif(c.fantasy_name, ''), nullif(c.client_name, ''), 'Cliente Desconocido'),
    'locationName', coalesce(nullif(site.location_name, ''), 'Sede Desconocida'),
    'technicianId', technician.id,
    'technicianName', coalesce(nullif(technician.full_name, ''), 'Sin asignar'),
    'serviceDate', s.scheduled_date,
    'completedDate', coalesce(execution.completed_at::text, s.scheduled_date::text),
    'amount', totals.amount,
    'amountPaid', paid.amount,
    'amountDue', balance.amount,
    'paymentStatus', balance.payment_status,
    'paymentDate', income.payment_date,
    'paymentMethod', income.payment_method,
    'documentType', income.document_type,
    'invoiceNumber', income.invoice_number,
    'invoiceUrl', income.invoice_url,
    'receiptUrl', income.receipt_url,
    'dueDate', income.due_date,
    'daysOverdue', case when balance.payment_status = 'overdue' then overdue.days else 0 end,
    'reminderCount', reminders.sent_count,
    'lastReminderAt', reminders.last_sent
  ) as record
from public.scheduled_services s
left join public.clients c on c.id = s.client_id and c.company_id = s.company_id
left join public.client_locations site on site.id = s.location_id and site.client_id = s.client_id
left join public.user_profiles technician on technician.id = s.technician_id and technician.company_id = s.company_id
left join lateral (
  select e.completed_at from public.service_executions e
  where e.scheduled_service_id = s.id and e.completed_at is not null
  order by e.completed_at desc
  limit 1
) execution on true
left join lateral (
  select i.id, i.amount, i.amount_paid, i.created_at, i.due_date, i.payment_date, i.payment_method,
    i.document_type, i.invoice_number, i.invoice_url, i.receipt_url
  from public.financial_incomes i
  where i.work_order_id = s.id and i.company_id = s.company_id
  order by i.created_at desc, i.id desc
  limit 1
) income on true
cross join lateral (
  select coalesce(nullif(income.amount, 0), coalesce(s.service_price, 0) + coalesce(s.additional_costs, 0)) as amount
) totals
cross join lateral (
  select least(coalesce(income.amount_paid, 0), totals.amount) as amount
) paid
cross join lateral (
  select case when income.due_date is not null
    then floor(extract(epoch from (now() - (income.due_date::timestamp at time zone 'UTC'))) / 86400)
    else floor(extract(epoch from (now() - income.created_at)) / 86400)
  end as days
) overdue
cross join lateral (
  select
    greatest(totals.amount - paid.amount, 0) as amount,
    case
      when income.id is null then 'unbilled'
      when paid.amount >= totals.amount and paid.amount > 0 then 'paid'
      when overdue.days > case when income.due_date is not null then 0 else 30 end then 'overdue'
      when paid.amount > 0 then 'partial'
      else 'pending'
    end as payment_status
) balance
left join lateral (
  select count(*) as sent_count, max(r.sent_at) as last_sent
  from public.financial_income_reminders r where r.financial_income_id = income.id
) reminders on true
where s.status = 'completed'
  and s.company_id = (select public.get_user_company_id())
  and (select public.get_user_role()) = 'company_admin';

revoke all on public.income_register from public, anon, authenticated;
grant select on public.income_register to authenticated;

create function public.search_income_register(
  start_date date,
  end_date date,
  search_term text default '',
  status_filter text default 'all'
)
returns setof public.income_register
language sql
stable
security invoker
set search_path = ''
as $$
  select r.*
  from public.income_register r
  where r.service_date between start_date and end_date
    and (status_filter = 'all' or r.payment_status = status_filter)
    and (search_term = '' or strpos(lower(r.search_text), lower(left(search_term, 100))) > 0)
$$;

revoke execute on function public.search_income_register(date, date, text, text) from public, anon;
grant execute on function public.search_income_register(date, date, text, text) to authenticated;

-- Aggregate open balances before limiting the dashboard ranking.
create function public.get_income_debtor_ranking(max_rows integer default 15)
returns table (
  client_id uuid,
  client_name text,
  total_due numeric,
  overdue_due numeric,
  invoice_count bigint
)
language sql
stable
security invoker
set search_path = ''
as $$
  select i.client_id,
    coalesce(nullif(c.fantasy_name, ''), nullif(c.client_name, ''), 'Cliente Desconocido')::text,
    sum(d.balance),
    coalesce(sum(d.balance) filter (where (i.due_date::timestamp at time zone 'UTC') < now()), 0),
    count(*)
  from public.financial_incomes i
  left join public.clients c on c.id = i.client_id and c.company_id = i.company_id
  cross join lateral (select greatest(i.amount - coalesce(i.amount_paid, 0), 0) as balance) d
  where i.company_id = (select public.get_user_company_id())
    and (select public.get_user_role()) = 'company_admin'
    and i.client_id is not null
    and d.balance > 0
  group by i.client_id, c.fantasy_name, c.client_name
  order by sum(d.balance) desc, i.client_id
  limit greatest(1, least(coalesce(max_rows, 15), 100))
$$;

revoke execute on function public.get_income_debtor_ranking(integer) from public, anon;
grant execute on function public.get_income_debtor_ranking(integer) to authenticated;
