import { createHash } from "node:crypto";
import type { TransactionSql } from "postgres";
import { emailAddress } from "./account-security";
import { generateFlux, WorkersError } from "./cloudflare";
import { Problem, required } from "./config";
import { database } from "./db";
import { enforceGenerationPolicy } from "./entitlements";
import { storageUsage, uploadFile } from "./files";
import { trimmed, uuid } from "./http";
import type { Scope } from "./jobs";
import { limit } from "./limits";
import { isWorkersPreset, SCHNELL, type WorkersPreset } from "../workers-presets";
import { models } from "../generation";

export const operatorEnabled=()=>process.env.FAYPIK_WORKERS_AI_OPERATOR==="true" &&
  process.env.FAYPIK_GENERATION_MODE==="off" && process.env.FAYPIK_SIGNUPS_CLOSED==="true" &&
  process.env.FAYPIK_BILLING_ENABLED!=="true";

function credentials(scope:Scope) {
  if (!operatorEnabled() || process.env.FAYPIK_GENERATION_KILL_SWITCH!=="false" ||
      process.env.FAYPIK_PROVIDER_DISPATCH_PAUSED!=="false" || process.env.FAYPIK_LIVE_APPROVED!=="true" ||
      !process.env.FAYPIK_LIVE_USER_IDS?.split(",").map(s=>s.trim()).includes(scope.userId))
    throw new Problem(403,"generation_disabled");
  const account=required("CLOUDFLARE_ACCOUNT_ID").toLowerCase();
  const token=required("CLOUDFLARE_API_TOKEN");
  required("SUPABASE_SERVICE_ROLE_KEY");
  return {account,token,hash:createHash("sha256").update(account).digest("hex")};
}

async function checkOperator(tx:TransactionSql,scope:Scope,dispatch=false) {
  const [actor]=await tx`select u.email from public.workspaces w
    join private.staff s on s.user_id=w.owner_id and s.role='admin'
    join private.runtime_user_identities u on u.id=s.user_id and u.email_confirmed_at is not null
    where w.id=${scope.workspaceId} and w.owner_id=${scope.userId} and w.kind='personal'
    and exists(select 1 from private.launch_gates where singleton and inference_open and not signup_open)
    for update of w`;
  if (!actor) throw new Problem(403,"generation_disabled");
  emailAddress(actor.email,true);
  const {plan,daily}=await enforceGenerationPolicy(tx,scope.workspaceId);
  const [count]=await tx`select count(*)::int as n from private.workers_ai_runs
    where workspace_id=${scope.workspaceId} and started_at>=date_trunc('day',now(),'UTC')`;
  if (count.n+daily-(dispatch?1:0)>=plan.daily_jobs) throw new Problem(429,"job_limit");
  if (await storageUsage(tx,scope.workspaceId)+BigInt(models["flux-schnell"].outputBytes)>BigInt(plan.storage_bytes))
    throw new Problem(409,"storage_limit");
}

