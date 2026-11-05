# SS Price Scout · Supabase + Groq

Status: login and membership verified by the user on real Chrome0.6.2. One approved member is enabled. AI remains disabled; provider connectivity, live PostgreSQL budget/concurrency checks, and real analysis remain unverified. Full-page capture0.6.4 installed locally; diagnostics SQL/backend patch is LOCAL ONLY pending fresh approval. Provider secret rotation is required before activation (do not expose values). See PROGRESS.md for evidence and current limitations.

Target project: ydhnzqeornndahprhbdl. Use Supabase Auth EMAIL user accounts;
being a dashboard owner does not automatically create an application login.

## Safety defaults

- One model: openai/gpt-oss-120b. No tools, web search, routing or paid fallback.
- AI disabled unless SCOUT_AI_ENABLED=true AND the database limit is enabled
  AND its manually verified Free Tier confirmation has not expired.
- No account tier/remaining money is inferred from a successful models request.
- Authenticate bearer with Supabase getUser; then check the explicit user allowlist.
  A publishable/anon key, Origin, or extension ID alone never grants access.
- JWT gateway is configured off because the function performs explicit Auth
  validation; every non-preflight request still requires a valid confirmed user.
- CORS permits only explicit SCOUT_ALLOWED_ORIGINS; no wildcard or null-origin
  exception. Missing Origin still requires exactly the same authentication.
- Backend accepts ONLY consent, requestId and cleaned reviews (R1..Rn, text,
  rating). No titles, page HTML, cookies, buyer identifiers, office data, HPP,
  prices, margins or statistics. Max 20 reviews, 300 characters each. PII
  filters are conservative and not a proof of complete anonymization; require
  a visible client preview and explicit user consent before every submission.
- Per-request input bound uses serialized UTF-8 bytes conservatively plus at
  most 1000 output tokens; reject above 6000. No claim of exact token estimate.
- Global atomic database reservation: 25/day, 100k reserved tokens/day,
  2/minute, 6k reserved tokens/minute, one active request (90s lease).
- Provider timeout 45s, no retry. Errors and unknown outcomes retain reservations.
- Store only pseudonymous Auth user UUID, request UUID, timestamps, reserved
  token budget and outcome. No prompt, review, response or key logging.
- AI evidence IDs are checked; group counts and sample count computed in code.
- Existing price research remains available without the cloud service.

## Review before installation

1. Review migrations/20261105_scout_ai_isolated.sql. This creates a NEW isolated
   scout_ai schema (three tables) and three service-role-only RPC functions in
   public. It does not alter existing tables. Existing-name conflicts abort.
   Do not execute without approval of these exact database additions.
2. Complete Groq Free account setup; keep paid billing disabled and enable ZDR.
   User enters GROQ_API_KEY directly in Supabase Edge Function Secrets, never
   chat, repository, extension, command arguments or screenshots.
3. Create/identify a confirmed application Auth user through user-controlled
   credential entry. Add only that UUID to scout_ai.members with enabled=true.
4. Deploy scout-ai from this directory only after mock tests pass. Set exact
   extension origins. All computers share this one backend.
5. User/admin verifies dedicated Groq organization is Free. Enable the limits
   with an explicit expiration (proposed seven days), and SCOUT_AI_ENABLED.
   No service can detect an external billing change perfectly; re-check before
   renewing. A paid upgrade requires separate consent and remains out of scope.
6. Add client sign-in and review preview to the extension only after backend
   auth and schema tests pass. Do not release an extension pointing at an
   unconfigured backend. The Supabase publishable key is public project
   configuration, never a substitute for login or an AI provider secret.

## Tests

Run `node --test cloud/tests/core.test.mjs` from the workspace root.
Tests use a fake provider only. PostgreSQL concurrency, RLS/RPC privileges,
Supabase getUser and real browser sign-in still require integration tests on an
approved disposable/new schema. Live read-only checks confirmed three tables with RLS, empty members/requests, disabled limits and an unconfirmed Free gate. All three RPCs deny anon/authenticated execution and allow service_role. Concurrency and real Auth/provider integration remain untested.




## Local login installation (2026-11-05)
One confirmed, explicitly approved application member is enabled; analysis limits remain disabled. Exact user-provided Chrome extension Origin is configured, with live positive preflight and negative authentication/CORS checks. Extension0.6.1 login stage installed locally with original file backups; Chrome Reload and actual user login verification pending. New login page cannot run analysis; it sends an always-invalid empty payload to test authenticated membership only. Public Supabase publishable configuration is intentionally browser-visible; no provider/admin credential is in extension source. Secrets remain in backend. See PROGRESS.md for bounded tests and remaining gaps.

