import { billingTermsVersion, type Offer, type Tier } from "../commerce";
import { Problem } from "./config";
import { database } from "./db";
import { credit, entitlement } from "./entitlements";
import { trimmed, uuid } from "./http";
import { limit } from "./limits";
import { canceled, cancellation, intention, lastPayment, subscriptionDetails, subscriptionForTransaction, transactionByReference,
  type Environment, type Payment, type ProviderSubscription } from "./paymob";

type Scope = { workspaceId: string; userId: string; email: string };
type Order = {
  id: string; workspace_id: string; kind: Offer["kind"]; entitlement: Tier | null; status: string;
  amount_minor: number; currency: Offer["currency"]; credits: number; period_days: number | null;
  payment_method_id: string; renewal_method_id: string | null; provider_plan_id: string | null; provider_order_id: string | null;
};
type Subscription = {
  id: string; order_id: string; provider_subscription_id: string; provider_initial_transaction_id: string;
  plan_id: Tier; state: string; paid_through: Date; cancel_requested_at: Date | null;
};

export async function offers(environment: Environment) {
  return database()<Offer[]>`
    select id, kind, plan_id as plan, name, amount_minor as amount, currency, credits, period_days as days
    from private.billing_offers where enabled and environment = ${environment}
      and (currency <> 'EGP' or amount_minor % 100 = 0) order by kind desc, amount_minor
  `;
}

export async function billingSummary(scope: Scope, environment: Environment) {
  const db = database();
  const [plan, subscriptions, transactions, account, orders] = await Promise.all([
    entitlement(scope.workspaceId, environment),
    db<Subscription[]>`select id,plan_id,state,paid_through,cancel_requested_at from private.billing_subscriptions
      where workspace_id = ${scope.workspaceId} and environment = ${environment} order by paid_through desc limit 5`,
    db`select amount_minor,currency,status,occurred_at from private.billing_transactions
      where workspace_id = ${scope.workspaceId} and environment = ${environment} order by occurred_at desc limit 20`,
    db<{ available: number; reserved: number }[]>`select available,reserved from private.generation_accounts where workspace_id = ${scope.workspaceId}
      and mode = ${environment === "live" ? "live" : "sandbox"}`,
    db`select id,kind,status,amount_minor,currency,created_at from private.billing_orders where workspace_id = ${scope.workspaceId}
      and environment = ${environment} order by created_at desc limit 10`,
  ]);
  return { plan, subscriptions, transactions, balance: account[0] ?? { available: 0, reserved: 0 }, orders };
}

export async function checkout(scope: Scope, environment: Environment, body: Record<string, unknown>) {
  const id = uuid(body.offerId);
  const firstName = trimmed(body.firstName, 60);
  const lastName = trimmed(body.lastName, 60);
  const phone = trimmed(body.phone, 20);
  const country = trimmed(body.country, 2).toUpperCase();
  if (!/^\+[1-9][0-9]{6,14}$/.test(phone) || !/^[A-Z]{2}$/.test(country) || body.consent !== billingTermsVersion) {
    throw new Problem(400, "invalid_request");
  }
  await limit("checkout", scope.workspaceId, 6, 900);

  const order = await database().begin(async (tx) => {
    await tx`select 1 from public.workspaces where id = ${scope.workspaceId} for update`;
    const [offer] = await tx<{ name: string; kind: Offer["kind"] }[]>`
      select name,kind from private.billing_offers where enabled and environment = ${environment} and id = ${id}`;
    if (!offer) throw new Problem(404, "offer_unavailable");
    if ((await entitlement(scope.workspaceId, environment, tx)).paused) throw new Problem(403, "workspace_paused");
    if (offer.kind === "subscription") {
      const [existing] = await tx`
        select 1 from private.billing_subscriptions where workspace_id = ${scope.workspaceId} and environment = ${environment}
          and (state = 'active' or (state = 'canceled' and paid_through > now()))
        union all select 1 from private.billing_orders where workspace_id = ${scope.workspaceId} and environment = ${environment}
          and kind = 'subscription' and status in ('creating','open','review') limit 1
      `;
      if (existing) throw new Problem(409, "subscription_exists");
    }
    const [row] = await tx<Order[]>`
      insert into private.billing_orders (workspace_id,offer_id,environment,kind,amount_minor,currency,entitlement,credits,
        period_days,payment_method_id,renewal_method_id,provider_plan_id,consent_version)
      select ${scope.workspaceId},id,environment,kind,amount_minor,currency,plan_id,credits,
        period_days,payment_method_id,renewal_method_id,provider_plan_id,${billingTermsVersion}
      from private.billing_offers where enabled and environment = ${environment} and id = ${id}
        and (currency <> 'EGP' or amount_minor % 100 = 0)
      returning *
    `;
    if (!row) throw new Problem(404, "offer_unavailable");
    return { ...row, name: offer.name };
  });

  try {
    const result = await intention({
      id: order.id, name: order.name, amount: order.amount_minor, currency: order.currency, method: order.payment_method_id,
      plan: order.provider_plan_id, firstName, lastName, country, phone, email: scope.email, locale: body.locale === "ar" ? "ar" : "en",
    });
    await database()`update private.billing_orders set status = 'open',provider_order_id = ${result.orderId}
      where id = ${order.id} and status = 'creating'`;
    return result.url;
  } catch (error) {
    await database()`update private.billing_orders set status = 'review' where id = ${order.id} and status = 'creating'`;
    throw error;
  }
}

