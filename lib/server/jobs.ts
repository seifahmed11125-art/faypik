import { fixedRequest } from "./rate-card";
import { advancedCapabilities, isModel, models, needsPrompt, referenceLimit, type JobSummary, type Mode, type ModelId, type ProjectSummary, type QuoteSummary } from "../generation";
import { checkBudget, checkFunding, liveEligibility } from "./financial-guard";
import { commercialGeneration, Problem } from "./config";
import { enforceGenerationPolicy, entitlement } from "./entitlements";
import { approvedPrice } from "./prices";
import { storageUsage } from "./files";
import { database } from "./db";
import { trimmed, uuid } from "./http";

export type Scope = { workspaceId: string; userId: string };
type Balance = { available: number; reserved: number };

export async function balance(scope: Scope, mode: Mode) {
  return database().begin(async (tx) => {
    const [created] = await tx<Balance[]>`
      insert into private.generation_accounts (workspace_id, mode, available)
      values (${scope.workspaceId}, ${mode}, ${mode === "sandbox" ? 100 : 0})
      on conflict do nothing returning available, reserved
    `;
    if (created && mode === "sandbox") await tx`
      insert into private.generation_ledger (workspace_id, mode, entry_type, delta_available, delta_reserved)
      values (${scope.workspaceId}, ${mode}, 'grant', ${created.available}, 0)
    `;
    const [existing] = created ? [created] : await tx<Balance[]>`
      select available, reserved from private.generation_accounts where workspace_id = ${scope.workspaceId} and mode = ${mode}
    `;
    return existing;
  });
}

export async function projectList(scope: Scope) {
  return database()<ProjectSummary[]>`
    select id, name from public.projects where workspace_id = ${scope.workspaceId} and archived_at is null order by created_at desc limit 100
  `;
}

export async function createProject(scope: Scope, value: unknown) {
  const name = trimmed(value, 80);
  const [project] = await database()<ProjectSummary[]>`
    insert into public.projects (workspace_id, author_id, name)
    values (${scope.workspaceId}, ${scope.userId}, ${name}) returning id, name
  `;
  return project;
}

export async function jobList(scope: Scope, mode: Mode) {
  return database()<JobSummary[]>`
    select j.id, j.state, q.model_id as "modelId", q.project_id as "projectId", q.credits, j.created_at as "createdAt",
      (j.output_key is not null) as "hasOutput"
    from private.generation_jobs j join private.generation_quotes q on q.id = j.quote_id
    where j.workspace_id = ${scope.workspaceId} and j.mode = ${mode} order by j.created_at desc limit 30
  `;
}

export async function quote(scope: Scope, mode: Mode, body: Record<string, unknown>) {
  fixedRequest(body);
  const { modelId, ratio } = body;
  if (!isModel(modelId) || typeof ratio !== "string" || !(models[modelId].ratios as readonly string[]).includes(ratio)) {
    throw new Problem(400, "invalid_request");
  }
  const project = uuid(body.projectId);
  const prompt = needsPrompt(modelId) ? trimmed(body.prompt, 1800) : models[modelId].operation;
  const reference = models[modelId].reference ? uuid(body.referenceId) : null;
  if (reference && body.referenceConsent !== true) throw new Problem(400, "reference_consent_required");
  if (!reference && body.referenceId) throw new Problem(400, "invalid_request");
  const seedValue = body.seed === undefined || body.seed === null || body.seed === "" ? null : Number(body.seed);
  if (seedValue !== null && (!Number.isSafeInteger(seedValue) || seedValue < 0 || seedValue > 2147483647)) {
    throw new Problem(400, "invalid_seed");
  }
  if (seedValue !== null && !advancedCapabilities[modelId].seed) throw new Problem(400, "seed_unsupported");
  const negative = advancedCapabilities[modelId].negative && body.negativePrompt ? trimmed(body.negativePrompt, 500) : null;
  if (body.negativePrompt && !advancedCapabilities[modelId].negative) throw new Problem(400, "negative_unsupported");
  if (mode === "live") await liveEligibility(database(), scope);
  const price = await approvedPrice(modelId, mode);
  await balance(scope, mode);

  return database().begin(async (tx) => {
    await tx`select 1 from private.generation_accounts where workspace_id = ${scope.workspaceId} and mode = ${mode} for update`;
    await tx`
      delete from private.generation_quotes q where q.workspace_id = ${scope.workspaceId} and q.mode = ${mode}
        and q.expires_at <= now() and not exists (select 1 from private.generation_jobs j where j.quote_id = q.id)
    `;
    const [{ count }] = await tx<{ count: number }[]>`
      select count(*)::integer as count from private.generation_quotes q where q.workspace_id = ${scope.workspaceId}
        and q.mode = ${mode} and q.expires_at > now()
        and not exists (select 1 from private.generation_jobs j where j.quote_id = q.id)
    `;
    if (count >= 20) throw new Problem(429, "quote_limit");
    if (reference) {
      const [asset] = await tx`select 1 from public.assets where workspace_id = ${scope.workspaceId} and id = ${reference}
        and upload_state = 'ready' and hidden_at is null and mime_type = 'image/png' and byte_size <= ${referenceLimit}`;
      if (!asset) throw new Problem(404, "reference_unavailable");
    }
    const [result] = await tx<QuoteSummary[]>`
      insert into private.generation_quotes
        (workspace_id, mode, project_id, author_id, model_id, prompt, ratio, credits, max_cost_microusd, price_version, reference_asset_id, seed, negative_prompt, expires_at)
      select p.workspace_id, ${mode}, p.id, ${scope.userId}, ${modelId}, ${prompt}, ${ratio},
        ${price.credits}, ${price.maximum}, ${price.version}, ${reference}, ${seedValue}, ${negative}, now() + interval '5 minutes'
      from public.projects p where p.id = ${project} and p.workspace_id = ${scope.workspaceId} and p.archived_at is null
      returning id, credits, expires_at as "expiresAt"
    `;
    if (!result) throw new Problem(404, "project_not_found");
    return result;
  });
}

