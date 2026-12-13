-- Brand kits are workspace-scoped identity records used by the campaign generator and studio presets.
-- Server-only: no anon or authenticated grants, RLS enabled for defence in depth.
create table private.brand_kits (
  workspace_id uuid primary key references public.workspaces(id) on delete cascade,
  data jsonb not null check (jsonb_typeof(data) = 'object' and pg_column_size(data) <= 8192),
  updated_at timestamptz not null default now()
);

alter table private.brand_kits enable row level security;
revoke all on table private.brand_kits from public, anon, authenticated;
