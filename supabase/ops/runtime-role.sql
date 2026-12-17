-- Apply as migration administrator after the app migrations. Create the LOGIN role separately.
begin;

do $runtime$
declare
  runtime_role pg_roles%rowtype;
begin
  if not exists (select from pg_roles where rolname = 'faypik_runtime') then
    create role faypik_runtime nologin nosuperuser nocreatedb nocreaterole noreplication nobypassrls;
  end if;

  select * into strict runtime_role from pg_roles where rolname = 'faypik_runtime';
  if runtime_role.rolcanlogin or runtime_role.rolsuper or runtime_role.rolcreatedb
    or runtime_role.rolcreaterole or runtime_role.rolreplication or runtime_role.rolbypassrls
    or exists (select from pg_auth_members where member = runtime_role.oid)
    or exists (
      select from pg_shdepend
      where refclassid = 'pg_authid'::regclass and refobjid = runtime_role.oid and deptype = 'o'
    )
    or pg_has_role('anon', runtime_role.oid, 'MEMBER')
    or pg_has_role('authenticated', runtime_role.oid, 'MEMBER')
    or pg_has_role('authenticator', runtime_role.oid, 'MEMBER')
    or pg_has_role('service_role', runtime_role.oid, 'MEMBER') then
    raise exception 'faypik_runtime must be an unprivileged, non-owning server group';
  end if;

  -- Remove the previous Auth grants on installations where they took effect.
  if has_any_column_privilege(runtime_role.oid, 'auth.users', 'SELECT') then
    revoke select (id, email, email_confirmed_at) on auth.users from faypik_runtime;
  end if;
  if has_schema_privilege(runtime_role.oid, 'auth', 'USAGE') then
    revoke usage on schema auth from faypik_runtime;
  end if;
  if has_schema_privilege(runtime_role.oid, 'auth', 'USAGE')
    or has_any_column_privilege(runtime_role.oid, 'auth.users', 'SELECT') then
    raise exception 'Remove direct Auth access from faypik_runtime before provisioning it';
  end if;
end;
$runtime$;

grant usage on schema public, private to faypik_runtime;
revoke all on private.runtime_user_identities from faypik_runtime;
grant select on private.runtime_user_identities to faypik_runtime;

grant select on public.workspaces to faypik_runtime;
revoke insert on public.projects from faypik_runtime;
grant select on public.projects to faypik_runtime;
grant insert (workspace_id, author_id, name) on public.projects to faypik_runtime;
grant update (name, archived_at) on public.projects to faypik_runtime;
revoke insert, update on public.assets from faypik_runtime;
grant select, delete on public.assets to faypik_runtime;
grant insert (id, workspace_id, object_key, mime_type, byte_size, display_name, upload_state) on public.assets to faypik_runtime;
grant update (upload_state, hidden_at) on public.assets to faypik_runtime;

grant select on private.commercial_plans, private.billing_offers, private.staff to faypik_runtime;
grant select, insert, update on private.commercial_accounts, private.generation_accounts,
  private.generation_jobs, private.billing_orders, private.billing_subscriptions, private.billing_transactions to faypik_runtime;
grant select, insert, delete on private.generation_quotes to faypik_runtime;
grant select, insert on private.generation_ledger, private.audit_events to faypik_runtime;
grant select, insert, update, delete on private.request_limits to faypik_runtime;
grant select, insert, delete on private.recovery_sessions to faypik_runtime;
grant select, insert, update, delete on private.creative_drafts, private.creative_favorites to faypik_runtime;
grant select, insert, update on private.account_privacy_requests to faypik_runtime;
grant select, insert, update on private.brand_kits to faypik_runtime;
grant select on private.launch_gates, private.promo_approvals to faypik_runtime;
grant select, insert on private.promo_claims to faypik_runtime;
grant select, insert, delete on private.signup_permits to faypik_runtime;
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
    'private.account_privacy_requests'::regclass, 'private.generation_prices'::regclass,
    'private.launch_gates'::regclass, 'private.signup_permits'::regclass, 'private.promo_claims'::regclass, 'private.promo_approvals'::regclass,
    'private.brand_kits'::regclass
  ]
  loop
    execute format('drop policy if exists runtime_server on %s', relation);
    execute format('create policy runtime_server on %s for all to faypik_runtime using (true) with check (true)', relation);
  end loop;
end;
$policy$;

grant select on private.workers_ai_permits, private.workers_ai_runs to faypik_runtime;
grant insert (permit_id, account_hash, workspace_id, reserved),
  update (state, finished_at, neurons, asset_id) on private.workers_ai_runs to faypik_runtime;
drop policy if exists operator_run_insert on private.workers_ai_runs;
create policy operator_run_insert on private.workers_ai_runs for insert to faypik_runtime with check (state='running');
drop policy if exists operator_run_update on private.workers_ai_runs;
create policy operator_run_update on private.workers_ai_runs for update to faypik_runtime
  using (state='running') with check (state in ('saved','review'));
drop policy if exists operator_run_read on private.workers_ai_runs;
create policy operator_run_read on private.workers_ai_runs for select to faypik_runtime using (true);
drop policy if exists operator_permit_read on private.workers_ai_permits;
create policy operator_permit_read on private.workers_ai_permits for select to faypik_runtime using (true);

commit;
