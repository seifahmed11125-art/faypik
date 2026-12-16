/**
 * Local migration verification.
 *
 * Starts a disposable PostgreSQL cluster with embedded-postgres (no Docker, no paid service), creates
 * the minimal Supabase fixtures the migrations depend on, then verifies both paths:
 *   1. a fresh database receiving all migrations in order;
 *   2. an existing database that stops at migration five, holds legacy plans/offers/orders and
 *      subscriptions, then receives the Filuma plan migration without losing or orphaning rows.
 *
 * Run: npm run test:migrations
 */
import { readdir, readFile, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import EmbeddedPostgres from "embedded-postgres";
import { Client } from "pg";
import { plans } from "../lib/pricing";

const root = resolve(import.meta.dirname, "..");
const migrationsDir = join(root, "supabase/migrations");
const PORT = 55433;

const rolesFixture = `
create role anon nologin;
create role authenticated nologin;
create role service_role nologin;
create role authenticator nologin;
`;

const supabaseFixture = `
create schema auth;
create table auth.users (
  id uuid primary key default gen_random_uuid(),
  email text unique,
  email_confirmed_at timestamptz
);
grant usage on schema auth to authenticated;
create function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid
$$;
create schema storage;
create table storage.buckets (
  id text primary key,
  name text not null,
  public boolean not null default false,
  file_size_limit bigint,
  allowed_mime_types text[]
);
`;

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error("ASSERTION FAILED: " + message);
}

type Db = Pick<Client, "query">;

async function scalar(db: Db, text: string) {
  const { rows } = await db.query<{ value: string }>(text);
  return rows[0]?.value;
}

async function runFile(db: Db, name: string) {
  const sql = await readFile(join(migrationsDir, name), "utf8");
  await db.query("begin");
  try {
    await db.query(sql);
    await db.query("commit");
  } catch (error) {
    await db.query("rollback");
    throw new Error(`${name} failed: ${(error as Error).message}`);
  }
  console.log("applied", name);
}

