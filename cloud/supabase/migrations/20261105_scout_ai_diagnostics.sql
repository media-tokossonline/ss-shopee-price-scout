-- Applied with explicit approval on 2026-11-05. Routine-only patch; no existing data updates.
begin;
create or replace function public.scout_ai_reserve(p_user uuid,p_request uuid,p_tokens integer)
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
  if not found then return '{"ok":false,"code":"BUDGET_UNAVAILABLE"}'::jsonb; end if;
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

create function public.scout_ai_status(p_user uuid) returns jsonb
language plpgsql security definer set search_path=pg_catalog,scout_ai
as $$
declare cfg scout_ai.limits%rowtype; today timestamptz := date_trunc('day',now() at time zone 'UTC') at time zone 'UTC';
begin
 if not public.scout_ai_allowed(p_user) then return '{"ok":false,"code":"USER_NOT_ALLOWED"}'::jsonb; end if;
 select * into cfg from scout_ai.limits where id=1;
 if not found then return '{"ok":false,"code":"BUDGET_UNAVAILABLE"}'::jsonb; end if;
 return jsonb_build_object('ok',true,'enabled',cfg.enabled,'freeConfirmationValid',coalesce(cfg.free_verified_until>now(),false),'freeVerifiedUntil',cfg.free_verified_until,'dailyRequestLimit',cfg.daily_requests,'dailyReservedTokenLimit',cfg.daily_tokens,'requestsToday',(select count(*) from scout_ai.requests where created_at>=today),'reservedTokensToday',(select coalesce(sum(reserved_tokens),0) from scout_ai.requests where created_at>=today),'activeRequest',(select exists(select 1 from scout_ai.requests where status='active' and lease_until>now())),'source','internal_ledger_not_provider_quota');
end; $$;
revoke all on function public.scout_ai_status(uuid) from public, anon, authenticated;
grant execute on function public.scout_ai_status(uuid) to service_role;
commit;

