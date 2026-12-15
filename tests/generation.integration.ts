import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { readdir, readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { setTimeout } from "node:timers/promises";
import { database } from "../lib/server/db";
import { balance, createProject, finish, jobList, outputKey, quote, submit, type Scope } from "../lib/server/jobs";
import { Problem } from "../lib/server/config";
import { falBody } from "../lib/server/provider";
import { approvedPrice } from "../lib/server/prices";
import { signedOutput } from "../lib/server/storage";

const url = new URL(process.env.FAYPIK_DATABASE_URL ?? "about:blank");
assert.ok(["localhost", "127.0.0.1"].includes(url.hostname) && url.pathname.startsWith("/filuma_phase2_test"),
  "Use a fresh, disposable local filuma_phase2_test database.");

const db = database();
const uploaded = new Map<string, { size: number; type: string }>();
const storage = createServer(async (request, response) => {
  const path = request.url ?? "";
  if (request.method === "POST" && path.startsWith("/storage/v1/object/generation-outputs/")) {
    let size = 0;
    for await (const part of request) size += part.length;
    uploaded.set(path.split("/generation-outputs/")[1], { size, type: request.headers["content-type"] ?? "" });
    response.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify({ Key: path }));
  } else if (request.method === "POST" && path.startsWith("/storage/v1/object/sign/generation-outputs/")) {
    const key = path.split("/generation-outputs/")[1];
    const body = uploaded.has(key) ? { signedURL: `/object/sign/generation-outputs/${key}?token=test-fixture` } : { message: "not found" };
    response.writeHead(uploaded.has(key) ? 200 : 404, { "Content-Type": "application/json" }).end(JSON.stringify(body));
  } else response.writeHead(404).end();
});

async function seed() {
  // Stand-ins for Supabase infrastructure. The application migrations run unchanged.
  await db.unsafe(`
    do $roles$ begin
      if not exists (select from pg_roles where rolname = 'anon') then create role anon; end if;
      if not exists (select from pg_roles where rolname = 'authenticated') then create role authenticated; end if;
      if not exists (select from pg_roles where rolname = 'service_role') then create role service_role; end if;
    end $roles$;
    create schema auth;
    grant usage on schema auth to authenticated;
    create schema storage;
    create table auth.users (id uuid primary key, email_confirmed_at timestamptz, email text);
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
    $$;
    create table storage.buckets (
      id text primary key, name text not null, public boolean, file_size_limit bigint, allowed_mime_types text[]
    );
  `);
  const migrations = "supabase/migrations";
  for (const name of (await readdir(migrations)).filter((name) => name.endsWith(".sql")).sort()) {
    await db.unsafe(await readFile(`${migrations}/${name}`, "utf8"));
  }
}

async function owner(): Promise<Scope> {
  const userId = crypto.randomUUID();
  await db`insert into auth.users (id, email_confirmed_at) values (${userId}, now())`;
  return db.begin(async (tx) => {
    await tx`set local role authenticated`;
    await tx`select set_config('request.jwt.claim.sub', ${userId}, true)`;
    const [{ workspace_id }] = await tx<{ workspace_id: string }[]>`select public.ensure_personal_workspace() as workspace_id`;
    return { workspaceId: workspace_id, userId };
  });
}

async function waitForJob(scope: Scope, id: string) {
  for (let attempt = 0; attempt < 60; attempt++) {
    const job = (await jobList(scope, "sandbox")).find((item) => item.id === id);
    if (job?.state === "succeeded") return job;
    assert.ok(job?.state !== "review" && job?.state !== "failed", `Unexpected terminal status ${job?.state}`);
    await setTimeout(250);
  }
  assert.fail("Worker did not settle the job");
}

