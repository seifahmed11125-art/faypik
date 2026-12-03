import { loadEnvFile } from "node:process";
import { setTimeout } from "node:timers/promises";
import { reconcileBatch } from "../lib/server/billing";
import { database } from "../lib/server/db";
import { reportError } from "../lib/server/monitoring";
import { paymentEnvironment } from "../lib/server/paymob";

async function run() {
  try { loadEnvFile(".env.local"); } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  }
  const environment = paymentEnvironment();
  if (!environment) throw new Error("Billing reconciler is disabled");
  const stop = new AbortController();
  process.on("SIGTERM", () => stop.abort());
  process.on("SIGINT", () => stop.abort());
  try {
    while (!stop.signal.aborted) {
      try {
        await reconcileBatch(environment);
        await database()`delete from private.request_limits where window_start < now() - interval '2 days'`;
        await database()`delete from private.recovery_sessions where expires_at < now()`;
      } catch (error) { reportError("paymob-reconciliation", error); }
      await setTimeout(60_000, undefined, { signal: stop.signal }).catch(() => {});
    }
  } finally { await database().end({ timeout: 5 }); }
}

void run().catch((error) => {
  reportError("billing-worker", error);
  process.exitCode = 1;
});
