create table public.web_demo_requests (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  contact_name text not null check (char_length(contact_name) between 2 and 100),
  company_name text not null check (char_length(company_name) between 2 and 120),
  email text not null check (char_length(email) <= 254 and email = lower(email)),
  source text check (char_length(source) <= 100),
  medium text check (char_length(medium) <= 100),
  campaign text check (char_length(campaign) <= 100),
  ip_fingerprint text check (char_length(ip_fingerprint) = 64),
  notification_status text not null default 'pending' check (notification_status in ('pending', 'sent', 'failed'))
);

alter table public.web_demo_requests enable row level security;
revoke all on public.web_demo_requests from public, anon, authenticated, service_role;
grant select, insert on public.web_demo_requests to service_role;
grant update (notification_status) on public.web_demo_requests to service_role;
create index web_demo_requests_email_time on public.web_demo_requests (email, created_at desc);
create index web_demo_requests_ip_time on public.web_demo_requests (ip_fingerprint, created_at desc)
  where ip_fingerprint is not null;

create function public.submit_web_demo_request(
  p_name text, p_company text, p_email text, p_source text,
  p_medium text, p_campaign text, p_ip_fingerprint text
) returns table (result text, request_id uuid)
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if p_ip_fingerprint is not null then
    perform pg_catalog.pg_advisory_xact_lock(460381, pg_catalog.hashtext(p_ip_fingerprint));
  end if;
  perform pg_catalog.pg_advisory_xact_lock(460382, pg_catalog.hashtext(p_email));

  if exists (
    select 1 from public.web_demo_requests
    where email = p_email and created_at >= now() - interval '24 hours'
  ) then
    return query select 'duplicate'::text, null::uuid;
    return;
  end if;

  if p_ip_fingerprint is not null and (
    select count(*) from public.web_demo_requests
    where ip_fingerprint = p_ip_fingerprint and created_at >= now() - interval '30 minutes'
  ) >= 6 then
    return query select 'rate_limited'::text, null::uuid;
    return;
  end if;

  insert into public.web_demo_requests (contact_name, company_name, email, source, medium, campaign, ip_fingerprint)
  values (p_name, p_company, p_email, p_source, p_medium, p_campaign, p_ip_fingerprint)
  returning id into v_id;
  return query select 'created'::text, v_id;
end;
$$;

revoke all on function public.submit_web_demo_request(text, text, text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.submit_web_demo_request(text, text, text, text, text, text, text) to service_role;
