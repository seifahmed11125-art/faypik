import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { offers, reconcilePayment } from "../lib/server/billing";
import { database } from "../lib/server/db";
import { entitlement } from "../lib/server/entitlements";
import { imageMime } from "../lib/server/files";
import { payment, verifyTransaction, type Payment, type ProviderSubscription } from "../lib/server/paymob";

const url = new URL(process.env.FAYPIK_DATABASE_URL ?? "about:blank");
assert.ok(["localhost","127.0.0.1"].includes(url.hostname) && url.pathname.startsWith("/filuma_billing_test"),
  "Use a fresh, disposable local database named filuma_billing_test.");
const db = database();

async function run() {
  const raw = { id: 987, integration_id: 12, amount_cents: 500, currency: "EGP",
    created_at: "2026-12-03T11:12:00Z", order: { id: 341 }, owner: 88,
    pending: false, error_occured: false, has_parent_transaction: false, is_3d_secure: true,
    is_auth: false, is_capture: false, is_refunded: false, is_standalone_payment: true, is_voided: false,
    source_data: { pan: "1234", sub_type: "Visa", type: "card" }, success: true };
  const canonical = "5002026-12-03T11:12:00ZEGPfalsefalse98712truefalsefalsefalsetruefalse34188false1234Visacardtrue";
  const key = "throwaway-test-only-key";
  const signature = createHmac("sha512", key).update(canonical).digest("hex");
  assert.equal(verifyTransaction({ type: "TRANSACTION", obj: raw }, signature, key), "987");
  assert.throws(() => verifyTransaction({ type: "TRANSACTION", obj: { ...raw, amount_cents: 1 } }, signature, key), { code: "invalid_signature" });
  assert.throws(() => verifyTransaction({ type: "TRANSACTION", obj: { ...raw, order: { id: 7 } } }, signature, key), { code: "invalid_signature" });
  assert.equal(payment({ ...raw, is_live: false })?.paid, true);
  assert.equal(payment({ ...raw, is_auth: true, is_live: false })?.paid, false);
  assert.equal(payment({ ...raw, is_live: false, refunded_amount_cents: 1 })?.reversal, true);
  assert.equal(imageMime(Buffer.from("<svg onload=alert(1)>")), null);
  assert.equal(imageMime(await readFile("public/art/concept-4.webp")), "image/webp");
  console.log("PASS Paymob HMAC integrity, authorization and refund classification, and file-type screening");

  await db.unsafe(`
    do $roles$ begin
      if not exists (select from pg_roles where rolname='anon') then create role anon; end if;
      if not exists (select from pg_roles where rolname='authenticated') then create role authenticated; end if;
      if not exists (select from pg_roles where rolname='service_role') then create role service_role; end if;
    end $roles$;
    create schema auth;
    create schema storage;
    create table auth.users(id uuid primary key,email_confirmed_at timestamptz,email text);
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid
    $$;
    create table storage.buckets(id text primary key,name text not null,public boolean,file_size_limit bigint,allowed_mime_types text[]);
  `);
  const migrations = "supabase/migrations";
  for (const name of (await readdir(migrations)).filter((name) => name.endsWith(".sql")).sort()) {
    await db.unsafe(await readFile(`${migrations}/${name}`, "utf8"));
  }
  await assert.rejects(() => db.begin(async (tx) => {
    await tx`set local role authenticated`;
    await tx`select * from private.billing_orders`;
  }), { code: "42501" });
  const owner = crypto.randomUUID();
  await db`insert into auth.users (id, email_confirmed_at) values (${owner},now())`;
  const [{ id: workspace }] = await db<{ id: string }[]>`insert into public.workspaces(name,owner_id)
    values ('Billing isolated test',${owner}) returning id`;
  const [{ id: pack }] = await db<{ id: string }[]>`insert into private.billing_offers
    (environment,kind,name,amount_minor,currency,credits,payment_method_id)
    values ('test','credits','Test credits',500,'EGP',15,12) returning id`;
  await db`update private.billing_offers set enabled=true where id=${pack}`;
  assert.ok((await offers("test")).some(o=>o.id===pack));
  await db`update private.billing_offers set amount_minor=501 where id=${pack}`;
  assert.ok(!(await offers("test")).some(o=>o.id===pack));
  await db`update private.billing_offers set amount_minor=500 where id=${pack}`;
  const [{ id: pro }] = await db<{ id: string }[]>`insert into private.billing_offers
    (environment,kind,plan_id,name,amount_minor,currency,credits,period_days,payment_method_id,renewal_method_id,provider_plan_id)
    values ('test','subscription','starter','Test Starter',900,'EGP',40,30,12,15,300) returning id`;
  await db`insert into private.billing_orders
    (workspace_id,offer_id,environment,kind,amount_minor,currency,credits,payment_method_id,provider_order_id,consent_version)
    values (${workspace},${pack},'test','credits',500,'EGP',15,12,'341','test')`;
  const [{ id: order }] = await db<{ id: string }[]>`insert into private.billing_orders
    (workspace_id,offer_id,environment,kind,amount_minor,currency,credits,payment_method_id,provider_order_id,consent_version,
      entitlement,period_days,renewal_method_id,provider_plan_id)
    values (${workspace},${pro},'test','subscription',900,'EGP',40,12,'342','test','starter',30,15,300) returning id`;
  const settled = payment({ ...raw, is_live: false })!;
  await assert.rejects(() => reconcilePayment("test", { ...settled, amount: 501 }), { code: "payment_mismatch" });
  await reconcilePayment("live", settled);
  await Promise.all(Array.from({ length: 12 }, () => reconcilePayment("test", settled)));
  const [{ available }] = await db<{ available: number }[]>`select available from private.generation_accounts where workspace_id = ${workspace} and mode='sandbox'`;
  assert.equal(available, 15);

  const start = new Date();
  const first: Payment = { ...settled, id: "2001", orderId: "342", amount: 900, occurredAt: start };
  const sub: ProviderSubscription = { id: "1001", initial: first.id, plan: "300", amount: 900, days: 30, state: "active" };
  await assert.rejects(() => reconcilePayment("test", first, { ...sub, plan: "301" }), { code: "payment_requires_reconciliation" });
  await reconcilePayment("test", first, sub);
  assert.equal((await entitlement(workspace, "test")).id, "starter");
  assert.equal((await entitlement(workspace, "live")).id, "free");

  const renewal: Payment = { ...first, id: "2002", orderId: "343", method: "15", occurredAt: new Date(start.getTime() + 30 * 86400000) };
  await Promise.all(Array.from({ length: 8 }, () => reconcilePayment("test", renewal, sub)));
  const [after] = await db<{ available: number; paid_through: Date }[]>`
    select a.available,s.paid_through from private.generation_accounts a join private.billing_subscriptions s
      on s.workspace_id=a.workspace_id where a.workspace_id=${workspace} and a.mode='sandbox' and s.order_id=${order}
  `;
  assert.equal(after.available, 95);
  assert.equal(after.paid_through.getTime(), start.getTime() + 60 * 86400000);
  await db`update private.billing_subscriptions set state='canceled' where order_id=${order}`;
  assert.equal((await entitlement(workspace, "test")).id, "starter");
  await reconcilePayment("test", { ...renewal, paid: false, reversal: true }, sub);
  assert.equal((await entitlement(workspace, "test")).id, "free");
  assert.equal((await entitlement(workspace, "test")).paused, true);
  assert.equal((await entitlement(workspace, "live")).paused, false);
  await reconcilePayment("test", renewal, sub);
  const [{ count }] = await db<{ count: number }[]>`select count(*)::integer as count from private.billing_transactions`;
  assert.equal(count, 3);
  console.log("PASS isolated billing, concurrent idempotency, renewal, paid-through cancellation, reversal hold and replay");
}
void run().catch((error) => { console.error(error); process.exitCode = 1; }).finally(() => db.end({ timeout: 5 }));
