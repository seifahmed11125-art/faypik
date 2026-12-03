-- Apply as migration administrator after the app migrations. Create the LOGIN role separately.
do $$ begin
  if not exists (select from pg_roles where rolname = 'faypik_runtime') then
    create role faypik_runtime nologin;
  end if;
end $$;

grant usage on schema public, private, auth to faypik_runtime;
grant select (id,email,email_confirmed_at) on auth.users to faypik_runtime;
grant select on public.workspaces to faypik_runtime;
grant select, insert on public.projects to faypik_runtime;
grant update (name, archived_at) on public.projects to faypik_runtime;
grant select, insert, update, delete on public.assets to faypik_runtime;

grant select on private.commercial_plans, private.billing_offers, private.staff to faypik_runtime;
grant select, insert, update on private.commercial_accounts, private.generation_accounts,
  private.generation_jobs, private.billing_orders, private.billing_subscriptions, private.billing_transactions to faypik_runtime;
grant select, insert, delete on private.generation_quotes to faypik_runtime;
grant select, insert on private.generation_ledger, private.audit_events to faypik_runtime;
grant select, insert, update, delete on private.request_limits to faypik_runtime;
grant select, insert, delete on private.recovery_sessions to faypik_runtime;
grant select, insert, update, delete on private.creative_drafts, private.creative_favorites to faypik_runtime;
grant select, insert, update on private.account_privacy_requests to faypik_runtime;
grant select, insert on private.generation_prices to faypik_runtime;
grant usage on sequence private.generation_ledger_id_seq, private.audit_events_id_seq to faypik_runtime;
-- PostgreSQL also requires an UPDATE privilege on the table for SELECT FOR UPDATE.
grant update (name) on public.workspaces to faypik_runtime;

do $policy$
declare relation regclass;
begin
  foreach relation in array array[
    'public.workspaces'::regclass, 'public.projects'::regclass, 'public.assets'::regclass,
    'private.commercial_plans'::regclass, 'private.commercial_accounts'::regclass, 'private.billing_offers'::regclass,
    'private.billing_orders'::regclass, 'private.billing_subscriptions'::regclass, 'private.billing_transactions'::regclass,
    'private.generation_accounts'::regclass, 'private.generation_jobs'::regclass, 'private.generation_quotes'::regclass,
    'private.generation_ledger'::regclass, 'private.audit_events'::regclass, 'private.request_limits'::regclass,
    'private.recovery_sessions'::regclass, 'private.staff'::regclass,
    'private.creative_drafts'::regclass, 'private.creative_favorites'::regclass,
    'private.account_privacy_requests'::regclass, 'private.generation_prices'::regclass
  ]
  loop
    execute format('drop policy if exists runtime_server on %s', relation);
    execute format('create policy runtime_server on %s for all to faypik_runtime using (true) with check (true)', relation);
  end loop;
end;
$policy$;
