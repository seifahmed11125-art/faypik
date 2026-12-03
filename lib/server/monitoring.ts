import { randomUUID } from "node:crypto";

// Sentry's event ingestion receives an intentionally redacted event. No request payloads,
// SQL messages, stack variables, customer identifiers, or provider credentials are sent.
export function reportError(component: string, error: unknown) {
  const eventId = randomUUID().replaceAll("-", "");
  const type = error instanceof Error ? error.name : "UnknownError";
  console.error(JSON.stringify({ level: "error", component, type, eventId }));
  const raw = process.env.FAYPIK_SENTRY_DSN;
  if (!raw) return;
  try {
    const dsn = new URL(raw);
    const pieces = dsn.pathname.split("/").filter(Boolean);
    const project = pieces.pop();
    if (dsn.protocol !== "https:" || !dsn.username || !project || !/^\d+$/.test(project)) return;
    const url = new URL(`/${[...pieces, "api", project, "envelope", ""].join("/")}`, dsn.origin);
    url.searchParams.set("sentry_key", dsn.username);
    url.searchParams.set("sentry_version", "7");
    const envelope = [
      JSON.stringify({ event_id: eventId, sent_at: new Date().toISOString() }),
      JSON.stringify({ type: "event" }),
      JSON.stringify({ event_id: eventId, message: `${component}: ${type}`, level: "error", platform: "node",
        environment: process.env.FAYPIK_DEPLOYMENT_ENV ?? "production" }),
    ].join("\n");
    void fetch(url, { method: "POST", headers: { "Content-Type": "application/x-sentry-envelope" },
      body: envelope, signal: AbortSignal.timeout(2500), redirect: "error" }).catch(() => {});
  } catch { /* Diagnostics cannot change the application response. */ }
}


export async function operationalAlert(code: "provider_budget_reached" | "pricing_unavailable") {
  try {
    const { limit } = await import("./limits");
    await limit("operational-alert", code, 1, 3600);
    reportError(code, new Error(code));
  } catch { /* Monitoring cannot interrupt queue or billing traffic. */ }
}
