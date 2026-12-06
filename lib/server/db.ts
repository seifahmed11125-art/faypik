import { readFileSync } from "node:fs";
import { join } from "node:path";
import postgres from "postgres";
import { required } from "./config";

let connection: ReturnType<typeof postgres> | undefined;
export function database() {
  if (connection) return connection;

  const connectionUrl = required("FAYPIK_DATABASE_URL");
  const explicitTls = process.env.FAYPIK_DATABASE_TLS === "require";
  const stagingCa = explicitTls && process.env.FAYPIK_DEPLOYMENT_ENV === "staging"
    ? readFileSync(join(process.cwd(), ".github/certs/supabase-prod-ca-2021.crt"), "utf8")
    : undefined;
  connection = postgres(connectionUrl, {
    max: 5,
    prepare: false,
    connect_timeout: 5,
    idle_timeout: 20,
    ssl: explicitTls ? {
      rejectUnauthorized: true,
      ...(stagingCa && { ca: stagingCa, servername: new URL(connectionUrl).hostname }),
    } : undefined,
  });
  return connection;
}
