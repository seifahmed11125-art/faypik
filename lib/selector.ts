import { availableModels } from "./models";
import { creditUsd, modelCredits, targetMarkup } from "./pricing";

/**
 * Smart Model Selector: picks the cheapest connected model that can do the requested job, and names
 * the better model that is not connected yet instead of pretending it is available.
 *
 * Pure data and pure functions so the recommendation can be unit-tested and reused by the studio,
 * the landing page and (later) the campaign generator.
 */

export const intents = ["concept", "product", "motion", "edit", "cutout", "upscale"] as const;
export type Intent = (typeof intents)[number];
export const qualities = ["draft", "balanced", "final"] as const;
export type Quality = (typeof qualities)[number];

export type Pick = {
  key: string;
  name: string;
  status: "available" | "planned";
  credits: number;
  note: readonly [string, string];
};

export type Recommendation = {
  best: Pick;
  upgrade?: Pick;
  explanation: readonly [string, string];
};

const connected: Record<Intent, string> = {
  concept: "flux-schnell",
  product: "flux-schnell",
  motion: "wan-22",
  edit: "flux-edit",
  cutout: "birefnet",
  upscale: "aura-sr",
};

/** Planned upgrades, only shown as "not connected" until rights and pricing are verified. */
const plannedUpgrade: Partial<Record<Intent, { name: string; costUsd: number }>> = {
  concept: { name: "Nano Banana Pro", costUsd: 0.15 },
  product: { name: "Nano Banana Pro", costUsd: 0.15 },
  motion: { name: "Veo 3.1", costUsd: 1 },
};

const explanations = {
  draft: ["Cheapest connected path for a first look.", "أرخص مسار متصل لنسخة أولية."],
  balanced: ["Best balance of cost and capability that is connected today.", "أفضل توازن بين التكلفة والجودة المتاح حاليًا."],
  final: ["Highest quality path available; the premium model below is not connected yet.", "أعلى جودة متاحة؛ الموديل الأفضل أدناه غير متصل بعد."],
} as const;

function plannedCredits(costUsd: number) {
  return Math.ceil((costUsd * targetMarkup) / creditUsd / 5) * 5;
}

export function recommend(intent: Intent, quality: Quality): Recommendation {
  const model = availableModels.find((entry) => entry.key === connected[intent]);
  if (!model) throw new Error("selector_registry_mismatch");
  const best: Pick = {
    key: model.key,
    name: model.name,
    status: "available",
    credits: modelCredits[model.key as keyof typeof modelCredits] ?? 0,
    note: ["Connected, priced and sandbox-tested.", "متصل ومسعّر ومُختبر في الساندبوكس."],
  };
  const upgradeEntry = quality === "final" ? plannedUpgrade[intent] : undefined;
  const upgrade: Pick | undefined = upgradeEntry
    ? {
        key: upgradeEntry.name,
        name: upgradeEntry.name,
        status: "planned",
        credits: plannedCredits(upgradeEntry.costUsd),
        note: ["Catalogue only · not connected", "دليل فقط · غير متصل"],
      }
    : undefined;
  return { best, upgrade, explanation: explanations[quality] };
}

/** Credit comparison for "do more with the same budget". */
export function budgetSplit(credits: number) {
  return {
    images: Math.floor(credits / modelCredits["flux-schnell"]),
    clips: Math.floor(credits / modelCredits["wan-22"]),
  };
}
