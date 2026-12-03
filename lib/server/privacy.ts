import { database } from "./db";
import type { Scope } from "./jobs";
import { Problem } from "./config";

export async function privacyState(scope: Scope) {
  const [row] = await database()`
    select requested_at from private.account_privacy_requests
    where workspace_id = ${scope.workspaceId} and user_id = ${scope.userId} and state = 'requested'
  `;
  return row?.requested_at ?? null;
}

export async function updateDeletionRequest(scope: Scope, withdraw: boolean) {
  await database().begin(async (tx) => {
    await tx`select id from public.workspaces where id = ${scope.workspaceId} and owner_id = ${scope.userId} for update`;
    if (withdraw) {
      await tx`update private.account_privacy_requests set state = 'withdrawn'
        where workspace_id = ${scope.workspaceId} and user_id = ${scope.userId} and state = 'requested'`;
    } else {
      const [recurring] = await tx`select 1 from private.billing_subscriptions
        where workspace_id = ${scope.workspaceId} and environment = 'live' and state = 'active'`;
      const [checkout] = await tx`select 1 from private.billing_orders where workspace_id = ${scope.workspaceId}
        and environment = 'live' and status in ('creating','open','review')`;
      if (recurring || checkout) throw new Problem(409, "close_billing_first");
      await tx`insert into private.account_privacy_requests(workspace_id,user_id) values (${scope.workspaceId},${scope.userId})
        on conflict (workspace_id) do update set state = 'requested',requested_at = now()
        where private.account_privacy_requests.state = 'withdrawn'`;
    }
  });
}

export async function exportWorkspace(scope: Scope) {
  const db = database();
  return db.begin("isolation level repeatable read read only", async (tx) => {
    const id = scope.workspaceId;
    const [projects, drafts, favorites, uploads, jobs, credits, ledger, subscriptions, orders, transactions] = await Promise.all([
      tx`select id,name,created_at,archived_at from public.projects where workspace_id = ${id}`,
      tx`select project_id,data,updated_at from private.creative_drafts where workspace_id = ${id}`,
      tx`select asset_id from private.creative_favorites where workspace_id = ${id}`,
      tx`select id,display_name,mime_type,byte_size,created_at from public.assets
        where workspace_id = ${id} and upload_state = 'ready' and hidden_at is null`,
      tx`select j.id,j.mode,j.state,j.created_at,j.finished_at,q.project_id,q.model_id,q.prompt,q.ratio,q.credits
        from private.generation_jobs j join private.generation_quotes q on j.quote_id = q.id where j.workspace_id = ${id}`,
      tx`select mode,available,reserved from private.generation_accounts where workspace_id = ${id}`,
      tx`select mode,job_id,entry_type,delta_available,delta_reserved,created_at from private.generation_ledger where workspace_id = ${id}`,
      tx`select id,environment,plan_id,state,paid_through,updated_at from private.billing_subscriptions where workspace_id = ${id}`,
      tx`select id,environment,kind,status,amount_minor,currency,credits,created_at from private.billing_orders where workspace_id = ${id}`,
      tx`select order_id,environment,amount_minor,currency,status,occurred_at from private.billing_transactions where workspace_id = ${id}`,
    ]);
    return { projects, drafts, favorites, uploads, jobs, credits, ledger, subscriptions, orders, transactions };
  });
}