export async function reconcilePayment(environment: Environment, payment: Payment, remote?: ProviderSubscription | null): Promise<void> {
  if (payment.environment !== environment || (!payment.paid && !payment.reversal)) return;
  const db = database();
  const [known] = await db<{ order_id: string; status: string; subscription_id: string | null }[]>`
    select order_id,status,subscription_id from private.billing_transactions
    where environment = ${environment} and provider_transaction_id = ${payment.id}
  `;
  if (known && !payment.reversal) return;
  const [direct] = await db<Order[]>`
    select * from private.billing_orders where environment = ${environment}
      and (provider_order_id = ${payment.orderId}
        or (id::text = ${payment.reference ?? ""} and provider_order_id is null)
        or id = ${known?.order_id ?? null}) limit 1
  `;
  if (payment.reversal && !known && !direct) return;
  if (!direct || direct.kind === "subscription") remote ??= await subscriptionForTransaction(payment.id);
  const [bound] = remote ? await db<Subscription[]>`select * from private.billing_subscriptions where environment = ${environment}
    and provider_subscription_id = ${remote.id}` : [];
  const orderId = direct?.id ?? bound?.order_id;
  if (!orderId) return;

  await db.begin(async (tx) => {
    const [order] = await tx<Order[]>`select * from private.billing_orders where id = ${orderId}
      and environment = ${environment} for update`;
    if (!order) return;
    const initial = Boolean(direct && (direct.provider_order_id === payment.orderId || direct.provider_order_id === null));
    const method = initial ? order.payment_method_id : order.renewal_method_id;
    if (order.amount_minor !== payment.amount || order.currency !== payment.currency || method !== payment.method && !known) {
      throw new Problem(409, "payment_mismatch");
    }

    if (payment.reversal) {
      await tx`insert into private.billing_transactions
        (environment,provider_transaction_id,workspace_id,order_id,subscription_id,amount_minor,currency,status,occurred_at)
        values (${environment},${payment.id},${order.workspace_id},${order.id},${known?.subscription_id ?? bound?.id ?? null},
          ${order.amount_minor},${order.currency},'reversed',${payment.occurredAt})
        on conflict (environment,provider_transaction_id) do update set status = 'reversed'`;
      await tx`update private.billing_orders set status = 'reversed' where id = ${order.id}`;
      await tx`update private.billing_subscriptions set state = 'reversed',updated_at = now() where order_id = ${order.id}`;
      await tx`insert into private.commercial_accounts(workspace_id,billing_hold,test_billing_hold)
        values (${order.workspace_id},${environment === "live"},${environment === "test"})
        on conflict (workspace_id) do update set
          billing_hold = private.commercial_accounts.billing_hold or excluded.billing_hold,
          test_billing_hold = private.commercial_accounts.test_billing_hold or excluded.test_billing_hold, updated_at = now()`;
      return;
    }

    const [alreadyPaid] = await tx`select 1 from private.billing_transactions where order_id = ${order.id} and status = 'paid' limit 1`;
    if (order.status === "reversed" || (order.kind === "credits" && alreadyPaid)) return;
    let subId = bound?.id ?? null;
    if (order.kind === "subscription") {
      if (!remote || remote.plan !== order.provider_plan_id || remote.amount !== order.amount_minor || remote.days !== order.period_days
        || (!bound && (!initial || remote.initial !== payment.id)) || (bound && bound.provider_initial_transaction_id !== remote.initial)) {
        throw new Problem(503, "payment_requires_reconciliation");
      }
      const until = new Date(payment.occurredAt.getTime() + remote.days * 86_400_000);
      const [sub] = await tx<{ id: string }[]>`
        insert into private.billing_subscriptions(workspace_id,order_id,environment,provider_subscription_id,
          provider_initial_transaction_id,plan_id,state,paid_through)
        values (${order.workspace_id},${order.id},${environment},${remote.id},${remote.initial},${order.entitlement},'active',${until})
        on conflict (order_id) do update set paid_through = greatest(private.billing_subscriptions.paid_through,excluded.paid_through),
          updated_at = now()
        where private.billing_subscriptions.provider_subscription_id = excluded.provider_subscription_id
        returning id
      `;
      if (!sub) throw new Problem(409, "payment_mismatch");
      subId = sub.id;
    }
    const [record] = await tx`
      insert into private.billing_transactions
        (environment,provider_transaction_id,workspace_id,order_id,subscription_id,amount_minor,currency,status,occurred_at)
      values (${environment},${payment.id},${order.workspace_id},${order.id},${subId},${payment.amount},${payment.currency},'paid',${payment.occurredAt})
      on conflict (environment,provider_transaction_id) do nothing returning provider_transaction_id
    `;
    if (!record) return;
    await credit(tx, order.workspace_id, environment === "live" ? "live" : "sandbox", order.credits, `paymob:${payment.id}`);
    await tx`update private.billing_orders set status = 'paid', provider_order_id = coalesce(provider_order_id,${payment.orderId}) where id = ${order.id}`;
  });
}

