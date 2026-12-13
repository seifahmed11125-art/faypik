/**
 * Local migration verification.
 *
 * Starts a disposable PostgreSQL cluster with embedded-postgres (no Docker, no paid service), creates
 * the minimal Supabase fixtures the migrations depend on, then verifies both paths:
 *   1. a fresh database receiving all six migrations in order;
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

const root = resolve(import.meta.dirname, "..");
const migrationsDir = join(root, "supabase/migrations");
const PORT = 55433;

const rolesFixture = `
create role anon nologin;
create role authenticated nologin;
create role service_role nologin;
`;

const supabaseFixture = `
create schema auth;
create table auth.users (
  id uuid primary key default gen_random_uuid(),
  email text unique,
  email_confirmed_at timestamptz
);
create function auth.uid() returns uuid language sql stable as $$ select null::uuid $$;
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
    assert(files.length === 6, "expected six migrations");
    const planMigration = files[5];

    // ---- Path 1: fresh database -------------------------------------------------
    await client.query(rolesFixture);
    await client.query(supabaseFixture);
    for (const file of files) await runFile(client, file);

    const planIds = await client.query<{ id: string }>("select id from private.commercial_plans order by id");
    assert(planIds.rows.map((row) => row.id).join(",") === "creator,free,lite,starter,studio", "fresh database has the five published plans");
    const freeGrant = await scalar(client, "select monthly_free_credits::text as value from private.commercial_plans where id = 'free'");
    assert(freeGrant === "100", `free plan grants 100 welcome credits (got ${String(freeGrant)})`);
    const buckets = await scalar(client, "select count(*)::text as value from storage.buckets where id in ('workspace-assets','generation-outputs') and public is false");
    assert(buckets === "2", "two private buckets");
    const rls = await scalar(client, "select count(*)::text as value from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname in ('public','private') and c.relkind = 'r' and c.relrowsecurity");
    assert(rls === "22", `22 RLS-enabled tables (got ${String(rls)})`);

    let rejected = false;
    try {
      await client.query("insert into private.billing_offers (environment,kind,plan_id,name,amount_minor,currency,credits,period_days,payment_method_id,renewal_method_id,provider_plan_id,enabled) values ('test','subscription','pro','legacy',1900,'USD',1900,30,1,1,1,false)");
    } catch { rejected = true; }
    assert(rejected, "retired plan id 'pro' is rejected after the migration");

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

    await runFile(upgrade, planMigration);

    assert(await scalar(upgrade, "select plan_id as value from private.billing_subscriptions where provider_subscription_id = 'legacy-sub'") === "starter", "subscription plan migrated pro → starter");
    assert(await scalar(upgrade, "select entitlement as value from private.billing_orders where provider_order_id = 'legacy-order'") === "starter", "order entitlement migrated pro → starter");
    assert(await scalar(upgrade, "select plan_id as value from private.billing_offers where name = 'Legacy Pro'") === "starter", "offer plan migrated pro → starter");
    assert(await scalar(upgrade, "select count(*)::text as value from private.commercial_plans") === "5", "plan catalogue still has exactly five rows after upgrade");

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
