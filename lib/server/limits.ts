import { createHash } from "node:crypto";
import { Problem } from "./config";
import { database } from "./db";

export async function limit(action: string, scope: string, maxHits: number, seconds: number) {
  const bucket = action + ":" + createHash("sha256").update(scope).digest("hex");
  const [{ hits }] = await database()<{ hits: number }[]>`
    insert into private.request_limits(bucket, window_start, hits)
    values (${bucket}, to_timestamp(floor(extract(epoch from now()) / ${seconds}::integer) * ${seconds}::integer), 1)
    on conflict(bucket, window_start) do update set hits = least(private.request_limits.hits + 1, 1000000)
    returning hits
  `;
  if (hits > maxHits) throw new Problem(429, "rate_limited");
  return hits;
}
