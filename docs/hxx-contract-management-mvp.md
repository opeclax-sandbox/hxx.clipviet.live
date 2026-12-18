# HXX contract management MVP

## Files
- `contracts.html`: admin-only static management page. Linked from `admin-sync.html`.
- `supabase/functions/hxx-contracts/index.ts`: admin-authenticated API for listing, creating, editing, advancing workflow states, and recording reported e-signature status.
- `supabase/migrations/20261213133000_create_hxx_contracts.sql`: contract and audit tables with RLS.
- `tests/hxx-contracts.test.mjs`: static guardrail tests.

## Runtime configuration
The Edge Function expects the standard Supabase function environment values:
- `SUPABASE_URL`
- `SUPABASE_ANON_KEY` (or `SUPABASE_PUBLISHABLE_KEY`)
- `SUPABASE_SERVICE_ROLE_KEY` (server-side only; never put in HTML or Vercel client variables)

Keep JWT verification enabled when deploying `hxx-contracts`. The handler independently validates the bearer token with Supabase Auth and requires `app_metadata.role = admin` or `app_metadata.roles` containing `admin`. Do not use user-editable `user_metadata` for authorization.

## API
- `GET /hxx-contracts`: list latest 100 contracts.
- `GET /hxx-contracts?id=<uuid>`: get a contract and latest audit events.
- `POST` with `action=create`: create a draft and render a Vietnamese draft document with explicit missing-information placeholders.
- `POST` with `action=update`: update a draft / needs-information record using `expected_version` optimistic concurrency.
- `POST` with `action=transition`: enforce the allowed workflow state machine and required-field checks.
- `POST` with `action=signature_report`: record an admin-reported e-signature envelope/status while keeping the contract unsigned and marking the report unverified.

## Workflow states
`draft → needs_information → ready_for_review → legal_review → awaiting_signatures`, with rejection, expiry, revocation, and safety-review blocking branches. The MVP deliberately does not permit any transition to `signed`. The database status constraint also excludes `signed`; this requires a future provider-specific, cryptographically verified webhook implementation.

## Security and rights boundaries
- Contract records and audit events are protected by RLS and the existing `private.is_admin()` helper. Anonymous access is revoked. Authenticated admins receive read-only access; all writes go through the admin-authenticated Edge Function using the service-role key, which stays server-side.
- Audit events are readable by admins and are written by the server API.
- `publication_authorized` and `playback_authorized` are constrained to `false` in the database. Contract state never grants a video listing, distribution, streaming, or source access permission.
- A document uploaded or referenced as evidence is not automatically verified. The system does not decide ownership, license validity, performer age/consent, or legal enforceability.
- The UI permits an admin to report a signature status, but labels it unverified. It cannot mark a contract as signed.
- No e-sign provider, outbound email, AI drafting, file upload, production deployment, or migration execution is included in this PR.

<!-- coderabbit-ai-generated:v1 -->

<!-- coderabbit-ai-generated-section:v1:b4e29839f6426703327ea54b82f538348207f020e11e1f2efa779ddfa3d552b8 -->

## Activation order
1. Review the migration and API in this PR.
2. Apply both contract migrations in timestamp order to a non-production Supabase branch or test project first; verify RLS and the table grants.
3. Deploy `hxx-contracts` with JWT verification enabled and the server-side service role secret already managed by Supabase.
4. Before publishing Preview, set both `SUPABASE_URL` and `KEY` in Preview’s copy of `contracts.html` to the test project URL and its matching publishable key. Configure the admin login page for that same test project so it issues the matching session. Never use a service role key in either page. Publish Preview and verify an admin can load contracts while the function returns HTTP 401 for a non-admin.
5. Verify create/edit/transition/version-conflict/audit flows, including that anonymous users cannot read contracts and no contract can authorize playback.
6. Only after review and explicit approval, apply the migrations and deploy the function to Production.

<!-- /coderabbit-ai-generated:v1 -->

The migration is not applied to the connected production database by this PR. The Edge Function is not deployed. No production contract data has been created or changed.