// Only a separate trusted reviewer can insert a fresh, single-use permit. No fallback
// to analytics, the CLI exception, a client-supplied balance or an observed average.
// This ledger operation cannot dispatch. Validate the same evidence under the
// same account lock again immediately before transport, excluding only our own run.
async function checkPermit(scope:Scope,preset:WorkersPreset,consume?:string,dispatch?:{hash:string;maximum:number}) {
  if(!isWorkersPreset(preset)) throw new Problem(400,"invalid_request");
  const {hash}=credentials(scope);
  if(dispatch && dispatch.hash!==hash) throw new Problem(409,"quota_unverified");
  const exclude=dispatch?consume!:null;
  return database().begin(async tx=>{
    await tx`select pg_advisory_xact_lock(hashtextextended(${hash},0))`;
    await checkOperator(tx,scope,!!dispatch);
    const [permit]=await tx<{id:string;maximum:number}[]>`
      with clock as (select clock_timestamp() as t),
      usage as (
        select coalesce(sum(greatest(reserved,ceil(neurons))) filter
          (where started_at>=date_trunc('day',t,'UTC')),0) as spent,
          bool_or(state in ('running','review')) as blocked, max(finished_at) as last_end
        from private.workers_ai_runs,clock where account_hash=${hash} and permit_id is distinct from ${exclude}::uuid
      )
      select p.id,p.max_neurons as maximum from private.workers_ai_permits p,clock,usage
      where p.account_hash=${hash} and p.workspace_id=${scope.workspaceId} and p.operator_id=${scope.userId}
        and p.preset=${preset} and p.free_verified and not p.revoked
        and p.observed_at between greatest(date_trunc('day',t,'UTC'),t-interval '5 minutes') and t
        and date_trunc('day',t,'UTC')+interval '24 hours'>t+interval '2 minutes'
        and p.observed_at>coalesce(last_end,'-infinity'::timestamptz)
        and not coalesce(blocked,false) and spent+p.max_neurons<=8000
        and 10000-p.remaining_floor+p.shared_reserve+p.max_neurons<=8000
        and not exists(select 1 from private.workers_ai_permits newer where newer.account_hash=p.account_hash
          and newer.observed_at>p.observed_at)
        and (case when ${exclude}::uuid is null then
          not exists(select 1 from private.workers_ai_runs used where used.permit_id=p.id)
        else exists(select 1 from private.workers_ai_runs r where r.permit_id=p.id and r.permit_id=${exclude}
          and r.workspace_id=p.workspace_id and r.account_hash=p.account_hash and r.state='running'
          and r.reserved=p.max_neurons and r.started_at>=date_trunc('day',t,'UTC')
          and r.started_at between t-interval '10 seconds' and t) end)
      order by p.observed_at desc limit 1`;
    if (!permit || (consume && permit.id!==consume)) throw new Problem(409,"quota_unverified");
    if(dispatch && permit.maximum!==dispatch.maximum) throw new Problem(409,"quota_unverified");
    if (consume && !dispatch) {
      const rows=await tx`insert into private.workers_ai_runs(permit_id,account_hash,workspace_id,reserved)
        values(${permit.id},${hash},${scope.workspaceId},${permit.maximum})
        on conflict do nothing returning permit_id`;
      if (!rows.length) throw new Problem(409,"quota_unverified");
    }
    return {...permit,preset};
  });
}

export function operatorQuote(scope:Scope,consume?:string,preset:WorkersPreset=SCHNELL) {
  return checkPermit(scope,preset,consume);
}

export function usageNeedsReview(neurons:number|null,maximum:number) {
  return neurons===null || !Number.isFinite(neurons) || neurons<=0 || neurons>maximum;
}

export async function operatorGenerate(scope:Scope,body:Record<string,unknown>) {
  // Legacy two-field requests are bound to Schnell only.
  const preset=Object.hasOwn(body,"preset")?body.preset:SCHNELL;
  if(!isWorkersPreset(preset) || Object.keys(body).some(k=>!["prompt","permit","preset"].includes(k)))
    throw new Problem(400,"invalid_request");
  // Deliberately no flag, permit or price that can enable Klein execution.
  if(preset!==SCHNELL) throw new Problem(403,"generation_disabled");
  const prompt=trimmed(body.prompt,1800);
  const id=uuid(body.permit);
  await limit("workers-ai",scope.userId,5,60);
  const {maximum}=await operatorQuote(scope,id,preset);
  let neurons:number|null=null;
  let asset:string|null=null;
  try {
    const auth=credentials(scope);
    await checkPermit(scope,preset,id,{hash:auth.hash,maximum});
    const out=await generateFlux(auth,prompt);
    neurons=out.neurons;
    if (out.bytes.length>models["flux-schnell"].outputBytes) throw new Problem(502,"output_unavailable");
    asset=(await uploadFile(scope.workspaceId,"FLUX.1 Schnell.jpg",out.bytes,"image/jpeg")).id;
    return {asset,neurons,elapsedMs:out.elapsedMs,review:usageNeedsReview(neurons,maximum)};
  } catch(error) {
    if (error instanceof WorkersError)
      throw new Problem(503,error.reason==="quota"?"quota_exhausted":error.reason==="rate_limit"?"rate_limited":"provider_failed");
    throw error;
  } finally {
    // Retain the full ceiling even on success. Crashes leave a blocking reservation.
    const state=asset && !usageNeedsReview(neurons,maximum)?"saved":"review";
    await database()`update private.workers_ai_runs set state=${state},finished_at=clock_timestamp(),
      neurons=${neurons},asset_id=${asset} where permit_id=${id} and state='running'`;
  }
}
