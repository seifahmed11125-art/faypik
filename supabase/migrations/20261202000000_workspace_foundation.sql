-- Apply to a disposable local Supabase environment for Phase 1 review.
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

create table public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(btrim(name)) between 1 and 80),
  owner_id uuid not null references auth.users(id) on delete cascade,
  kind text not null default 'personal' check (kind in ('personal', 'team')),
  created_at timestamptz not null default now()
);
create unique index personal_workspace_per_owner on public.workspaces(owner_id) where kind = 'personal';

create table public.memberships (
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('owner', 'admin', 'member')),
  primary key (workspace_id, user_id)
);
create index memberships_by_user on public.memberships (user_id, workspace_id);

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  author_id uuid default auth.uid() references auth.users(id) on delete set null,
  name text not null check (length(btrim(name)) between 1 and 80),
  created_at timestamptz not null default now(),
  unique (workspace_id, id)
);
create index projects_by_workspace on public.projects (workspace_id, created_at desc);

create table public.assets (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  project_id uuid,
  object_key text not null unique,
  mime_type text not null,
  byte_size bigint not null check (byte_size between 1 and 10485760),
  created_at timestamptz not null default now(),
  foreign key (workspace_id, project_id) references public.projects (workspace_id, id)
);
create index assets_by_project on public.assets (workspace_id, project_id);

alter table public.workspaces enable row level security;
alter table public.memberships enable row level security;
alter table public.projects enable row level security;
alter table public.assets enable row level security;
revoke all on table public.workspaces, public.memberships, public.projects, public.assets from public, anon, authenticated;
grant select on table public.workspaces, public.memberships, public.projects, public.assets to authenticated;
grant insert (workspace_id, name), update (name) on public.projects to authenticated;

-- A dedicated lookup avoids recursive reads of the membership policy.
create function private.workspace_role(target uuid)
returns text
language sql stable security definer
set search_path = ''
as $$
  select role from public.memberships where workspace_id = target and user_id = (select auth.uid())
$$;
revoke all on function private.workspace_role(uuid) from public, anon, authenticated;
grant execute on function private.workspace_role(uuid) to authenticated;

create policy read_own_workspaces on public.workspaces for select to authenticated
using (private.workspace_role(id) is not null);
create policy read_own_memberships on public.memberships for select to authenticated
using (user_id = (select auth.uid()));
create policy read_workspace_projects on public.projects for select to authenticated
using (private.workspace_role(workspace_id) is not null);
create policy create_workspace_projects on public.projects for insert to authenticated
with check (author_id = (select auth.uid()) and private.workspace_role(workspace_id) is not null);
create policy rename_workspace_projects on public.projects for update to authenticated
using (
  private.workspace_role(workspace_id) in ('owner', 'admin')
  or (author_id = (select auth.uid()) and private.workspace_role(workspace_id) is not null)
)
with check (
  private.workspace_role(workspace_id) in ('owner', 'admin')
  or (author_id = (select auth.uid()) and private.workspace_role(workspace_id) is not null)
);
create policy read_workspace_asset_metadata on public.assets for select to authenticated
using (private.workspace_role(workspace_id) is not null);

create function public.ensure_personal_workspace()
returns uuid
language plpgsql volatile security definer
set search_path = ''
as $$
declare
  caller uuid := auth.uid();
  result uuid;
begin
  if caller is null or not exists (
    select 1 from auth.users where id = caller and email_confirmed_at is not null
  ) then
    raise exception 'A verified account is required' using errcode = '42501';
  end if;

  insert into public.workspaces (owner_id, kind, name)
  values (caller, 'personal', 'Personal workspace')
  on conflict (owner_id) where kind = 'personal' do nothing
  returning id into result;

  if result is null then
    select id into strict result from public.workspaces
    where owner_id = caller and kind = 'personal';
  end if;

  insert into public.memberships (workspace_id, user_id, role)
  values (result, caller, 'owner') on conflict (workspace_id, user_id) do nothing;

  return result;
end;
$$;
revoke all on function public.ensure_personal_workspace() from public, anon, authenticated;
grant execute on function public.ensure_personal_workspace() to authenticated;

-- Private by default. Signed object access remains gated on a verified upload flow.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('workspace-assets', 'workspace-assets', false, 10485760, array['image/jpeg', 'image/png', 'image/webp']);