async function run() {
  await seed();
  const creator = await owner();
  const other = await owner();
  const project = await createProject(creator, "Studio");
  const foreignProject = await createProject(other, "Separate");
  const params = { modelId: "flux-schnell", prompt: "A blue glass sculpture", ratio: "1:1", projectId: project.id };
  await assert.rejects(() => quote(creator, "sandbox", { ...params, projectId: foreignProject.id }), { code: "project_not_found" });
  await db.begin(async (tx) => {
    await tx`set local role authenticated`;
    await tx`select set_config('request.jwt.claim.sub', ${other.userId}, true)`;
    const rows = await tx`select id from public.projects where id = ${project.id}`;
    assert.equal(rows.length, 0);
  });
  await assert.rejects(() => db.begin(async (tx) => {
    await tx`set local role authenticated`;
    await tx`select * from private.generation_accounts`;
  }), { code: "42501" });
  console.log("PASS workspace isolation and browser role ledger denial");

  const providerJob = { id: "fixture", prompt: "Local payload test", ratio: "1:1", attempts: 0, provider_request_id: null };
  assert.equal(falBody({ ...providerJob, model_id: "wan-22", ratio:"16:9" }).num_frames, 81);
  assert.equal(falBody({ ...providerJob, model_id: "aura-sr" }, "data:image/png;base64,fixture").upscale_factor, 4);
  assert.equal(falBody({ ...providerJob, model_id: "birefnet" }, "data:image/png;base64,fixture").output_format, "png");
  const edit = falBody({ ...providerJob, model_id: "flux-edit" }, "data:image/png;base64,fixture");
  assert.ok("strength" in edit);
  assert.equal(edit.strength, 0.7);
  await assert.rejects(() => approvedPrice("birefnet", "live"), { code: "pricing_unavailable" });
  await db`insert into private.generation_prices(model_id,credits,maximum_microusd,enabled)
    values ('birefnet',3,15000,true)`;
  await assert.rejects(() => approvedPrice("birefnet", "live"), { code: "pricing_unavailable" });
  await db`insert into private.generation_prices(model_id,credits,maximum_microusd,enabled)
    values ('birefnet',3,15000,false)`;
  await assert.rejects(() => approvedPrice("birefnet", "live"), { code: "provider_paused" });
  assert.equal((await approvedPrice("birefnet", "sandbox")).maximum, 0);
  console.log("PASS provider payload bounds, immutable pricing revisions and sandbox isolation");

  const offer = await quote(creator, "sandbox", params);
  const input = { quoteId: offer.id, idempotencyKey: crypto.randomUUID() };
  await balance(other, "sandbox");
  await assert.rejects(() => submit(other, "sandbox", input), { code: "quote_not_found" });
  const duplicates = await Promise.all(Array.from({ length: 20 }, () => submit(creator, "sandbox", input)));
  assert.equal(new Set(duplicates.map(({ id }) => id)).size, 1);
  assert.deepEqual(await balance(creator, "sandbox"), { available: 96, reserved: 4 });
  assert.equal(await finish(duplicates[0].id, "canceled", { scope: other, mode: "sandbox" }), false);
  assert.equal(await finish(duplicates[0].id, "canceled", { scope: creator, mode: "sandbox" }), true);
  assert.equal(await finish(duplicates[0].id, "canceled", { scope: creator, mode: "sandbox" }), false);
  assert.deepEqual(await balance(creator, "sandbox"), { available: 100, reserved: 0 });
  console.log("PASS 20 concurrent submissions, idempotent reserve and one cancellation refund");

  const expired = await quote(creator, "sandbox", params);
  await db`update private.generation_quotes set expires_at = now() - interval '1 second' where id = ${expired.id}`;
  await assert.rejects(() => submit(creator, "sandbox", { quoteId: expired.id, idempotencyKey: crypto.randomUUID() }), { code: "quote_expired" });
  await db`update private.generation_accounts set available = 4 where workspace_id = ${creator.workspaceId}`;
  const competing = await Promise.all([quote(creator, "sandbox", params), quote(creator, "sandbox", params)]);
  const races = await Promise.allSettled(competing.map((item) => submit(creator, "sandbox", { quoteId: item.id, idempotencyKey: crypto.randomUUID() })));
  const winners = races.flatMap((result) => result.status === "fulfilled" ? [result.value] : []);
  const losers = races.flatMap((result) => result.status === "rejected" ? [result.reason] : []);
  assert.equal(winners.length, 1);
  assert.ok(losers[0] instanceof Problem && losers[0].code === "insufficient_credits");
  const image = winners[0];
  await db`update private.generation_accounts set available = 96 where workspace_id = ${creator.workspaceId}`;
  const videoOffer = await quote(creator, "sandbox", { ...params, modelId: "wan-22", ratio: "16:9" });
  const video = await submit(creator, "sandbox", { quoteId: videoOffer.id, idempotencyKey: crypto.randomUUID() });
  console.log("PASS expired quote and independent quotes competing for the same balance");

  const ambiguousQuote = await quote(other, "sandbox", { ...params, projectId: foreignProject.id });
  const ambiguous = await submit(other, "sandbox", { quoteId: ambiguousQuote.id, idempotencyKey: crypto.randomUUID() });
  await db`update private.generation_jobs set state = 'submitting', lease_until = now() - interval '1 second' where id = ${ambiguous.id}`;

  await new Promise<void>((resolve) => storage.listen(0, "127.0.0.1", resolve));
  const address = storage.address();
  assert.ok(address && typeof address !== "string");
  const storageURL = `http://127.0.0.1:${address.port}`;
  process.env.NEXT_PUBLIC_SUPABASE_URL = storageURL;
  process.env.SUPABASE_SERVICE_ROLE_KEY = "sandbox-storage-fixture-key";

  const workers = Array.from({ length: 2 }, () => spawn(process.execPath, ["--import", "tsx", "scripts/generation-worker.ts"], {
    stdio: "inherit",
    env: { ...process.env, NODE_ENV: "test", FAYPIK_GENERATION_MODE: "sandbox" },
  }));

  try {
    await Promise.all([waitForJob(creator, image.id), waitForJob(creator, video.id)]);
    const imageKey = await outputKey(creator, "sandbox", image.id);
    const videoKey = await outputKey(creator, "sandbox", video.id);
    assert.equal(uploaded.get(imageKey)?.type, "image/webp");
    assert.equal(uploaded.get(videoKey)?.type, "video/mp4");
    assert.ok((uploaded.get(videoKey)?.size ?? 0) > 0);
    assert.equal(uploaded.size, 2);
    assert.match(await signedOutput(imageKey), /token=test-fixture$/);
    await assert.rejects(() => outputKey(other, "sandbox", image.id), { code: "output_not_found" });
    assert.deepEqual(await balance(creator, "sandbox"), { available: 76, reserved: 0 });
    assert.equal((await jobList(other, "sandbox"))[0].state, "review");
    assert.deepEqual(await balance(other, "sandbox"), { available: 96, reserved: 4 });
    console.log("PASS competing workers, image/video persistence adapter, signed output, durable credit settlement and ambiguous submission hold");
  } finally {
    await Promise.all(workers.map(async (worker) => {
      if (worker.exitCode !== null) return;
      worker.kill("SIGTERM");
      await once(worker, "exit");
    }));
  }
}

void run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
}).finally(async () => {
  storage.close();
  await db.end({ timeout: 5 });
});
