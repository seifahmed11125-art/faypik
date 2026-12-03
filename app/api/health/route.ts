import { accountReady } from "../../../lib/server/auth";
import { database } from "../../../lib/server/db";
import { json } from "../../../lib/server/http";
import { reportError } from "../../../lib/server/monitoring";

export async function GET() {
  if (!accountReady()) return process.env.FAYPIK_DEPLOYMENT_ENV === "production"
    ? json({ status: "configuration_required" }, 503) : json({ status: "preview" });
  try {
    await database()`select 1 from private.commercial_plans where id = 'free'`;
    return json({ status: "ok" });
  } catch (error) {
    reportError("health", error);
    return json({ status: "unavailable" }, 503);
  }
}
