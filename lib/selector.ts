import { models, type ModelId } from "./generation";
import { modelCredits } from "./pricing";

export const intents = ["concept","product","motion","edit","cutout","upscale","layout","resize"] as const;
export type Intent = typeof intents[number];
export const qualities = ["draft","balanced","final"] as const;
export type Quality = typeof qualities[number];

// Editorial use cases, independent of whether a workspace can run a model.
export const tracks = {
  FREE: ["Local editing", "تحرير محلي"],
  FAST: ["Quick drafts", "مسودات سريعة"],
  BALANCED: ["Specialized work", "مهام متخصصة"],
  PREMIUM: ["Planned options", "خيارات مخططة"],
} as const;
export const modelTrack: Record<ModelId, "FAST" | "BALANCED"> = {
  "flux-schnell":"FAST", "flux-edit":"BALANCED", "wan-22":"BALANCED", birefnet:"BALANCED", "aura-sr":"BALANCED",
};
const tasks = {
  concept:"flux-schnell", product:"flux-schnell", motion:"wan-22", edit:"flux-edit",
  cutout:"birefnet", upscale:"aura-sr",
} as const;
const planned: Partial<Record<Intent,string>> = {
  concept:"Nano Banana Pro", product:"Nano Banana Pro", motion:"Veo 3.1",
};

export function estimate(id: ModelId, budget: number, count: number) {
  const unit = modelCredits[id];
  if (!Number.isSafeInteger(unit) || unit <= 0 || !Number.isSafeInteger(count) || count < 1 ||
      !Number.isSafeInteger(budget) || budget < 0) return null;
  const total = count * unit;
  if (!Number.isSafeInteger(total)) return null;
  return { unit, total, remaining:budget-total, capacity:Math.floor(budget/unit) };
}

export function recommend(intent: Intent, quality: Quality, budget: number, count: number, reference: boolean) {
  if (intent === "layout" || intent === "resize") return null;
  const useReference = reference && (intent === "concept" || intent === "product");
  const id = useReference ? "flux-edit" : tasks[intent];
  const cost = estimate(id,budget,count);
  const preview = useReference && (quality === "draft" || (cost && cost.remaining < 0));
  return {
    id, name:models[id].label, cost, track:modelTrack[id],
    // Dropping a reference changes the task. Only offer this as an explicit alternative.
    alternative:preview && budget >= modelCredits["flux-schnell"] * count,
    upgrade:quality === "final" && !useReference ? planned[intent] : undefined,
  };
}

export function budgetSplit(credits:number) {
  return {
    images:Math.floor(credits/modelCredits["flux-schnell"]),
    clips:Math.floor(credits/modelCredits["wan-22"]),
  };
}
