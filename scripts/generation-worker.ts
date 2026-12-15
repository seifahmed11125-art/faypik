import { pathToFileURL } from "node:url";
import { loadEnvFile } from "node:process";
import { setTimeout } from "node:timers/promises";
import { mode } from "../lib/server/config";
import { approvedPrice } from "../lib/server/prices";
import { database } from "../lib/server/db";
import { finish } from "../lib/server/jobs";
import { ProviderRejected, pollProvider, submitProvider, type ProviderJob } from "../lib/server/provider";
import { reportError } from "../lib/server/monitoring";
import { outputStorage } from "../lib/server/storage";
import type { Mode, State } from "../lib/generation";

type Claimed = ProviderJob & {
  workspace_id: string; state: State; lease_token: string; price_version: string; expired: boolean;
};

async function claim(mode: Mode) {
  return database().begin(async (tx) => {
    // A dead process might have submitted successfully before saving the request ID.
    await tx`
      update private.generation_jobs set state = 'review', error_code = 'submission_unconfirmed',
        lease_token = null, lease_until = null
      where mode = ${mode} and state = 'submitting' and lease_until <= now()
    `;
    const [job] = await tx<Claimed[]>`
      with candidate as (
        select id from private.generation_jobs where mode = ${mode}
          and state in ('reserved', 'queued', 'running') and available_at <= now()
          and (lease_until is null or lease_until <= now())
        order by available_at, created_at limit 1 for update skip locked
      ), leased as (
        update private.generation_jobs j set state = case when j.state = 'reserved' then 'submitting' else j.state end,
          lease_token = gen_random_uuid(), lease_until = now() + interval '120 seconds', attempts = attempts + 1
        from candidate where j.id = candidate.id returning j.*
      )
      select j.id, j.workspace_id, j.state, j.provider_request_id, j.attempts, j.lease_token,
        q.model_id, q.prompt, q.ratio, q.seed, q.negative_prompt, q.price_version, q.reference_asset_id, j.created_at < now() - interval '15 minutes' as expired
      from leased j join private.generation_quotes q on q.id = j.quote_id
    `;
    return job;
  });
}

async function advance(job: Claimed, state: "queued" | "running" | "review", options: {
  request?: string; error?: string; delay?: number;
} = {}) {
  await database()`
    update private.generation_jobs set state = ${state}, provider_request_id = coalesce(${options.request ?? null}, provider_request_id),
      attempts = case when ${Boolean(options.request)} then 0 else attempts end,
      error_code = ${options.error ?? null}, lease_token = null, lease_until = null,
      available_at = now() + ${options.delay ?? 0}::integer * interval '1 second'
    where id = ${job.id} and lease_token = ${job.lease_token}
  `;
}

async function processJob(mode: Mode, job: Claimed) {
  try {
    if (job.state === "submitting") {
      let priceValid = false;
      try { priceValid = (await approvedPrice(job.model_id, mode)).version === job.price_version; } catch { /* price is unavailable */ }
      if (!priceValid || job.expired) throw new ProviderRejected("request_expired");
      const request = await submitProvider(mode, job);
      await advance(job, "queued", { request, delay: mode === "sandbox" ? 1 : 5 });
      return;
    }
    const result = await pollProvider(mode, job);
    if (result.state !== "succeeded") {
      if (job.attempts >= 90) await advance(job, "review", { error: "poll_limit" });
      else await advance(job, result.state, { delay: mode === "sandbox" ? 1 : 10 });
      return;
    }

    const key = `${job.workspace_id}/${job.id}/result.${result.extension}`;
    const { error } = await outputStorage().upload(key, result.bytes, { contentType: result.type, upsert: true, cacheControl: "0" });
    if (error) throw new Error("storage_unavailable");
    await finish(job.id, "succeeded", { lease: job.lease_token, output: key, billableUnits: result.billableUnits, bytes: mode === "live" ? result.bytes.length : 0 });
  } catch (error) {
    if (error instanceof ProviderRejected) {
      await finish(job.id, "failed", { lease: job.lease_token, error: error.message });
    } else if (job.state === "submitting" || job.attempts >= 90) {
      reportError("generation-needs-review", error);
      await advance(job, "review", { error: job.state === "submitting" ? "submission_unconfirmed" : "result_unconfirmed" });
    } else {
      await advance(job, job.state === "running" ? "running" : "queued", { delay: Math.min(60, 2 ** Math.min(job.attempts, 6)) });
    }
  }
}

// One iteration is testable without loading credentials or starting the CLI.
export async function processNextJob(currentMode:Mode) {
  const job=await claim(currentMode);
  if(!job) return false;
  await processJob(currentMode,job);
  return true;
}

async function run() {
  try { if(process.env.NODE_ENV!=="test") loadEnvFile(".env.local"); } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  }
  const currentMode = mode();
  if (!currentMode) throw new Error("Generation worker mode is disabled");
  let running = true;
  process.on("SIGTERM", () => { running = false; });
  process.on("SIGINT", () => { running = false; });
  console.log(`filuma generation worker (${currentMode})`);

  try {
    while (running) {
      try {
        if (!await processNextJob(currentMode)) await setTimeout(750);
      } catch (error) {
        reportError("generation-worker", error);
        await setTimeout(3000);
      }
    }
  } finally {
    await database().end({ timeout: 5 });
  }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url) void run().catch((error) => {
  console.error(error instanceof Error ? error.message : "Generation worker failed");
  process.exitCode = 1;
});