export async function retryQuote(scope: Scope, mode: Mode, jobId: string, referenceConsent=false) {
  const [previous] = await database()<{
    model_id: ModelId; project_id: string; prompt: string; ratio: string; reference_asset_id: string | null; seed: number | null; negative_prompt: string | null
  }[]>`select q.model_id, q.project_id, q.prompt, q.ratio, q.reference_asset_id, q.seed, q.negative_prompt
    from private.generation_jobs j join private.generation_quotes q on q.id = j.quote_id
    where j.id = ${jobId} and j.workspace_id = ${scope.workspaceId} and j.mode = ${mode}
      and q.author_id = ${scope.userId} and j.state in ('failed','canceled')
      and (j.mode='sandbox' or (j.dispatch_authorized_at is null and j.provider_request_id is null
        and j.provider_billable_units is null and j.verified_cost_microusd is null and (j.state='failed' or j.attempts=0))
        or (j.cost_confirmer is not null and j.usage_verified_at>=j.finished_at and j.verified_cost_microusd=0))`;
  if (!previous) throw new Problem(409, "retry_unavailable");
  return quote(scope, mode, { modelId: previous.model_id, projectId: previous.project_id, prompt: previous.prompt,
    ratio: previous.ratio, referenceId: previous.reference_asset_id, referenceConsent, seed: previous.seed, negativePrompt: previous.negative_prompt });
}

