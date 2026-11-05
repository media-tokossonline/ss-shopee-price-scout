-- Applied with explicit approval on 2026-11-05 to ydhnzqeornndahprhbdl; no existing data changes.
-- Deliberately no IF NOT EXISTS / OR REPLACE: name conflicts must stop installation.
begin;
create schema scout_ai;
revoke all on schema scout_ai from public, anon, authenticated;
create table scout_ai.members (
  user_id uuid primary key references auth.users(id),
  enabled boolean not null default false
);
create table scout_ai.limits (
  id integer primary key check (id=1),
  enabled boolean not null default false,
  free_verified_until timestamptz,
  daily_requests integer not null default 25 check (daily_requests between 1 and 25),
  daily_tokens integer not null default 100000 check (daily_tokens between 1 and 100000)
);
insert into scout_ai.limits(id) values(1);
create table scout_ai.requests (
  request_id uuid primary key,
  user_id uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  reserved_tokens integer not null check (reserved_tokens between 1 and 6000),
  status text not null check (status in ('active','done','failed')),
  lease_until timestamptz not null
);
create index scout_ai_requests_created on scout_ai.requests(created_at);
alter table scout_ai.members enable row level security;
alter table scout_ai.limits enable row level security;
alter table scout_ai.requests enable row level security;
revoke all on all tables in schema scout_ai from public, anon, authenticated;

create function public.scout_ai_allowed(p_user uuid) returns boolean
language sql security definer set search_path=pg_catalog,scout_ai
as $$ select exists(select 1 from scout_ai.members where user_id=p_user and enabled); $$;

create function public.scout_ai_reserve(p_user uuid,p_request uuid,p_tokens integer)
returns jsonb language plpgsql security definer set search_path=pg_catalog,scout_ai
as $$
declare
  cfg scout_ai.limits%rowtype;
  today timestamptz := date_trunc('day',now() at time zone 'UTC') at time zone 'UTC';
  calls bigint;
  tokens bigint;
begin
  -- One database lock serializes all computers, users and Edge Function instances.
  select * into cfg from scout_ai.limits where id=1 for update;
  if not public.scout_ai_allowed(p_user) then return '{"ok":false,"code":"USER_NOT_ALLOWED"}'::jsonb; end if;
  if not cfg.enabled or cfg.free_verified_until is null or cfg.free_verified_until<=now() then
    return '{"ok":false,"code":"FREE_TIER_CONFIRMATION_REQUIRED"}'::jsonb;
  end if;
  if p_tokens is null or p_tokens<1 or p_tokens>6000 then return '{"ok":false,"code":"TOKEN_LIMIT"}'::jsonb; end if;
  if exists(select 1 from scout_ai.requests where request_id=p_request) then return '{"ok":false,"code":"REQUEST_ALREADY_USED"}'::jsonb; end if;
  if exists(select 1 from scout_ai.requests where status='active' and lease_until>now()) then return '{"ok":false,"code":"ANALYSIS_BUSY"}'::jsonb; end if;
  select count(*),coalesce(sum(reserved_tokens),0) into calls,tokens from scout_ai.requests where created_at>=today;
  if calls>=cfg.daily_requests or tokens+p_tokens>cfg.daily_tokens then return '{"ok":false,"code":"DAILY_BUDGET_REACHED"}'::jsonb; end if;
  select count(*),coalesce(sum(reserved_tokens),0) into calls,tokens from scout_ai.requests where created_at>now()-interval '1 minute';
  if calls>=2 or tokens+p_tokens>6000 then return '{"ok":false,"code":"MINUTE_BUDGET_REACHED"}'::jsonb; end if;
  -- Failed and timed-out calls keep their full reservation; never blindly refund/retry.
  insert into scout_ai.requests(request_id,user_id,reserved_tokens,status,lease_until)
    values(p_request,p_user,p_tokens,'active',now()+interval '90 seconds');
  return '{"ok":true}'::jsonb;
end;
$$;
create function public.scout_ai_finish(p_request uuid,p_status text) returns void
language sql security definer set search_path=pg_catalog,scout_ai
as $$ update scout_ai.requests set status=p_status where request_id=p_request and status='active' and p_status in ('done','failed'); $$;
revoke all on function public.scout_ai_allowed(uuid) from public, anon, authenticated;
revoke all on function public.scout_ai_reserve(uuid,uuid,integer) from public, anon, authenticated;
revoke all on function public.scout_ai_finish(uuid,text) from public, anon, authenticated;
grant execute on function public.scout_ai_allowed(uuid) to service_role;
grant execute on function public.scout_ai_reserve(uuid,uuid,integer) to service_role;
grant execute on function public.scout_ai_finish(uuid,text) to service_role;
commit;

