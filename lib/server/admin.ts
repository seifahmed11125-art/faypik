import { isModel, models, type ModelId } from "../generation";
import { lockBudget } from "./financial-guard";
import { approvedPrice, dispatchPaused } from "./prices";
import { cancelSubscription } from "./billing";
import { paymentEnvironment } from "./paymob";
import { identity } from "./auth";
import { Problem } from "./config";
import { database } from "./db";
import { trimmed, uuid } from "./http";

export async function admin() {
  const { client, user } = await identity();
  const [staff] = await database()`select 1 from private.staff where user_id = ${user.id} and role = 'admin'`;
  if (!staff) throw new Problem(404, "admin_unavailable");
  const { data, error } = await client.auth.mfa.getAuthenticatorAssuranceLevel();
  if (error || data?.currentLevel !== "aal2") throw new Problem(403, "admin_mfa_required");
  return user.id;
}

export async function overview() {
  const db = database();
  const [totals, workspaces, subscriptions, files, revenue, jobs, audit, orders, recentUsage, pricing, deletionRequests] = await Promise.all([
    db`select (select count(*)::integer from private.runtime_user_identities where email_confirmed_at is not null) as users,
      (select count(*)::integer from private.billing_subscriptions where environment = 'live' and state in ('active','canceled')
        and paid_through > now()) as subscribers,
      (select count(*)::integer from public.assets where upload_state = 'ready') as files`,
    db`select w.id, u.email, u.email_confirmed_at, w.created_at,
      coalesce(a.generation_paused,false) as paused, coalesce(a.billing_hold,false) as billing_hold
      from public.workspaces w join private.runtime_user_identities u on u.id = w.owner_id
      left join private.commercial_accounts a on a.workspace_id = w.id
      order by w.created_at desc limit 50`,
    db`select id,workspace_id,environment,plan_id,state,paid_through,cancel_requested_at
      from private.billing_subscriptions order by updated_at desc limit 30`,
    db`select id,workspace_id,display_name,mime_type,byte_size::text,hidden_at
      from public.assets where upload_state = 'ready' order by created_at desc limit 30`,
    db`select currency, status, sum(amount_minor)::text as amount_minor, count(*)::integer as count from private.billing_transactions
      where environment = 'live' and occurred_at >= now() - interval '30 days' group by currency,status order by currency,status`,
    db`select q.model_id, j.mode, j.state, count(*)::integer as count, sum(q.max_cost_microusd)::text as ceiling_microusd,
      coalesce(sum(q.credits) filter (where j.state = 'succeeded'), 0)::text as consumed_credits,
      sum(j.verified_cost_microusd)::text as verified_microusd, count(j.verified_cost_microusd)::integer as verified_count
      from private.generation_jobs j join private.generation_quotes q on q.id = j.quote_id
      where j.created_at >= now() - interval '30 days' group by q.model_id,j.mode,j.state order by j.mode,q.model_id,j.state`,
    db`select action,resource_id,created_at from private.audit_events order by created_at desc limit 20`,
    db`select id,environment,kind,status,amount_minor,currency,created_at from private.billing_orders
      where status in ('review','reversed') order by created_at desc limit 30`,
    db`select id,provider_request_id,provider_billable_units::text,verified_cost_microusd from private.generation_jobs
      where mode = 'live' and provider_request_id is not null order by created_at desc limit 20`,
    db`select id,model_id,credits,maximum_microusd,enabled,verified_at from private.generation_prices
      order by verified_at desc,id desc limit 30`,
    db`select d.workspace_id,d.requested_at,u.email from private.account_privacy_requests d
      join private.runtime_user_identities u on u.id = d.user_id where d.state = 'requested' order by d.requested_at limit 50`,
  ]);
  const availability = await Promise.all((Object.keys(models) as ModelId[]).map(async (id) => {
    try { await approvedPrice(id, "live"); return { id, ready: true }; }
    catch (error) { if (!(error instanceof Problem)) throw error; return { id, ready: false }; }
  }));
  return { totals: totals[0], workspaces, subscriptions, files, revenue, jobs, audit, orders, recentUsage,
    pricing, deletionRequests, availability, dispatchPaused: dispatchPaused() };
}

