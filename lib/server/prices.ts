import { contractVersion } from "./provider-route";
import { validateRevision } from "./rate-card";
import { models, type Mode, type ModelId } from "../generation";
import { integerSetting, Problem } from "./config";
import { database } from "./db";
import type { TransactionSql } from "postgres";

type Reader = TransactionSql | ReturnType<typeof database>;
type Revision = { id: string; credits: number; maximum: number; enabled: boolean; verifiedAt: Date };
const ageLimit = 7 * 86_400_000;

export function dispatchPaused() {
  return process.env.FAYPIK_PROVIDER_DISPATCH_PAUSED === "true";
}

export async function approvedPrice(id: ModelId, mode: Mode, reader?: Reader) {
  if (mode === "sandbox") return { credits: models[id].sandboxCredits, maximum: 0, version: "sandbox-1" };
  if (dispatchPaused()) throw new Problem(503, "provider_paused");
  const db = reader ?? database();
  const [current] = await db<Revision[]>`
    select id, credits, maximum_microusd as maximum, enabled, verified_at as "verifiedAt"
    from private.generation_prices where model_id = ${id} order by verified_at desc, id desc limit 1
  `;
  if (current) {
    if (!current.enabled) throw new Problem(503, "provider_paused");
    const age = Date.now() - current.verifiedAt.getTime();
    if (age < 0 || age > ageLimit) throw new Problem(503, "pricing_unavailable");
    validateRevision(id,current.maximum,current.credits);
    return { credits: current.credits, maximum: current.maximum, version: contractVersion(id,current.id) };
  }

  // Existing staging deployments can keep their explicit FLUX and Wan approvals.
  if (id !== "flux-schnell" && id !== "wan-22") throw new Problem(503, "pricing_unavailable");
  const asOf = Date.parse(process.env.FAYPIK_PRICE_VERIFIED_AT ?? "");
  const age = Date.now() - asOf;
  if (!Number.isFinite(age) || age < 0 || age > ageLimit) throw new Problem(503, "pricing_unavailable");
  const prefix = id === "flux-schnell" ? "FAYPIK_FLUX" : "FAYPIK_WAN";
  const maximum = integerSetting(prefix + "_MAX_MICROUSD");
  const credits = integerSetting(prefix + "_CREDITS");
  validateRevision(id,maximum,credits);
  return { credits, maximum, version: contractVersion(id,`${new Date(asOf).toISOString()}/${id}/${maximum}/${credits}`) };
}

export async function availableModels(mode: Mode) {
  const ids = Object.keys(models) as ModelId[];
  if (mode === "sandbox") return ids;
  const results = await Promise.all(ids.map(async (id) => {
    try { await approvedPrice(id, mode); return id; }
    catch (error) { if (!(error instanceof Problem)) throw error; }
  }));
  return results.filter((id) => id !== undefined);
}