export async function submit(scope: Scope, mode: Mode, body: Record<string, unknown>) {
  const quoteId = uuid(body.quoteId);
  const idempotencyKey = uuid(body.idempotencyKey);
  return database().begin(async (tx) => {
    if (mode === "live") await tx`select 1 from public.workspaces where id = ${scope.workspaceId} for update`;
    const [account] = await tx<Balance[]>`
      select available, reserved from private.generation_accounts where workspace_id = ${scope.workspaceId}
        and mode = ${mode} for update
    `;
    if (!account) throw new Problem(404, "quote_not_found");
    const [existing] = await tx<{ id: string; quote_id: string }[]>`
      select id, quote_id from private.generation_jobs where workspace_id = ${scope.workspaceId} and mode = ${mode}
        and (quote_id = ${quoteId} or idempotency_key = ${idempotencyKey}) order by (idempotency_key = ${idempotencyKey}) desc limit 1
    `;
    if (existing) {
      if (existing.quote_id !== quoteId) throw new Problem(409, "idempotency_conflict");
      return { id: existing.id };
    }

    const [offer] = await tx<{ credits: number; price_version: string; model_id: ModelId; max_cost_microusd: number; valid: boolean; reference_asset_id: string | null }[]>`
      select q.credits, q.price_version, q.model_id, q.max_cost_microusd, q.reference_asset_id, q.expires_at > clock_timestamp() as valid
      from private.generation_quotes q join public.projects p on p.id = q.project_id and p.workspace_id = q.workspace_id
      where q.id = ${quoteId} and q.workspace_id = ${scope.workspaceId} and q.mode = ${mode}
        and q.author_id = ${scope.userId} and p.archived_at is null
        and not exists (select 1 from private.generation_quotes slot where slot.variation_batch=q.id)
    `;
    if (!offer) throw new Problem(404, "quote_not_found");
    const price = await approvedPrice(offer.model_id, mode, tx);
    if (!offer.valid || price.version !== offer.price_version || price.credits !== offer.credits ||
        price.maximum !== offer.max_cost_microusd || (mode === "live" && price.maximum <= 0)) throw new Problem(409, "quote_expired");
    if (offer.reference_asset_id) {
      const [active] = await tx`select 1 from public.assets where id = ${offer.reference_asset_id}
        and workspace_id = ${scope.workspaceId} and upload_state = 'ready' and hidden_at is null for share`;
      if (!active) throw new Problem(404, "reference_unavailable");
    }
    if (mode === "live") {
      await liveEligibility(tx, scope);
      await enforceGenerationPolicy(tx, scope.workspaceId);
      await checkFunding(tx,scope.workspaceId,account.available,offer.credits);
    }
    if (account.available < offer.credits) throw new Problem(409, "insufficient_credits");
    const [{ count }] = await tx<{ count: number }[]>`
      select count(*)::integer as count from private.generation_jobs where workspace_id = ${scope.workspaceId}
        and mode = ${mode} and state in ('reserved', 'submitting', 'queued', 'running', 'review')
    `;
    if (count >= 3 && (mode === "sandbox" || !commercialGeneration())) throw new Problem(429, "job_limit");

    const reservedBytes = mode === "live" ? models[offer.model_id].outputBytes : 0;
    if (mode === "live") {
      const plan = await entitlement(scope.workspaceId, "live", tx);
      if (await storageUsage(tx, scope.workspaceId) + BigInt(reservedBytes) > BigInt(plan.storage_bytes)) {
        throw new Problem(409, "storage_limit");
      }
      await checkBudget(tx,scope.workspaceId,offer.max_cost_microusd);
    }

    const [job] = await tx<{ id: string }[]>`
      insert into private.generation_jobs (workspace_id, mode, quote_id, idempotency_key, storage_bytes)
      values (${scope.workspaceId}, ${mode}, ${quoteId}, ${idempotencyKey}, ${reservedBytes}) returning id
    `;
    await tx`
      update private.generation_accounts set available = available - ${offer.credits}, reserved = reserved + ${offer.credits}
      where workspace_id = ${scope.workspaceId} and mode = ${mode}
    `;
    await tx`
      insert into private.generation_ledger (workspace_id, mode, job_id, entry_type, delta_available, delta_reserved)
      values (${scope.workspaceId}, ${mode}, ${job.id}, 'reserve', ${-offer.credits}, ${offer.credits})
    `;
    return job;
  });
}

export async function finish(jobId: string, terminal: "succeeded" | "failed" | "canceled", options: {
  lease?: string; scope?: Scope; mode?: Mode; output?: string; error?: string; billableUnits?: string; bytes?: number;
}) {
  return database().begin(async (tx) => {
    const [job] = await tx<{ id: string; workspace_id: string; mode: Mode; credits: number }[]>`
      select j.id, j.workspace_id, j.mode, q.credits from private.generation_jobs j
      join private.generation_quotes q on q.id = j.quote_id
      where j.id = ${jobId} and ${options.lease
        ? tx`j.lease_token = ${options.lease} and j.state in ('submitting', 'queued', 'running')`
        : tx`j.state = 'reserved' and j.attempts=0 and j.lease_token is null and j.dispatch_authorized_at is null
          and j.provider_request_id is null and j.provider_billable_units is null and j.workspace_id = ${options.scope?.workspaceId ?? null} and j.mode = ${options.mode ?? null}`}
      and (${terminal} <> 'canceled' or j.state='reserved')
      for update of j
    `;
    if (!job) return false;
    const returned = terminal === "succeeded" ? 0 : job.credits;
    await tx`
      update private.generation_accounts set available = available + ${returned}, reserved = reserved - ${job.credits}
      where workspace_id = ${job.workspace_id} and mode = ${job.mode}
    `;
    await tx`
      insert into private.generation_ledger (workspace_id, mode, job_id, entry_type, delta_available, delta_reserved)
      values (${job.workspace_id}, ${job.mode}, ${job.id}, ${returned ? "release" : "settle"}, ${returned}, ${-job.credits})
    `;
    await tx`
      update private.generation_jobs set state = ${terminal}, output_key = ${options.output ?? null},
        error_code = ${options.error ?? null}, storage_bytes = ${terminal === "succeeded" ? options.bytes ?? 0 : 0},
        provider_billable_units = ${options.billableUnits ?? null}::numeric, finished_at = now(), lease_until = null, lease_token = null
      where id = ${job.id}
    `;
    return true;
  });
}

export async function outputKey(scope: Scope, mode: Mode, id: string) {
  const [job] = await database()<{ output_key: string }[]>`
    select output_key from private.generation_jobs where id = ${id} and workspace_id = ${scope.workspaceId}
      and mode = ${mode} and state = 'succeeded' and hidden_at is null
  `;
  if (!job?.output_key) throw new Problem(404, "output_not_found");
  return job.output_key;
}
