-- Local review only. No approval rows are installed. Runtime may never issue itself authority.
create table private.workers_ai_permits (
  id uuid primary key default gen_random_uuid(),
  account_hash text not null check (account_hash ~ '^[a-f0-9]{64}$'),
  workspace_id uuid not null,
  operator_id uuid not null,
  preset text not null check (preset='flux-schnell-4-v1'),
  free_verified boolean not null check (free_verified),
  observed_at timestamptz not null,
  remaining_floor integer not null check (remaining_floor between 0 and 10000),
  -- Includes all other account consumers during this one-request window.
  shared_reserve integer not null check (shared_reserve between 0 and 10000),
  max_neurons integer not null check (max_neurons between 500 and 8000),
  evidence_ref text not null check (length(trim(evidence_ref)) between 1 and 160),
  revoked boolean not null default false,
  unique(account_hash,observed_at)
);
-- IDs persist across workspace deletion so neither quota nor request IDs can be reset.
create table private.workers_ai_runs (
  permit_id uuid primary key references private.workers_ai_permits(id),
  account_hash text not null,
  workspace_id uuid not null,
  reserved integer not null check (reserved between 500 and 8000),
  started_at timestamptz not null default clock_timestamp(),
  state text not null default 'running' check (state in ('running','saved','review','reconciled')),
  finished_at timestamptz,
  neurons double precision check (neurons >= 0 and neurons < 'Infinity'::float8),
  asset_id uuid,
  constraint workers_ai_finish check ((state='running')=(finished_at is null))
);
create unique index workers_ai_single_dispatch on private.workers_ai_runs(account_hash) where state='running';
create index workers_ai_daily on private.workers_ai_runs(account_hash,started_at);
alter table private.workers_ai_permits enable row level security;
alter table private.workers_ai_runs enable row level security;
revoke all on private.workers_ai_permits, private.workers_ai_runs from public, anon, authenticated;
