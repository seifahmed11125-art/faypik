import { parseBrandKit, type BrandKit } from "../brand-kit";
import { Problem } from "./config";
import { database } from "./db";
import type { Scope } from "./jobs";

/** Returns the saved kit, or null when the workspace has not created one yet. */
export async function readBrandKit(scope: Scope) {
  const [row] = await database()<{ data: BrandKit }[]>`
    select data from private.brand_kits where workspace_id = ${scope.workspaceId}
  `;
  const kit = row ? parseBrandKit(row.data) : null;
  return kit;
}

/** Validates and upserts the kit. A malformed payload is rejected instead of partially stored. */
export async function writeBrandKit(scope: Scope, value: unknown) {
  const kit = parseBrandKit(value);
  if (!kit) throw new Problem(400, "invalid_brand_kit");
  const db = database();
  await db`
    insert into private.brand_kits (workspace_id, data)
    values (${scope.workspaceId}, ${db.json(kit)})
    on conflict (workspace_id) do update set data = excluded.data, updated_at = now()
  `;
  return kit;
}