export async function moderate(actor: string, body: Record<string, unknown>) {
  if (body.action === "model-price") {
    const { modelId, credits, maximum, enabled, confirmed } = body;
    if (!isModel(modelId) || typeof enabled !== "boolean" || confirmed !== true
      || typeof credits !== "number" || !Number.isSafeInteger(credits) || credits < 1 || credits > 1_000_000
      || typeof maximum !== "number" || !Number.isSafeInteger(maximum) || maximum < 1 || maximum > 100_000_000) {
      throw new Problem(400, "invalid_request");
    }
    await database().begin(async (tx) => {
      await tx`select pg_advisory_xact_lock(hashtext(${"generation-price:" + modelId})::bigint)`;
      const [revision] = await tx<{ id: string }[]>`insert into private.generation_prices
        (model_id,credits,maximum_microusd,enabled,actor_id,verified_at)
        values (${modelId},${credits},${maximum},${enabled},${actor},clock_timestamp()) returning id`;
      await tx`insert into private.audit_events(actor_id,action,resource_id) values (${actor},'model-price',${revision.id})`;
    });
    return;
  }
  if (body.action === "cancel-subscription") {
    const environment = paymentEnvironment();
    if (!environment) throw new Problem(503, "checkout_disabled");
    const id = uuid(body.id);
    const db = database();
    const [subscription] = await db<{ workspace_id: string }[]>`select workspace_id from private.billing_subscriptions
      where id = ${id} and environment = ${environment}`;
    if (!subscription) throw new Problem(404, "subscription_unavailable");
    await db`insert into private.audit_events(actor_id,workspace_id,action,resource_id)
      values (${actor}, ${subscription.workspace_id}, 'staff-cancel-requested', ${id})`;
    return cancelSubscription({ userId: actor, workspaceId: subscription.workspace_id, email: "" }, environment, id);
  }
  await database().begin(async (tx) => {
    const id = uuid(body.id);
    let workspace: string | undefined;
    const action = String(body.action);
    if (action === "pause-generation" || action === "resume-generation" || action === "clear-billing-hold") {
      const [row] = await tx`select id from public.workspaces where id = ${id}`;
      if (!row) throw new Problem(404, "resource_not_found");
      workspace = id;
      if (action === "clear-billing-hold") {
        await tx`update private.commercial_accounts set billing_hold = false,updated_at = now() where workspace_id = ${id}`;
      } else {
        await tx`insert into private.commercial_accounts (workspace_id,generation_paused)
          values (${id},${action === "pause-generation"}) on conflict (workspace_id) do update
          set generation_paused = excluded.generation_paused, updated_at = now()`;
      }
    } else if (action === "hide-file" || action === "restore-file") {
      const [row] = await tx<{ workspace_id: string }[]>`
        update public.assets set hidden_at = case when ${action === "hide-file"} then now() else null end
        where id = ${id} and upload_state = 'ready' returning workspace_id`;
      workspace = row?.workspace_id;
    } else if (action === "verify-cost") {
      const ref = trimmed(body.providerRequestId, 80);
      const cost = body.actualMicrousd;
      if (typeof cost !== "number" || !Number.isSafeInteger(cost) || cost < 0 || cost > 1_000_000_000) {
        throw new Problem(400, "invalid_request");
      }
      // Two matching terminal-cost attestations against the same provider ID.
      // An adjustment (including a refund) starts a new independent review.
      await lockBudget(tx);
      const [row]=await tx`select workspace_id,cost_proposer,cost_proposal,cost_confirmer,verified_cost_microusd
        from private.generation_jobs where id=${id} and provider_request_id=${ref} and mode='live'
        and finished_at is not null and state in ('failed','canceled','succeeded') for update`;
      if(!row) throw new Problem(404,"resource_not_found");
      if(row.cost_confirmer && row.verified_cost_microusd===cost) return;
      if(row.cost_proposal===cost && row.cost_proposer!==actor){
        await tx`update private.generation_jobs set verified_cost_microusd=${cost},usage_verified_at=clock_timestamp(),
          cost_confirmer=${actor},cost_proposal=null,exposure_floor=0 where id=${id}`;
      } else {
        await tx`update private.generation_jobs set cost_proposal=${cost},cost_proposer=${actor},
          cost_confirmer=null,exposure_floor=greatest(exposure_floor,${cost}) where id=${id}`;
      }
      workspace=row.workspace_id;
    } else throw new Problem(400, "invalid_request");
    if (!workspace) throw new Problem(404, "resource_not_found");
    await tx`insert into private.audit_events(actor_id,workspace_id,action,resource_id) values (${actor},${workspace},${action},${id})`;
  });
}
