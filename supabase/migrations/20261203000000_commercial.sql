-- All commerce and operations records are server-only.
create table private.commercial_plans (
  id text primary key check (id in ('free','pro','premium')),
  monthly_free_credits integer not null default 0 check (monthly_free_credits between 0 and 10000),
  daily_jobs integer not null check (daily_jobs between 1 and 1000),
  active_jobs integer not null check (active_jobs between 1 and 30),
  storage_bytes bigint not null check (storage_bytes > 0)
);
insert into private.commercial_plans (id, daily_jobs, active_jobs, storage_bytes) values
  ('free', 10, 1, 26214400), ('pro', 100, 3, 1073741824), ('premium', 300, 6, 5368709120);

create table private.commercial_accounts (
  workspace_id uuid primary key references public.workspaces(id) on delete cascade,
  generation_paused boolean not null default false,
  billing_hold boolean not null default false,
  test_billing_hold boolean not null default false,
  updated_at timestamptz not null default now()
);

create table private.billing_offers (
  id uuid primary key default gen_random_uuid(),
  environment text not null check (environment in ('test','live')),
  kind text not null check (kind in ('subscription','credits')),
  plan_id text references private.commercial_plans(id),
  name text not null check (length(btrim(name)) between 1 and 80),
  amount_minor integer not null check (amount_minor > 0),
  currency text not null check (currency in ('EGP','USD')),
  credits integer not null check (credits between 1 and 1000000),
  period_days integer,
  payment_method_id bigint not null check (payment_method_id > 0),
  renewal_method_id bigint,
  provider_plan_id bigint,
  enabled boolean not null default false,
  created_at timestamptz not null default now(),
  check (
    (kind = 'credits' and plan_id is null and period_days is null and provider_plan_id is null and renewal_method_id is null)
    or (kind = 'subscription' and plan_id is not null and plan_id in ('pro','premium')
      and period_days is not null and period_days between 7 and 365
      and provider_plan_id is not null and provider_plan_id > 0 and renewal_method_id is not null and renewal_method_id > 0)
  )
);
create unique index billing_active_plan on private.billing_offers(environment, plan_id, currency)
  where kind = 'subscription' and enabled;

create table private.billing_orders (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id),
  offer_id uuid not null references private.billing_offers(id),
  environment text not null check (environment in ('test','live')),
  kind text not null check (kind in ('subscription','credits')),
  status text not null default 'creating' check (status in ('creating','open','review','paid','expired','reversed')),
  amount_minor integer not null check (amount_minor > 0),
  currency text not null check (currency in ('EGP','USD')),
  entitlement text references private.commercial_plans(id),
  credits integer not null check (credits > 0),
  period_days integer,
  payment_method_id bigint not null,
  renewal_method_id bigint,
  provider_plan_id bigint,
  provider_order_id text,
  consent_version text not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '45 minutes',
  unique (environment, provider_order_id)
);
create index billing_orders_workspace on private.billing_orders(workspace_id, created_at desc);
create index billing_recovery_queue on private.billing_orders(environment, created_at)
  where status in ('creating','open','review');

create table private.billing_subscriptions (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id),
  order_id uuid not null unique references private.billing_orders(id),
  environment text not null check (environment in ('test','live')),
  provider_subscription_id text not null,
  provider_initial_transaction_id text not null,
  plan_id text not null references private.commercial_plans(id),
  state text not null check (state in ('active','canceled','reversed')),
  paid_through timestamptz not null,
  cancel_requested_at timestamptz,
  canceled_at timestamptz,
  updated_at timestamptz not null default now(),
  unique (environment, provider_subscription_id),
  unique (environment, provider_initial_transaction_id)
);
create index billing_subscriptions_workspace on private.billing_subscriptions(workspace_id, environment, paid_through desc);

create table private.billing_transactions (
  environment text not null check (environment in ('test','live')),
  provider_transaction_id text not null,
  workspace_id uuid not null references public.workspaces(id),
  order_id uuid not null references private.billing_orders(id),
  subscription_id uuid references private.billing_subscriptions(id),
  amount_minor integer not null check (amount_minor > 0),
  currency text not null check (currency in ('EGP','USD')),
  status text not null check (status in ('paid','reversed','review')),
  occurred_at timestamptz not null,
  created_at timestamptz not null default now(),
  primary key (environment,provider_transaction_id)
);
create index billing_transactions_workspace on private.billing_transactions(workspace_id, created_at desc);
alter table private.billing_subscriptions add column last_checked_at timestamptz;
alter table private.billing_orders add column last_checked_at timestamptz;

alter table private.generation_ledger add column grant_reference text;
drop index private.generation_sandbox_grant;
create unique index generation_sandbox_grant on private.generation_ledger(workspace_id,mode)
  where entry_type = 'grant' and mode = 'sandbox' and grant_reference is null;
create unique index generation_grant_reference on private.generation_ledger(workspace_id,mode,grant_reference)
  where grant_reference is not null;

create table private.request_limits (
  bucket text not null,
  window_start timestamptz not null,
  hits integer not null check (hits > 0),
  primary key (bucket,window_start)
);

create table private.staff (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role = 'admin'),
  created_at timestamptz not null default now()
);

create table private.audit_events (
  id bigint generated always as identity primary key,
  actor_id uuid references auth.users(id) on delete set null,
  workspace_id uuid references public.workspaces(id) on delete set null,
  action text not null,
  resource_id text,
  created_at timestamptz not null default now()
);

create table private.recovery_sessions (
  digest text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  expires_at timestamptz not null
);

alter table public.assets add column display_name text;
alter table public.assets add column upload_state text not null default 'ready' check (upload_state in ('pending','ready'));
alter table public.assets add column hidden_at timestamptz;
alter table private.generation_jobs add column hidden_at timestamptz;
alter table private.generation_jobs add column provider_billable_units numeric(18,6) check (provider_billable_units >= 0);
alter table private.generation_jobs add column verified_cost_microusd integer check (verified_cost_microusd >= 0);
alter table private.generation_jobs add column usage_verified_at timestamptz;

alter policy read_workspace_asset_metadata on public.assets using (
  upload_state = 'ready' and hidden_at is null and private.workspace_role(workspace_id) is not null
);

do $security$
declare name text;
begin
  foreach name in array array['commercial_plans','commercial_accounts','billing_offers','billing_orders',
    'billing_subscriptions','billing_transactions','request_limits','staff','audit_events','recovery_sessions']
  loop
    execute format('alter table private.%I enable row level security', name);
    execute format('revoke all on table private.%I from public, anon, authenticated', name);
  end loop;
end;
$security$;
