import { randomInt } from "node:crypto";
import { advancedCapabilities, models, type ModelId, type Mode, type VariationBatch, type VariationSummary } from "../generation";
import { Problem } from "./config";
import { database } from "./db";
import { liveEligibility } from "./financial-guard";
import type { Scope } from "./jobs";
import { approvedPrice } from "./prices";

// No prompt, seed, reference or submission handle in the workspace history.
export function pendingVariations(scope:Scope,mode:Mode) {
  return database()<VariationSummary[]>`
    select q.variation_batch as id, q.model_id as "modelId", q.project_id as "projectId",
      count(j.id)::int as accepted, count(*)=3 as recoverable,
      array_agg(q.variation_slot::int) filter (where j.id is not null) as "acceptedSlots", max(q.expires_at)-interval '5 minutes' as "createdAt"
    from private.generation_quotes q left join private.generation_jobs j on j.quote_id=q.id
    where q.workspace_id=${scope.workspaceId} and q.mode=${mode} and q.author_id=${scope.userId}
      and q.variation_batch is not null
    group by q.variation_batch,q.model_id,q.project_id
    having count(j.id)<3 and (count(*)=3 or count(j.id)>0)
    order by (count(*)=3) desc, max(q.expires_at) desc limit 20`;
}

type Snapshot={
  model_id:ModelId; project_id:string; prompt:string; ratio:string; seed:number|null;
  negative_prompt:string|null; reference_asset_id:string|null;
  id:string; variation_slot:number|null; accepted:boolean; valid:boolean; price_version:string;
  max_cost_microusd:number; credits:number;
};

// Preparation never dispatches or reserves credits. The account lock is also
// used by submit() and quote cleanup. An accepted slot is never replaced.
export async function prepareVariations(scope:Scope,mode:Mode,id:string,consent:boolean):Promise<VariationBatch>{
  return database().begin(async tx=>{
    const [account]=await tx`select 1 from private.generation_accounts
      where workspace_id=${scope.workspaceId} and mode=${mode} for update`;
    if(!account) throw new Problem(404,"quote_not_found");
    if(mode==="live") await liveEligibility(tx,scope);
    const rows=await tx<Snapshot[]>`
      select q.*, j.id is not null as accepted, q.expires_at>clock_timestamp() as valid
      from private.generation_quotes q join public.projects p on p.id=q.project_id and p.workspace_id=q.workspace_id
      left join private.generation_jobs j on j.quote_id=q.id
      where q.workspace_id=${scope.workspaceId} and q.author_id=${scope.userId} and q.mode=${mode}
        and p.archived_at is null and (q.variation_batch=${id} or (q.id=${id} and q.variation_batch is null))`;
    const slots=rows.filter(q=>q.variation_slot!==null);
    const base=slots[0]??rows[0];
    if(!base || (slots.length!==0 && slots.length!==3)) throw new Problem(409,"batch_unavailable");
    if(!advancedCapabilities[base.model_id]?.seed) throw new Problem(400,"seed_unsupported");
    if(models[base.model_id].reference && (!base.reference_asset_id||!consent))
      throw new Problem(400,"reference_consent_required");
    const price=await approvedPrice(base.model_id,mode,tx);
    const current=(q:Snapshot)=>q.valid && q.price_version===price.version &&
      q.credits===price.credits && q.max_cost_microusd===price.maximum;
    if(!slots.length && (base.accepted||!current(base))) throw new Problem(409,"quote_expired");
    const stale=slots.filter(q=>!q.accepted&&!current(q));
    const create=slots.length?stale.length:3;
    if(create){
      const [open]=await tx`select count(*)::int as n from private.generation_quotes q
        where q.workspace_id=${scope.workspaceId} and q.mode=${mode} and q.expires_at>now()
          and not exists(select 1 from private.generation_jobs j where j.quote_id=q.id)`;
      if(open.n+create-stale.filter(q=>q.valid).length>20) throw new Problem(429,"quote_limit");
      const seed=base.seed??randomInt(0,2147483648);
      for(const slot of [1,2,3]){
        const old=slots.find(q=>q.variation_slot===slot);
        if(old && !stale.includes(old)) continue;
        if(old) await tx`delete from private.generation_quotes where id=${old.id}
          and not exists(select 1 from private.generation_jobs where quote_id=${old.id})`;
        await tx`insert into private.generation_quotes
          (variation_batch,variation_slot,workspace_id,mode,project_id,author_id,model_id,prompt,ratio,
           credits,max_cost_microusd,price_version,reference_asset_id,seed,negative_prompt,expires_at)
          values (${id},${slot},${scope.workspaceId},${mode},${base.project_id},${scope.userId},${base.model_id},
            ${base.prompt},${base.ratio},${price.credits},${price.maximum},${price.version},${base.reference_asset_id},
            ${old?.seed??((seed+slot)%2147483648)},${base.negative_prompt},now()+interval '5 minutes')`;
      }
    }
    const items=await tx<VariationBatch["items"]>`
      select q.id,q.credits,q.seed,q.expires_at as "expiresAt",j.id is not null as accepted
      from private.generation_quotes q left join private.generation_jobs j on j.quote_id=q.id
      where q.variation_batch=${id} and q.workspace_id=${scope.workspaceId}
        and q.mode=${mode} and q.author_id=${scope.userId} order by q.variation_slot`;
    return {id,modelId:base.model_id,projectId:base.project_id,ratio:base.ratio,prompt:base.prompt,negativePrompt:base.negative_prompt,items};
  });
}
