-- Queue state and accounting are private. The worker and API share server-side access.
create table private.generation_accounts (
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  mode text not null check (mode in ('sandbox', 'live')),
  available integer not null default 0 check (available >= 0),
  reserved integer not null default 0 check (reserved >= 0),
  primary key (workspace_id, mode)
);

create table private.generation_quotes (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  mode text not null,
  project_id uuid not null,
  author_id uuid references auth.users(id) on delete set null,
  model_id text not null,
  prompt text not null check (length(btrim(prompt)) between 1 and 1800),
  ratio text not null check (ratio in ('1:1', '16:9', '9:16')),
  credits integer not null check (credits > 0),
  max_cost_microusd integer not null check (max_cost_microusd >= 0),
  price_version text not null,
  expires_at timestamptz not null,
  foreign key (workspace_id, mode) references private.generation_accounts(workspace_id, mode) on delete cascade,
  foreign key (workspace_id, project_id) references public.projects(workspace_id, id),
  unique (workspace_id, mode, id)
);

create table private.generation_jobs (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  mode text not null,
  quote_id uuid not null unique,
  idempotency_key uuid not null,
  state text not null default 'reserved' check (state in (
    'reserved', 'submitting', 'queued', 'running', 'succeeded', 'failed', 'canceled', 'review'
  )),
  provider_request_id text,
  output_key text,
  error_code text,
  attempts integer not null default 0,
  lease_token uuid,
  lease_until timestamptz,
  created_at timestamptz not null default now(),
  available_at timestamptz not null default now(),
  finished_at timestamptz,
  foreign key (workspace_id, mode, quote_id)
    references private.generation_quotes(workspace_id, mode, id) on delete cascade,
  unique (workspace_id, mode, idempotency_key),
  unique (workspace_id, mode, id)
);
create unique index generation_provider_request on private.generation_jobs(mode, provider_request_id) where provider_request_id is not null;
create index generation_worker_queue on private.generation_jobs(mode, available_at) where state in ('reserved', 'submitting', 'queued', 'running');
create index generation_workspace_history on private.generation_jobs(workspace_id, mode, created_at desc);
create index generation_workspace_quotes on private.generation_quotes(workspace_id, mode, expires_at);

create table private.generation_ledger (
  id bigint generated always as identity primary key,
  workspace_id uuid not null,
  mode text not null,
  job_id uuid,
  entry_type text not null check (entry_type in ('grant', 'reserve', 'settle', 'release')),
  delta_available integer not null,
  delta_reserved integer not null,
  created_at timestamptz not null default now(),
  foreign key (workspace_id, mode) references private.generation_accounts(workspace_id, mode) on delete cascade,
  foreign key (workspace_id, mode, job_id) references private.generation_jobs(workspace_id, mode, id) on delete cascade,
  check (
    (entry_type = 'grant' and job_id is null and delta_available > 0 and delta_reserved = 0)
    or (entry_type = 'reserve' and job_id is not null and delta_available < 0 and delta_available = -delta_reserved)
    or (entry_type = 'settle' and job_id is not null and delta_available = 0 and delta_reserved < 0)
    or (entry_type = 'release' and job_id is not null and delta_available > 0 and delta_available = -delta_reserved)
  )
);
create unique index generation_sandbox_grant on private.generation_ledger(workspace_id, mode) where entry_type = 'grant' and mode = 'sandbox';
create unique index generation_one_reservation on private.generation_ledger(job_id) where entry_type = 'reserve';
create unique index generation_one_finalization on private.generation_ledger(job_id) where entry_type in ('settle', 'release');

alter table private.generation_accounts enable row level security;
alter table private.generation_quotes enable row level security;
alter table private.generation_jobs enable row level security;
alter table private.generation_ledger enable row level security;
revoke all on table private.generation_accounts, private.generation_quotes, private.generation_jobs, private.generation_ledger from public, anon, authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('generation-outputs', 'generation-outputs', false, 33554432, array['image/png', 'image/webp', 'video/mp4']);
