alter table public.assets drop constraint assets_upload_state_check;
alter table public.assets add constraint assets_upload_state_check check (upload_state in ('pending','ready','deleting'));
alter table public.projects add column archived_at timestamptz;
alter table private.generation_quotes add column reference_asset_id uuid;
alter table private.generation_jobs add column storage_bytes integer not null default 0
  check (storage_bytes between 0 and 33554432);

-- Reserve a conservative size for historical outputs until the stored bytes are inventoried.
update private.generation_jobs j set storage_bytes = case when q.model_id = 'wan-22' then 33554432 else 8388608 end
from private.generation_quotes q where q.id = j.quote_id and j.output_key is not null;

create table private.creative_drafts (
  workspace_id uuid not null,
  project_id uuid not null,
  id uuid not null,
  author_id uuid references auth.users(id) on delete set null,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (workspace_id, project_id, id),
  foreign key (workspace_id, project_id) references public.projects(workspace_id, id) on delete cascade
);
create index creative_drafts_recent on private.creative_drafts(workspace_id, updated_at desc);

create table private.creative_favorites (
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  asset_id integer not null check (asset_id > 0),
  primary key (workspace_id, asset_id)
);

create table private.account_privacy_requests (
  workspace_id uuid primary key references public.workspaces(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  requested_at timestamptz not null default now(),
  state text not null default 'requested' check (state in ('requested', 'fulfilled', 'withdrawn'))
);

create table private.generation_prices (
  id uuid primary key default gen_random_uuid(),
  model_id text not null,
  credits integer not null check (credits between 1 and 1000000),
  maximum_microusd integer not null check (maximum_microusd between 1 and 100000000),
  enabled boolean not null,
  verified_at timestamptz not null default now(),
  actor_id uuid references auth.users(id) on delete set null
);
create index generation_prices_latest on private.generation_prices(model_id, verified_at desc, id desc);

do $security$
declare relation text;
begin
  foreach relation in array array['creative_drafts','creative_favorites','account_privacy_requests','generation_prices']
  loop
    execute format('alter table private.%I enable row level security', relation);
    execute format('revoke all on table private.%I from public, anon, authenticated', relation);
  end loop;
end;
$security$;
