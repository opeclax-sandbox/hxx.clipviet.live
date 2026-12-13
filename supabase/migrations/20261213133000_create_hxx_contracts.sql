-- HXX contract management: private administrative records, separate from video rights/playback.
create table if not exists public.hxx_contracts (
  id uuid primary key default gen_random_uuid(),
  contract_number text not null unique,
  status text not null default 'draft'
    check (status in ('draft','needs_information','ready_for_review','legal_review','awaiting_signatures','signed','rejected','expired','revoked','blocked_safety_review')),
  version integer not null default 1 check (version > 0),
  licensor jsonb not null default '{}'::jsonb,
  licensee jsonb not null default '{}'::jsonb,
  work jsonb not null default '{}'::jsonb,
  rights jsonb not null default '{}'::jsonb,
  term jsonb not null default '{}'::jsonb,
  compensation jsonb not null default '{}'::jsonb,
  evidence jsonb not null default '[]'::jsonb,
  clauses jsonb not null default '{}'::jsonb,
  draft_document text not null default '',
  signature_provider text,
  signature_envelope_id text,
  signature_status text not null default 'not_started'
    check (signature_status in ('not_started','sent','partially_signed','completed_reported','declined','expired','voided')),
  signature_status_source text not null default 'none'
    check (signature_status_source in ('none','admin_reported','provider_webhook_verified')),
  signature_verified_at timestamptz,
  notes text not null default '',
  created_by uuid references auth.users(id) on delete set null,
  updated_by uuid references auth.users(id) on delete set null,
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  publication_authorized boolean not null default false check (publication_authorized = false),
  playback_authorized boolean not null default false check (playback_authorized = false),
  check (jsonb_typeof(licensor) = 'object'),
  check (jsonb_typeof(licensee) = 'object'),
  check (jsonb_typeof(work) = 'object'),
  check (jsonb_typeof(rights) = 'object'),
  check (jsonb_typeof(term) = 'object'),
  check (jsonb_typeof(compensation) = 'object'),
  check (jsonb_typeof(evidence) = 'array'),
  check (jsonb_typeof(clauses) = 'object')
);

create index if not exists hxx_contracts_status_updated_idx
  on public.hxx_contracts (status, updated_at desc);
create index if not exists hxx_contracts_created_by_idx
  on public.hxx_contracts (created_by, created_at desc);

create table if not exists public.hxx_contract_audit_events (
  id bigint generated always as identity primary key,
  contract_id uuid not null references public.hxx_contracts(id) on delete cascade,
  actor_id uuid references auth.users(id) on delete set null,
  event_type text not null,
  from_status text,
  to_status text,
  contract_version integer,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  check (jsonb_typeof(details) = 'object')
);

create index if not exists hxx_contract_audit_contract_created_idx
  on public.hxx_contract_audit_events (contract_id, created_at desc);

alter table public.hxx_contracts enable row level security;
alter table public.hxx_contract_audit_events enable row level security;

drop policy if exists "HXX admins manage contracts" on public.hxx_contracts;
create policy "HXX admins manage contracts"
  on public.hxx_contracts
  for all
  to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

drop policy if exists "HXX admins read contract audit" on public.hxx_contract_audit_events;
create policy "HXX admins read contract audit"
  on public.hxx_contract_audit_events
  for select
  to authenticated
  using ((select private.is_admin()));

revoke all on public.hxx_contracts from public, anon;
revoke all on public.hxx_contract_audit_events from public, anon;
grant select, insert, update, delete on public.hxx_contracts to authenticated;
grant select on public.hxx_contract_audit_events to authenticated;
grant all on public.hxx_contracts to service_role;
grant all on public.hxx_contract_audit_events to service_role;
grant usage, select on sequence public.hxx_contract_audit_events_id_seq to service_role;

create or replace function public.hxx_contracts_touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists hxx_contracts_touch_updated_at on public.hxx_contracts;
create trigger hxx_contracts_touch_updated_at
before update on public.hxx_contracts
for each row execute function public.hxx_contracts_touch_updated_at();

comment on table public.hxx_contracts is 'Administrative contract drafts and workflow state. Never grants video publication or playback rights.';
comment on table public.hxx_contract_audit_events is 'Append-only audit trail for HXX contract changes and workflow transitions.';