async function main() {
  const dataDir = await mkdtemp(join(tmpdir(), "filuma-pg-"));
  const pg = new EmbeddedPostgres({ databaseDir: dataDir, user: "postgres", password: "postgres", port: PORT, persistent: false });
  let client: Client | undefined;
  let upgrade: Client | undefined;
  try {
    await pg.initialise();
    await pg.start();
    const connect = async (database: string) => {
      const instance = new Client({ host: "127.0.0.1", port: PORT, user: "postgres", password: "postgres", database });
      await instance.connect();
      return instance;
    };
    client = await connect("postgres");

    const files = (await readdir(migrationsDir)).filter((name) => name.endsWith(".sql")).sort();
    console.log("migrations:", files.join(", "));
    assert(files.length === 15, "expected fifteen migrations");
    const planMigration = files[5];

    // ---- Path 1: fresh database -------------------------------------------------
    await client.query(rolesFixture);
    await client.query(supabaseFixture);
    for (const file of files) await runFile(client, file);

    const planIds = await client.query<{ id: string }>("select id from private.commercial_plans order by id");
    assert(planIds.rows.map((row) => row.id).join(",") === "creator,free,lite,starter,studio", "fresh database has the five published plans");
    const freeGrant = await scalar(client, "select monthly_free_credits::text as value from private.commercial_plans where id = 'free'");
    assert(freeGrant === "40", `free plan proposes 40 welcome credits (got ${String(freeGrant)})`);
    const buckets = await scalar(client, "select count(*)::text as value from storage.buckets where id in ('workspace-assets','generation-outputs') and public is false");
    assert(buckets === "2", "two private buckets");
    const rls = await scalar(client, "select count(*)::text as value from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname in ('public','private') and c.relkind = 'r' and c.relrowsecurity");
    assert(rls === "29", `29 RLS-enabled tables (got ${String(rls)})`);

    let rejected = false;
    try {
      await client.query("insert into private.billing_offers (environment,kind,plan_id,name,amount_minor,currency,credits,period_days,payment_method_id,renewal_method_id,provider_plan_id,enabled) values ('test','subscription','pro','legacy',1900,'USD',1900,30,1,1,1,false)");
    } catch { rejected = true; }
    assert(rejected, "retired plan id 'pro' is rejected after the migration");

    // ---- The UI catalogue must match the database limits -------------------------
    for (const plan of plans) {
      if (plan.id === "free") continue;
      const daily = await scalar(client, `select daily_jobs::text as value from private.commercial_plans where id = '${plan.id}'`);
      const parallel = await scalar(client, `select active_jobs::text as value from private.commercial_plans where id = '${plan.id}'`);
      assert(daily === String(plan.dailyJobs), `${plan.id} daily job limit matches lib/pricing.ts`);
      assert(parallel === String(plan.parallel), `${plan.id} parallel limit matches lib/pricing.ts`);
    }
    const welcome = await scalar(client, "select monthly_free_credits::text as value from private.commercial_plans where id = 'free'");
    assert(welcome === String(plans.find((plan) => plan.id === "free")!.welcomeCredits), "free welcome grant matches lib/pricing.ts");

    const runtimeSql = await readFile(join(root, "supabase/ops/runtime-role.sql"), "utf8");
    await client.query(runtimeSql);
    await client.query("create role runtime_login login password 'runtime-pass' in role faypik_runtime");
    if (process.argv.includes("--klein-rehearsal")) {
      const { rehearse }=await import("../tests/klein-benchmark.integration");
      await rehearse(client,PORT);
      return; // isolated fixture only, then normal cluster teardown
    }
    if (process.argv.includes("--security")) {
      const {securityTests}=await import("../tests/launch.integration");
      await securityTests(client,PORT);
    }

    // ---- Brand kit storage and free-credit duplicate protection -------------------
    const brandUser = await client.query<{ id: string }>("insert into auth.users (email, email_confirmed_at) values ('brand@example.test', now()) returning id");
    const brandWorkspace = await client.query<{ id: string }>(
      "insert into public.workspaces (owner_id, kind, name) values ($1,'personal','Brand workspace') returning id", [brandUser.rows[0].id]);
    const brandId = brandWorkspace.rows[0].id;
    await client.query("insert into private.brand_kits (workspace_id, data) values ($1, $2)", [brandId, JSON.stringify({
      name: "Filuma", audience: "designers", tone: "minimal",
      colors: { primary: "#B7A7FF", secondary: "#68E9F5", accent: "#090A10" },
    })]);
    assert(await scalar(client, "select count(*)::text as value from private.brand_kits") === "1", "brand kit stored per workspace");
    let oversized = false;
    try {
      await client.query("insert into private.brand_kits (workspace_id, data) values ($1, $2)", [brandId, JSON.stringify({ name: "x", blob: "a".repeat(9000) })]);
    } catch { oversized = true; }
    assert(oversized, "brand kit payload is bounded");

    await client.query("insert into private.generation_accounts (workspace_id, mode, available) values ($1,'live',0) on conflict do nothing", [brandId]);
    const grant = "welcome:" + brandId;
    await client.query("insert into private.generation_ledger (workspace_id, mode, entry_type, delta_available, delta_reserved, grant_reference) values ($1,'live','grant',40,0,$2)", [brandId, grant]);
    let duplicate = false;
    try {
      await client.query("insert into private.generation_ledger (workspace_id, mode, entry_type, delta_available, delta_reserved, grant_reference) values ($1,'live','grant',40,0,$2)", [brandId, grant]);
    } catch { duplicate = true; }
    assert(duplicate, "a duplicate welcome grant is rejected");
    const ignored = await client.query("insert into private.generation_ledger (workspace_id, mode, entry_type, delta_available, delta_reserved, grant_reference) values ($1,'live','grant',40,0,$2) on conflict do nothing", [brandId, grant]);
    assert(ignored.rowCount === 0, "on conflict do nothing keeps the welcome grant idempotent");

    // ---- Advanced settings are persisted on the priced quote ---------------------
    assert(await scalar(client, "select count(*)::text as value from information_schema.columns where table_schema = 'private' and table_name = 'generation_quotes' and column_name in ('seed', 'negative_prompt')") === "2", "quotes store seed and negative prompt");
    assert(await scalar(client, "select count(*)::text as value from pg_constraint where conrelid = 'private.generation_quotes'::regclass and contype = 'c' and pg_get_constraintdef(oid) like '%negative_prompt%'") === "1", "negative prompt length is bounded");
    assert(await scalar(client, "select count(*)::text as value from pg_constraint where conrelid = 'private.generation_quotes'::regclass and contype = 'c' and pg_get_constraintdef(oid) like '%seed%'") === "1", "seed range is bounded");
    // ---- Runtime role: brand_kits privileges and Auth isolation ------------------

    assert(await scalar(client, "select has_table_privilege('faypik_runtime','private.brand_kits','SELECT')::text as value") === "true", "runtime group can select brand kits");
    assert(await scalar(client, "select has_table_privilege('faypik_runtime','private.brand_kits','DELETE')::text as value") === "false", "runtime group cannot delete brand kits");
    assert(await scalar(client, "select has_table_privilege('faypik_runtime','auth.users','SELECT')::text as value") === "false", "runtime group cannot read auth.users");

    const runtime = new Client({ host: "127.0.0.1", port: PORT, user: "runtime_login", password: "runtime-pass", database: "postgres" });
    await runtime.connect();
    try {
      const own = await runtime.query("select count(*)::text as value from private.brand_kits where workspace_id = $1", [brandId]);
      assert(own.rows[0].value === "1", "runtime login reads its workspace brand kit through the server policy");
      let authDenied = false;
      try { await runtime.query("select id from auth.users"); } catch { authDenied = true; }
      assert(authDenied, "runtime login is denied direct Auth access");
      let deleteDenied = false;
      try { await runtime.query("delete from private.brand_kits where workspace_id = $1", [brandId]); } catch { deleteDenied = true; }
      assert(deleteDenied, "runtime login cannot delete brand kits");
      const update = await runtime.query("update private.brand_kits set data = data where workspace_id = $1", [brandId]);
      assert(update.rowCount === 1, "runtime login can update its brand kit");
    } finally {
      await runtime.end();
    }

    // ---- Path 2: existing data, upgraded by the plan migration -------------------
    await client.query("create database upgrade");
    upgrade = await connect("upgrade");
    await upgrade.query(supabaseFixture);
    for (const file of files.slice(0, 5)) await runFile(upgrade, file);

    const legacyUser = await upgrade.query<{ id: string }>(
      "insert into auth.users (email, email_confirmed_at) values ('legacy@example.test', now()) returning id",
    );
    const legacyWorkspace = await upgrade.query<{ id: string }>(
      "insert into public.workspaces (owner_id, kind, name) values ($1, 'personal', 'Legacy workspace') returning id",
      [legacyUser.rows[0].id],
    );
    await upgrade.query("insert into public.memberships (workspace_id, user_id, role) values ($1, $2, 'owner')", [legacyWorkspace.rows[0].id, legacyUser.rows[0].id]);

    const offer = await upgrade.query<{ id: string }>(`
      insert into private.billing_offers
        (environment, kind, plan_id, name, amount_minor, currency, credits, period_days, payment_method_id, renewal_method_id, provider_plan_id, enabled)
      values ('test','subscription','pro','Legacy Pro',1900,'USD',1900,30,11,12,13,true)
      returning id`);
    const order = await upgrade.query<{ id: string }>(`
      insert into private.billing_orders
        (workspace_id, offer_id, environment, kind, status, amount_minor, currency, entitlement, credits, period_days,
         payment_method_id, renewal_method_id, provider_plan_id, consent_version, provider_order_id)
      values ($1,$2,'test','subscription','paid',1900,'USD','pro',1900,30,11,12,13,'legacy-consent','legacy-order')
      returning id`, [legacyWorkspace.rows[0].id, offer.rows[0].id]);
    await upgrade.query(`
      insert into private.billing_subscriptions
        (workspace_id, order_id, environment, provider_subscription_id, provider_initial_transaction_id, plan_id, state, paid_through)
      values ($1,$2,'test','legacy-sub','legacy-tx','pro','active', now() + interval '20 days')`, [legacyWorkspace.rows[0].id, order.rows[0].id]);
    await upgrade.query("insert into private.commercial_accounts (workspace_id, generation_paused) values ($1, false)", [legacyWorkspace.rows[0].id]);

    for (const file of files.slice(files.indexOf(planMigration),-1)) await runFile(upgrade,file);
    await upgrade.query(`with p as (
      insert into private.workers_ai_permits(account_hash,workspace_id,operator_id,preset,free_verified,
        observed_at,remaining_floor,shared_reserve,max_neurons,evidence_ref)
      values(repeat('a',64),$1,$2,'flux-schnell-4-v1',true,now(),9000,200,500,'fixture')
      returning id,account_hash,workspace_id,max_neurons)
      insert into private.workers_ai_runs(permit_id,account_hash,workspace_id,reserved)
        select id,account_hash,workspace_id,max_neurons from p`,[legacyWorkspace.rows[0].id,legacyUser.rows[0].id]);
    await runFile(upgrade,files[files.length-1]);
    assert(await scalar(upgrade,`select count(*)::text as value from private.workers_ai_runs r
      join private.workers_ai_permits p on p.id=r.permit_id where p.preset='flux-schnell-4-v1'
        and r.state='running' and r.reserved=500`)==="1","existing Schnell reservation preserved");

    assert(await scalar(upgrade, "select plan_id as value from private.billing_subscriptions where provider_subscription_id = 'legacy-sub'") === "starter", "subscription plan migrated pro → starter");
    assert(await scalar(upgrade, "select entitlement as value from private.billing_orders where provider_order_id = 'legacy-order'") === "starter", "order entitlement migrated pro → starter");
    assert(await scalar(upgrade, "select plan_id as value from private.billing_offers where name = 'Legacy Pro'") === "starter", "offer plan migrated pro → starter");
    assert(await scalar(upgrade, "select count(*)::text as value from private.commercial_plans") === "5", "plan catalogue still has exactly five rows after upgrade");

    if (process.argv.includes("--security")) {
      const {execFileSync}=await import("node:child_process");
      await client.query("create database filuma_billing_test");
      execFileSync(process.execPath,["--import","tsx","tests/billing.integration.ts"],{
        stdio:"inherit",env:{...process.env,FAYPIK_DATABASE_URL:`postgres://postgres:postgres@127.0.0.1:${PORT}/filuma_billing_test`},
      });
    }
    if(process.argv.includes("--generation")){
      const {execFileSync}=await import("node:child_process");
      await client.query("create database filuma_phase2_test");
      execFileSync(process.execPath,["--import","tsx","tests/generation.integration.ts"],{
        stdio:"inherit",env:{...process.env,FAYPIK_DATABASE_URL:`postgres://postgres:postgres@127.0.0.1:${PORT}/filuma_phase2_test`},
      });
    }
    console.log("\nMIGRATION TESTS PASSED: fresh install and populated upgrade path.");
  } finally {
    try { await upgrade?.end(); } catch { /* already closed */ }
    try { await client?.end(); } catch { /* already closed */ }
    try { await pg.stop(); } catch { /* already stopped */ }
    await rm(dataDir, { recursive: true, force: true }).catch(() => undefined);
  }
}

main().then(
  () => process.exit(0),
  (error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  },
);
