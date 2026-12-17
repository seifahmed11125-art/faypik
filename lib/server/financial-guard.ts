import type { TransactionSql } from "postgres";
import { commercialGeneration, integerSetting, mode, Problem } from "./config";
import { database } from "./db";
import { emailAddress } from "./account-security";
import { approvedPrice } from "./prices";
import { entitlement } from "./entitlements";
import type { Scope } from "./jobs";

type Reader = TransactionSql | ReturnType<typeof database>;
export async function liveEligibility(db:Reader, scope:Scope) {
  if (mode()!=="live" || (!commercialGeneration() &&
    !process.env.FAYPIK_LIVE_USER_IDS?.split(",").some(id=>id.trim()===scope.userId)))
    throw new Problem(403,"generation_disabled");
  const [owner]=await db`
    select u.email from private.runtime_user_identities u join public.workspaces w on w.owner_id=u.id
    where w.kind='personal' and u.id=${scope.userId} and w.id=${scope.workspaceId}
      and u.email_confirmed_at is not null
      and exists (select 1 from private.launch_gates where singleton and inference_open)`;
  if (!owner || (await entitlement(scope.workspaceId,"live",db)).paused) throw new Problem(403,"generation_disabled");
  emailAddress(owner.email,true);
}

// Promotional funds stay locked, including grants from releases before the review gate.
// Count historical consumption against paid funds first. Ambiguous balances require review.
export async function checkFunding(db:Reader, workspace:string, available:number, requested:number) {
  const [ledger]=await db`
    select coalesce(sum(l.delta_available),0) as balance,
      coalesce(sum(l.delta_available) filter(where l.entry_type='grant' and not exists (
        select 1 from private.billing_transactions t
        join private.billing_orders o on o.id=t.order_id and o.workspace_id=t.workspace_id
        where t.workspace_id=l.workspace_id and t.environment='live' and t.status='paid'
          and o.environment='live' and o.status='paid' and o.credits=l.delta_available
          and l.grant_reference='paymob:' || t.provider_transaction_id
      )),0) as locked
    from private.generation_ledger l where l.workspace_id=${workspace} and l.mode='live'`;
  if (BigInt(ledger.balance)!==BigInt(available) || BigInt(available)-BigInt(ledger.locked)<BigInt(requested))
    throw new Problem(409,"insufficient_credits");
}

export async function lockBudget(tx:TransactionSql) {
  await tx`select pg_advisory_xact_lock(9928541)`;
}

// Unknown liabilities occupy every period until closed. Customer ledger releases
// and provider charges are independent. Never infer a refund from a job state.
export async function checkBudget(tx:TransactionSql, workspace:string, extra:number) {
  if (!Number.isSafeInteger(extra) || extra<0) throw new Problem(503,"pricing_unavailable");
  await lockBudget(tx);
  const [usage]=await tx`
    with exposure as (
      select j.workspace_id,
        case when j.cost_confirmer is not null and j.provider_request_id is not null
          and j.finished_at is not null and j.usage_verified_at>=j.finished_at
          and j.state in ('succeeded','failed','canceled') then j.usage_verified_at end as reconciled,
        j.verified_cost_microusd,
        greatest(q.max_cost_microusd,j.verified_cost_microusd,j.exposure_floor) as ceiling
      from private.generation_jobs j join private.generation_quotes q on q.id=j.quote_id
      where j.mode='live' and (j.state not in ('canceled','failed')
        or j.dispatch_authorized_at is not null or j.provider_request_id is not null
        or j.provider_billable_units is not null or j.verified_cost_microusd is not null
        or j.exposure_floor>0 or (j.state='canceled' and j.attempts<>0))
    ), costs as (
      select workspace_id,case when reconciled is null then ceiling else verified_cost_microusd end as cost,
        reconciled is null or reconciled>=date_trunc('day',now(),'UTC') as today
      from exposure where reconciled is null or reconciled>=date_trunc('month',now(),'UTC')
    ) select coalesce(sum(cost) filter(where today),0) as daily, coalesce(sum(cost),0) as monthly,
      coalesce(sum(cost) filter(where workspace_id=${workspace} and today),0) as user_daily,
      coalesce(sum(cost) filter(where workspace_id=${workspace}),0) as user_monthly from costs`;
  for (const period of ["daily","monthly","user_daily","user_monthly"]) {
    const cap=integerSetting("FAYPIK_LIVE_"+period.toUpperCase()+"_MAX_MICROUSD");
    if (BigInt(usage[period])+BigInt(extra)>BigInt(cap)) throw new Problem(429,"provider_budget_reached");
  }
}

// Recheck committed reservation and operational gates immediately before a paid submission.
export async function authorizeDispatch(id:string,lease:string,modelId:string,ratio:string) {
  await database().begin(async tx=>{
    const [job]=await tx`
      select j.workspace_id,q.author_id,q.model_id,q.price_version,q.max_cost_microusd,q.credits,a.available,a.reserved
      from private.generation_jobs j join private.generation_quotes q on q.id=j.quote_id
      join private.generation_accounts a on a.workspace_id=j.workspace_id and a.mode=j.mode
      where j.id=${id} and j.mode='live' and j.state='submitting' and j.lease_token=${lease}
        and j.dispatch_authorized_at is null and q.model_id=${modelId} and q.ratio=${ratio}
        and j.lease_until>clock_timestamp() and q.max_cost_microusd>0 and j.provider_request_id is null
        and exists (select 1 from private.generation_ledger l where l.job_id=j.id
          and l.entry_type='reserve' and l.delta_reserved=q.credits) for update of j,a`;
    if (!job || job.reserved<job.credits) throw new Problem(403,"generation_disabled");
    const price=await approvedPrice(job.model_id,"live",tx);
    if (price.version!==job.price_version || price.maximum!==job.max_cost_microusd || price.credits!==job.credits)
      throw new Problem(409,"quote_expired");
    await liveEligibility(tx,{userId:job.author_id,workspaceId:job.workspace_id});
    await checkFunding(tx,job.workspace_id,job.available,0);
    await checkBudget(tx,job.workspace_id,0);
    const [marked]=await tx`update private.generation_jobs set dispatch_authorized_at=clock_timestamp()
      where id=${id} and lease_until>clock_timestamp() and dispatch_authorized_at is null returning id`;
    if(!marked) throw new Problem(403,"generation_disabled");
  });
}
