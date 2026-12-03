import postgres from "postgres";
import { required } from "./config";

let connection: ReturnType<typeof postgres> | undefined;
export function database() {
  connection ??= postgres(required("FAYPIK_DATABASE_URL"), {
    max: 5,
    prepare: false,
    connect_timeout: 5,
    idle_timeout: 20,
    ssl: process.env.FAYPIK_DATABASE_TLS === "require" ? { rejectUnauthorized: true } : undefined,
  });
  return connection;
}
