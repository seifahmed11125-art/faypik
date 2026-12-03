import { isModel, models, type JobSummary, type Mode, type ModelId, type ProjectSummary, type QuoteSummary } from "../generation";
import { approvedPrice, commercialGeneration, integerSetting, Problem } from "./config";
import { enforceGenerationPolicy, entitlement } from "./entitlements";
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
    select id, name from public.projects where workspace_id = ${scope.workspaceId} order by created_at desc limit 100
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
    select j.id, j.state, q.model_id as "modelId", q.project_id as "projectId", q.credits, j.created_at as "createdAt"
    from private.generation_jobs j join private.generation_quotes q on q.id = j.quote_id
    where j.workspace_id = ${scope.workspaceId} and j.mode = ${mode} order by j.created_at desc limit 30
  `;
}

export async function quote(scope: Scope, mode: Mode, body: Record<string, unknown>) {
  const { modelId, ratio } = body;
  if (!isModel(modelId) || typeof ratio !== "string" || !(models[modelId].ratios as readonly string[]).includes(ratio)) {
    throw new Problem(400, "invalid_request");
  }
  const project = uuid(body.projectId);
  const prompt = trimmed(body.prompt, 1800);
  const price = approvedPrice(modelId, mode);
  if (mode === "live" && (await entitlement(scope.workspaceId)).paused) throw new Problem(403, "workspace_paused");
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
    const [result] = await tx<QuoteSummary[]>`
      insert into private.generation_quotes
        (workspace_id, mode, project_id, author_id, model_id, prompt, ratio, credits, max_cost_microusd, price_version, expires_at)
      select p.workspace_id, ${mode}, p.id, ${scope.userId}, ${modelId}, ${prompt}, ${ratio},
        ${price.credits}, ${price.maximum}, ${price.version}, now() + interval '5 minutes'
      from public.projects p where p.id = ${project} and p.workspace_id = ${scope.workspaceId}
      returning id, credits, expires_at as "expiresAt"
    `;
    if (!result) throw new Problem(404, "project_not_found");
    return result;
  });
}

export async function submit(scope: Scope, mode: Mode, body: Record<string, unknown>) {
  const quoteId = uuid(body.quoteId);
  const idempotencyKey = uuid(body.idempotencyKey);
  return database().begin(async (tx) => {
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

    const [offer] = await tx<{ credits: number; price_version: string; model_id: ModelId; max_cost_microusd: number; valid: boolean }[]>`
      select credits, price_version, model_id, max_cost_microusd, expires_at > now() as valid from private.generation_quotes
      where id = ${quoteId} and workspace_id = ${scope.workspaceId} and mode = ${mode} and author_id = ${scope.userId}
    `;
    if (!offer) throw new Problem(404, "quote_not_found");
    if (!offer.valid || approvedPrice(offer.model_id, mode).version !== offer.price_version) throw new Problem(409, "quote_expired");
    if (mode === "live") await enforceGenerationPolicy(tx, scope.workspaceId);
    if (account.available < offer.credits) throw new Problem(409, "insufficient_credits");
    const [{ count }] = await tx<{ count: number }[]>`
      select count(*)::integer as count from private.generation_jobs where workspace_id = ${scope.workspaceId}
        and mode = ${mode} and state in ('reserved', 'submitting', 'queued', 'running', 'review')
    `;
    if (count >= 3 && (mode === "sandbox" || !commercialGeneration())) throw new Problem(429, "job_limit");

    if (mode === "live") {
      // Serialize the cost cap across accounts. Pending work can run after midnight.
      await tx`select pg_advisory_xact_lock(9928541)`;
      const [{ total }] = await tx<{ total: string }[]>`
        select coalesce(sum(q.max_cost_microusd), 0)::text as total
        from private.generation_jobs j join private.generation_quotes q on q.id = j.quote_id
        where j.mode = 'live' and j.state <> 'canceled' and (
          j.finished_at >= date_trunc('day', now(), 'UTC') or j.finished_at is null
        )
      `;
      if (Number(total) + offer.max_cost_microusd > integerSetting("FAYPIK_LIVE_DAILY_MAX_MICROUSD")) {
        throw new Problem(429, "provider_budget_reached");
      }
    }

    const [job] = await tx<{ id: string }[]>`
      insert into private.generation_jobs (workspace_id, mode, quote_id, idempotency_key)
      values (${scope.workspaceId}, ${mode}, ${quoteId}, ${idempotencyKey}) returning id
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
  lease?: string; scope?: Scope; mode?: Mode; output?: string; error?: string; billableUnits?: string;
}) {
  return database().begin(async (tx) => {
    const [job] = await tx<{ id: string; workspace_id: string; mode: Mode; credits: number }[]>`
      select j.id, j.workspace_id, j.mode, q.credits from private.generation_jobs j
      join private.generation_quotes q on q.id = j.quote_id
      where j.id = ${jobId} and ${options.lease
        ? tx`j.lease_token = ${options.lease} and j.state in ('submitting', 'queued', 'running')`
        : tx`j.state = 'reserved' and j.workspace_id = ${options.scope?.workspaceId ?? null} and j.mode = ${options.mode ?? null}`}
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
        error_code = ${options.error ?? null}, provider_billable_units = ${options.billableUnits ?? null}::numeric, finished_at = now(), lease_until = null, lease_token = null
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