async function markCanceled(id: string) {
  await database()`update private.billing_subscriptions set state = 'canceled',canceled_at = now(),updated_at = now()
    where id = ${id} and state = 'active'`;
}

export async function cancelSubscription(scope: Scope, environment: Environment, value: unknown) {
  const id = uuid(value);
  await limit("cancel", scope.workspaceId, 5, 900);
  const [sub] = await database()<Subscription[]>`
    update private.billing_subscriptions set cancel_requested_at = coalesce(cancel_requested_at,now()),updated_at = now()
    where id = ${id} and workspace_id = ${scope.workspaceId} and environment = ${environment} and state = 'active'
    returning *
  `;
  if (!sub) throw new Problem(404, "subscription_unavailable");
  const current = await subscriptionDetails(sub.provider_subscription_id);
  if (!current || current.id !== sub.provider_subscription_id || current.initial !== sub.provider_initial_transaction_id)
    throw new Problem(503, "payment_requires_reconciliation");
  const result = canceled(current) ? current : await cancellation(sub.provider_subscription_id);
  if (!canceled(result) || result?.id !== sub.provider_subscription_id) throw new Problem(503, "payment_requires_reconciliation");
  await markCanceled(sub.id);
  return { canceled: true };
}

export async function reconcileBatch(environment: Environment) {
  const db = database();
  const [subscriptions, orders] = await Promise.all([
    db<Subscription[]>`
      with candidates as (
        select id from private.billing_subscriptions where environment = ${environment} and state in ('active','canceled')
          and (state = 'active' or paid_through > now() - interval '7 days')
          and coalesce(last_checked_at,'epoch') < now() - interval '15 minutes'
        order by coalesce(last_checked_at,'epoch'), updated_at limit 8 for update skip locked
      )
      update private.billing_subscriptions s set last_checked_at = now() from candidates c where s.id = c.id returning s.*
    `,
    db<{ id: string }[]>`
      with candidates as (
        select id from private.billing_orders where environment = ${environment}
          and status in ('open','review','creating') and created_at > now() - interval '7 days'
          and created_at < now() - interval '2 minutes' and coalesce(last_checked_at,'epoch') < now() - interval '30 minutes'
        order by coalesce(last_checked_at,'epoch'), created_at limit 8 for update skip locked
      )
      update private.billing_orders o set last_checked_at = now() from candidates c where o.id = c.id returning o.id
    `,
  ]);
  const failures: unknown[] = [];
  for (const sub of subscriptions) {
    try {
      const remote = await subscriptionDetails(sub.provider_subscription_id);
      if (!remote || remote.initial !== sub.provider_initial_transaction_id) continue;
      if (canceled(remote)) await markCanceled(sub.id);
      const payment = await lastPayment(sub.provider_subscription_id);
      if (payment) await reconcilePayment(environment, payment, remote);
    } catch (error) { failures.push(error); }
  }
  for (const order of orders) {
    try {
      const payment = await transactionByReference(order.id);
      if (payment) await reconcilePayment(environment, { ...payment, reference: order.id });
      if (!payment || (payment.terminal && !payment.paid && !payment.reversal)) await db`update private.billing_orders set status = 'expired'
        where id = ${order.id} and environment = ${environment} and expires_at < now()
          and status in ('open','review','creating')`;
    } catch (error) { failures.push(error); }
  }
  if (failures.length) throw new Error("billing_reconciliation_incomplete");
}
