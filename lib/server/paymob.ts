import { createHmac, timingSafeEqual } from "node:crypto";
import { Problem, required } from "./config";

const gateway = "https://accept.paymob.com";
export type Environment = "test" | "live";

export function paymentEnvironment(): Environment | null {
  const environment = process.env.PAYMOB_ENVIRONMENT;
  const secret = process.env.PAYMOB_SECRET_KEY;
  if (process.env.FAYPIK_BILLING_ENABLED !== "true" || !secret || !process.env.PAYMOB_HMAC_SECRET
    || !process.env.PAYMOB_PUBLIC_KEY || !process.env.PAYMOB_API_KEY) return null;
  if (environment === "test" && secret.startsWith("sk_test_")) return "test";
  if (environment === "live" && process.env.FAYPIK_BILLING_LIVE_APPROVED === "true"
    && process.env.FAYPIK_COMMERCIAL_APPROVED === "true" && !secret.startsWith("sk_test_")) return "live";
  return null;
}

export function object(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

export function paymobId(value: unknown) {
  const candidate = typeof value === "number" && Number.isSafeInteger(value) ? String(value) : value;
  return typeof candidate === "string" && /^[1-9][0-9]{0,17}$/.test(candidate) ? candidate : null;
}

const signedFields = [
  "amount_cents", "created_at", "currency", "error_occured", "has_parent_transaction", "id", "integration_id",
  "is_3d_secure", "is_auth", "is_capture", "is_refunded", "is_standalone_payment", "is_voided", "order.id",
  "owner", "pending", "source_data.pan", "source_data.sub_type", "source_data.type", "success",
] as const;

export function verifyTransaction(input: unknown, hash: string | null, key: string) {
  if (!hash || !/^[0-9a-f]{128}$/i.test(hash)) throw new Problem(401, "invalid_signature");
  const callback = object(input);
  const value = object(callback.obj);
  const data = signedFields.map((field) => {
    const item = field.split(".").reduce<unknown>((current, part) => object(current)[part], value);
    if (item === null || ["string", "number", "boolean"].includes(typeof item)) return String(item);
    throw new Problem(400, "invalid_callback");
  }).join("");
  const mac = createHmac("sha512", key).update(data).digest();
  if (!timingSafeEqual(mac, Buffer.from(hash, "hex")) || callback.type !== "TRANSACTION") {
    throw new Problem(401, "invalid_signature");
  }
  const id = paymobId(value.id);
  if (!id) throw new Problem(400, "invalid_callback");
  return id;
}

async function call(path: string, auth: string | null, payload?: unknown) {
  const response = await fetch(gateway + path, {
    method: payload === undefined ? "GET" : "POST",
    headers: { Accept: "application/json", ...(auth ? { Authorization: auth } : {}),
      ...(payload === undefined ? {} : { "Content-Type": "application/json" }) },
    body: payload === undefined ? undefined : JSON.stringify(payload),
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(7000),
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Problem(502, "payment_provider_unavailable");
  return object(await response.json());
}

let cachedAuth: { token: string; expires: number } | undefined;
async function authToken() {
  if (cachedAuth && cachedAuth.expires > Date.now()) return cachedAuth.token;
  const result = await call("/api/auth/tokens", null, { api_key: required("PAYMOB_API_KEY") });
  if (typeof result?.token !== "string") throw new Problem(502, "payment_provider_unavailable");
  cachedAuth = { token: result.token, expires: Date.now() + 35 * 60_000 };
  return cachedAuth.token;
}

export async function intention(input: {
  id: string; name: string; amount: number; currency: string; method: string; plan: string | null;
  firstName: string; lastName: string; phone: string; email: string; country: string; locale: string;
}) {
  const origin = new URL(required("FAYPIK_APP_ORIGIN"));
  if (origin.protocol !== "https:") throw new Problem(503, "checkout_requires_https");
  const result = await call("/v1/intention/", `Token ${required("PAYMOB_SECRET_KEY")}`, {
    amount: input.amount, currency: input.currency, payment_methods: [Number(input.method)],
    items: [{ name: input.name, amount: input.amount, quantity: 1 }],
    ...(input.plan ? { subscription_plan_id: Number(input.plan) } : {}),
    billing_data: {
      first_name: input.firstName, last_name: input.lastName, email: input.email, phone_number: input.phone,
      country: input.country, apartment: "NA", floor: "NA", street: "NA", building: "NA",
      shipping_method: "NA", city: "NA", state: "NA",
    },
    special_reference: input.id,
    expiration: 1800,
    notification_url: new URL("/api/billing/paymob", origin).toString(),
    redirection_url: new URL(`/${input.locale}/billing`, origin).toString(),
  });
  const orderId = paymobId(result?.intention_order_id);
  if (!orderId || result?.special_reference !== input.id || typeof result.client_secret !== "string") {
    throw new Problem(502, "payment_provider_unavailable");
  }
  const url = new URL("/unifiedcheckout/", gateway);
  url.searchParams.set("publicKey", required("PAYMOB_PUBLIC_KEY"));
  url.searchParams.set("clientSecret", result.client_secret);
  return { orderId, url: url.toString() };
}

export type Payment = {
  id: string; orderId: string; reference: string | null; amount: number; method: string;
  currency: string; occurredAt: Date; environment: Environment; paid: boolean; reversal: boolean; terminal: boolean;
};
export type ProviderSubscription = { id: string; initial: string; plan: string; amount: number; days: number; state: string };

export function payment(value: unknown): Payment | null {
  const data = object(value);
  const order = object(data.order);
  const id = paymobId(data.id);
  const orderId = paymobId(order.id ?? data.order);
  const method = paymobId(data.integration_id);
  const timestamp = typeof data.paid_at === "string" ? data.paid_at : data.created_at;
  const date = typeof timestamp === "string" && /^\d{4}-\d{2}-\d{2}T/.test(timestamp)
    ? new Date(/(?:z|[+-]\d{2}:\d{2})$/i.test(timestamp) ? timestamp : timestamp + "Z") : null;
  const amount = Number(data.amount_cents);
  if (!id || !orderId || !method || !date || !Number.isFinite(date.getTime()) || !Number.isSafeInteger(amount) || amount < 1
    || !["EGP", "USD"].includes(String(data.currency)) || typeof data.is_live !== "boolean") return null;
  const reversal = data.is_refunded === true || data.is_voided === true || Number(data.refunded_amount_cents ?? 0) > 0;
  const paid = data.success === true && data.pending === false && data.error_occured === false
    && data.is_standalone_payment === true && data.is_auth === false && data.is_capture === false
    && data.has_parent_transaction === false && data.is_refund !== true && data.is_void !== true && !reversal;
  return { id, orderId, method, amount, currency: String(data.currency), occurredAt: date, paid, reversal,
    reference: typeof order.merchant_order_id === "string" ? order.merchant_order_id : null,
    environment: data.is_live ? "live" : "test", terminal: data.pending === false };
}

export async function transaction(id: string) {
  return payment(await call(`/api/acceptance/transactions/${id}`, `Bearer ${await authToken()}`));
}

export async function transactionByReference(reference: string) {
  const response = await call("/api/ecommerce/orders/transaction_inquiry", null, {
    auth_token: await authToken(), merchant_order_id: reference,
  });
  if (!response) return null;
  const verified = payment(response);
  if (!verified) throw new Problem(503, "payment_requires_reconciliation");
  return verified;
}

function subscription(value: unknown): ProviderSubscription | null {
  const data = object(value);
  const id = paymobId(data.id);
  const initial = paymobId(object(data.initial_transaction).id ?? data.initial_transaction);
  const plan = paymobId(data.plan_id);
  const amount = Number(data.amount_cents);
  const days = Number(data.frequency);
  if (!id || !initial || !plan || !Number.isSafeInteger(days) || days < 7 || !Number.isSafeInteger(amount) || amount < 1) return null;
  return { id, initial, plan, amount, days, state: String(data.state).toLowerCase() };
}

export async function subscriptionForTransaction(id: string) {
  const data = await call(`/api/acceptance/subscriptions?transaction=${id}`, `Bearer ${await authToken()}`);
  const rows = data?.results;
  if (Array.isArray(rows) && rows.length === 1) return subscription(rows[0]);
  return subscription(data);
}

export async function subscriptionDetails(id: string) {
  return subscription(await call(`/api/acceptance/subscriptions/${id}`, `Bearer ${await authToken()}`));
}

export function canceled(subscription: ProviderSubscription | null) {
  return subscription && ["canceled", "cancelled"].includes(subscription.state);
}

export async function cancellation(id: string) {
  return subscription(await call(`/api/acceptance/subscriptions/${id}/cancel`, `Bearer ${await authToken()}`, {}));
}

export async function lastPayment(id: string) {
  return payment(await call(`/api/acceptance/subscriptions/${id}/last-transaction`, `Bearer ${await authToken()}`));
}
