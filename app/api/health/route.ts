import { accountReady } from "../../../lib/server/auth";
import { database } from "../../../lib/server/db";
import { json } from "../../../lib/server/http";
import { reportError } from "../../../lib/server/monitoring";

const connectionFailures = new Map([
  ["UNABLE_TO_VERIFY_LEAF_SIGNATURE", "health-tls-certificate"],
  ["UNABLE_TO_GET_ISSUER_CERT", "health-tls-certificate"],
  ["UNABLE_TO_GET_ISSUER_CERT_LOCALLY", "health-tls-certificate"],
  ["SELF_SIGNED_CERT_IN_CHAIN", "health-tls-certificate"],
  ["CERT_HAS_EXPIRED", "health-tls-certificate"],
  ["ERR_TLS_CERT_ALTNAME_INVALID", "health-tls-hostname"],
  ["28P01", "health-authentication"],
  ["28000", "health-authentication"],
  ["42501", "health-db-permission"],
  ["CONNECT_TIMEOUT", "health-db-timeout"],
  ["ECONNREFUSED", "health-db-connection"],
  ["ECONNRESET", "health-db-connection"],
  ["ENOTFOUND", "health-db-connection"],
  ["ENOENT", "health-ca-file"],
]);

export async function GET() {
  if (!accountReady()) return process.env.FAYPIK_DEPLOYMENT_ENV === "production"
    ? json({ status: "configuration_required" }, 503) : json({ status: "preview" });
  try {
    await database()`select 1 from private.commercial_plans where id = 'free'`;
    return json({ status: "ok" });
  } catch (error) {
    const code = error instanceof Error && "code" in error ? error.code : undefined;
    const component = typeof code === "string" ? connectionFailures.get(code) : undefined;
    reportError(component ?? "health", error);
    return json({ status: "unavailable" }, 503);
  }
}
