import type { TransactionSql } from "postgres";
import type { Tier } from "../commerce";
import { Problem } from "./config";
import { database } from "./db";

type Db = TransactionSql | ReturnType<typeof database>;
export type Entitlement = { id: Tier; daily_jobs: number; active_jobs: number; storage_bytes: string; monthly_free_credits: number; paused: boolean };

export async function entitlement(workspace: string, environment = "live", db: Db = database()): Promise<Entitlement> {
  const [plan] = await db<Entitlement[]>`
    select p.id, p.daily_jobs, p.active_jobs, p.storage_bytes::text, p.monthly_free_credits,
      (coalesce(a.generation_paused or case when ${environment} = 'test' then a.test_billing_hold else a.billing_hold end, false)
      or exists (select 1 from private.account_privacy_requests d where d.workspace_id = ${workspace} and d.state = 'requested')) as paused
    from private.commercial_plans p left join private.commercial_accounts a on a.workspace_id = ${workspace}
    where p.id = coalesce((
      select plan_id from private.billing_subscriptions
      where workspace_id = ${workspace} and environment = ${environment}
        and state in ('active', 'canceled') and paid_through > now()
      order by paid_through desc limit 1
    ), 'free')
  `;
  if (!plan) throw new Problem(503, "configuration_required");
  return plan;
}

export async function credit(tx: TransactionSql, workspace: string, mode: "sandbox" | "live", amount: number, reference: string) {
  if (!amount) return;
  await tx`insert into private.generation_accounts (workspace_id, mode) values (${workspace}, ${mode}) on conflict do nothing`;
  await tx`select 1 from private.generation_accounts where workspace_id = ${workspace} and mode = ${mode} for update`;
  const [grant] = await tx`
    insert into private.generation_ledger (workspace_id, mode, entry_type, delta_available, delta_reserved, grant_reference)
    values (${workspace}, ${mode}, 'grant', ${amount}, 0, ${reference})
    on conflict do nothing returning id
  `;
  if (grant) await tx`
    update private.generation_accounts set available = available + ${amount}
    where workspace_id = ${workspace} and mode = ${mode}
  `;
}

/**
 * One-time welcome grant for the free plan.
 *
 * The old monthly grant let a free workspace claim credits every month forever. The grant reference
 * is now per workspace, and `credit()` deduplicates on it, so repeated calls can never double-grant.
 */
export async function freeCredits(workspace: string) {
  const p = await entitlement(workspace);
  if (p.paused || p.id !== "free" || p.monthly_free_credits === 0) return;
  await database().begin((tx) => credit(tx, workspace, "live", p.monthly_free_credits, `welcome:${workspace}`));
}

export async function enforceGenerationPolicy(tx: TransactionSql, workspace: string) {
  const p = await entitlement(workspace, "live", tx);
  if (p.paused) throw new Problem(403, "workspace_paused");
  const [usage] = await tx<{ daily: number; active: number }[]>`
    select count(*) filter (where created_at >= date_trunc('day', now(), 'UTC'))::integer as daily,
      count(*) filter (where state in ('reserved', 'submitting', 'queued', 'running', 'review'))::integer as active
    from private.generation_jobs where workspace_id = ${workspace} and mode = 'live'
  `;
  if (usage.daily >= p.daily_jobs || usage.active >= p.active_jobs) throw new Problem(429, "job_limit");
}
