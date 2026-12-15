create or replace function public.get_portfolio_close(start_on date)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  with month_bounds as (
    select public.get_user_company_id() as tenant,
      (date_trunc('month', start_on::timestamp) + interval '1 month')::date as month_end,
      (now() at time zone 'America/Santiago')::date as today
    where public.get_user_role() = 'company_admin' and start_on is not null
  ),
  period as (
    select tenant, least(month_end, today + 1) as end_exclusive, month_end <= today as closed_month
    from month_bounds
    where start_on <= today
  ),
  imported as (
    select f.id, f.client_id, f.amount, f.amount_paid, f.document_type,
      f.portfolio_cutoff_on, coalesce(f.portfolio_opening_paid, 0) as opening_paid
    from public.financial_incomes f
    join period p on f.company_id = p.tenant
    where f.portfolio_issued_on < p.end_exclusive
  ),
  applied as (
    select a.income_id, sum(a.amount) as all_applied,
      sum(a.amount) filter (where r.paid_on < p.end_exclusive) as applied_at_cutoff
    from period p
    join public.portfolio_payment_allocations a on a.company_id = p.tenant
    join imported d on d.id = a.income_id
    join public.portfolio_payments r
      on r.id = a.payment_id and r.company_id = p.tenant and r.client_id = d.client_id
    group by a.income_id
  ),
  reconstructed as (
    select d.amount - d.opening_paid - coalesce(a.applied_at_cutoff, 0) as balance,
      case
        when (d.opening_paid > 0 or d.document_type = 'none')
          and (d.portfolio_cutoff_on is null or d.portfolio_cutoff_on >= p.end_exclusive)
          then 'opening_after_cutoff'
        when d.amount_paid is distinct from d.opening_paid + coalesce(a.all_applied, 0)
          or d.amount_paid > d.amount
          then 'untraced_payment'
      end as exception
    from imported d
    cross join period p
    left join applied a on a.income_id = d.id
  )
  select jsonb_build_object(
    'as_of', p.end_exclusive - 1,
    'closed_month', p.closed_month,
    'verified_balance', (select sum(balance) from reconstructed where exception is null),
    'verified_documents', (select count(*) from reconstructed where exception is null),
    'opening_after_cutoff', (select count(*) from reconstructed where exception = 'opening_after_cutoff'),
    'untraced_payments', (select count(*) from reconstructed where exception = 'untraced_payment')
  )
  from period p;
$$;

revoke execute on function public.get_portfolio_close(date) from public, anon;
grant execute on function public.get_portfolio_close(date) to authenticated;
