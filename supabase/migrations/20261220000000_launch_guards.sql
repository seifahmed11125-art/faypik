-- Local review only. New gates stay closed without an independently authorized operator.
create table private.launch_gates (
  singleton boolean primary key default true check (singleton),
  signup_open boolean not null default false,
  inference_open boolean not null default false,
  promo_user_cap integer not null default 0 check (promo_user_cap >= 0),
  promo_global_cap integer not null default 0 check (promo_global_cap >= 0)
);
insert into private.launch_gates default values;

-- One short-lived, email-bound server permit per signup attempt.
create table private.signup_permits (
  digest text primary key check (length(digest)=64),
  expires_at timestamptz not null default now() + interval '2 minutes'
);
create function private.check_signup(event jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  email text := lower(event #>> '{user,email}');
  ticket text := event #>> '{user,user_metadata,signup_ticket}';
begin
  if (select signup_open from private.launch_gates where singleton)
     and event #>> '{user,app_metadata,provider}' = 'email'
     and email is not null and ticket ~ '^[a-f0-9]{64}$' then
    delete from private.signup_permits
      where digest = encode(sha256(convert_to(email || ':' || ticket,'UTF8')), 'hex') and expires_at > now();
    if found then return '{}'::jsonb; end if;
  end if;
  return '{"error":{"http_code":403,"message":"Registration unavailable"}}'::jsonb;
end;
$$;
revoke all on function private.check_signup(jsonb) from public, anon, authenticated, service_role;
do $$
begin
  if exists(select from pg_roles where rolname='supabase_auth_admin') then
    grant usage on schema private to supabase_auth_admin;
    grant execute on function private.check_signup(jsonb) to supabase_auth_admin;
  end if;
end $$;

-- Provisioned by a separate reviewer, never by a browser, trigger or runtime role.
-- subject_key is a stable pseudonymous identifier from independent eligibility review.
create table private.promo_approvals (
  user_id uuid primary key references auth.users on delete cascade,
  subject_key text not null check (subject_key ~ '^[0-9a-f]{64}$'),
  mailbox_key text not null check (mailbox_key ~ '^[0-9a-f]{64}$'),
  step_up boolean not null default false,
  phone_verified_at timestamptz,
  expires_at timestamptz not null
);
-- Immutable receipt intentionally survives deletion of either parent.
create table private.promo_claims (
  subject_key text primary key check (subject_key ~ '^[0-9a-f]{64}$'),
  mailbox_key text unique not null check (mailbox_key ~ '^[0-9a-f]{64}$'),
  user_key text unique not null check (user_key ~ '^[0-9a-f]{64}$'),
  workspace_key text unique not null check (workspace_key ~ '^[0-9a-f]{64}$'),
  credits integer not null check (credits > 0),
  claimed_at timestamptz not null default now()
);
alter table private.launch_gates enable row level security;
alter table private.signup_permits enable row level security;
alter table private.promo_approvals enable row level security;
alter table private.promo_claims enable row level security;
revoke all on private.launch_gates,private.signup_permits,private.promo_approvals,private.promo_claims
  from public,anon,authenticated,service_role;

-- Keep direct workspace RLS requests subject to current verification too.
create or replace function private.workspace_role(target uuid)
returns text language sql stable security definer set search_path='' as $$
  select m.role from public.memberships m join auth.users u on u.id=m.user_id
  where m.workspace_id=target and m.user_id=(select auth.uid()) and u.email_confirmed_at is not null
    and (not exists(select 1 from private.staff s where s.user_id=u.id)
      or (nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'aal')='aal2')
$$;
alter policy read_own_memberships on public.memberships to authenticated
  using (user_id=(select auth.uid()) and private.workspace_role(workspace_id) is not null);
