import { models, type Mode, type ModelId } from "../generation";

export class Problem extends Error {
  constructor(readonly status: number, readonly code: string) { super(code); }
}

export function commercialGeneration() {
  return process.env.FAYPIK_GENERATION_ACCESS === "members" && process.env.FAYPIK_COMMERCIAL_APPROVED === "true";
}

export function mode(): Mode | null {
  if (process.env.FAYPIK_GENERATION_MODE === "sandbox" && process.env.NODE_ENV !== "production") return "sandbox";
  if (process.env.FAYPIK_GENERATION_MODE === "live" && process.env.FAYPIK_LIVE_APPROVED === "true"
    && process.env.FAL_KEY && (commercialGeneration() || process.env.FAYPIK_LIVE_USER_IDS?.trim())) return "live";
  return null;
}

export function integerSetting(name: string) {
  const raw = process.env[name];
  const value = raw && /^\d{1,9}$/.test(raw) ? Number(raw) : 0;
  if (value <= 0) throw new Problem(503, "pricing_unavailable");
  return value;
}

export function approvedPrice(modelId: ModelId, currentMode: Mode) {
  if (currentMode === "sandbox") return { credits: models[modelId].sandboxCredits, maximum: 0, version: "sandbox-1" };
  const raw = process.env.FAYPIK_PRICE_VERIFIED_AT;
  const asOf = raw ? Date.parse(raw) : NaN;
  const age = Date.now() - asOf;
  if (!Number.isFinite(age) || age < 0 || age > 7 * 86_400_000) throw new Problem(503, "pricing_unavailable");
  const maximum = integerSetting(modelId === "flux-schnell" ? "FAYPIK_FLUX_MAX_MICROUSD" : "FAYPIK_WAN_MAX_MICROUSD");
  const credits = integerSetting(modelId === "flux-schnell" ? "FAYPIK_FLUX_CREDITS" : "FAYPIK_WAN_CREDITS");
  return { credits, maximum, version: `${new Date(asOf).toISOString()}/${modelId}/${maximum}/${credits}` };
}

export function required(name: string) {
  const value = process.env[name];
  if (!value) throw new Problem(503, "configuration_required");
  return value;
}
