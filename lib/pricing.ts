import type { ModelId } from "./generation";

/**
 * Published pricing for the current release.
 *
 * The database is the billing source of truth: `private.billing_offers` must contain an offer that
 * matches a plan below before checkout can be enabled. This module is the catalogue the product,
 * the marketing page and the margin scenarios read from, so a price is only ever written once.
 *
 * Rules:
 * - USD is the base price. EGP is an independent regional target for purchasing power, never an FX
 *   conversion of the USD amount.
 * - One credit is USD 0.01 of listed value. Every model's credit price is its verified provider
 *   cost multiplied by the target markup, rounded up, so any usage mix keeps roughly the same margin.
 * - No plan offers unlimited generation.
 */

export const planIds = ["free", "starter", "creator", "studio"] as const;
export type PlanId = (typeof planIds)[number];

export const creditUsd = 0.01;
export const targetMarkup = 2.4;

export type Plan = {
  id: PlanId;
  name: readonly [string, string];
  usd: number;
  egp: number;
  credits: number;
  welcomeCredits: number;
  dailyJobs: number;
  parallel: number;
  maxImage: "1024" | "2048" | "4096";
  videoAudio: boolean;
  watermark: boolean;
  commercial: boolean;
  priority: boolean;
  audience: [string, string];
};

export const plans: readonly Plan[] = [
  {
    id: "free", name: ["Free", "مجاني"], usd: 0, egp: 0, credits: 0, welcomeCredits: 100,
    dailyJobs: 10, parallel: 1, maxImage: "1024", videoAudio: false, watermark: true,
    commercial: false, priority: false,
    audience: ["Try the studio with a one-time welcome grant.", "جرّب الاستوديو برصيد ترحيبي لمرة واحدة."],
  },
  {
    id: "starter", name: ["Starter", "البداية"], usd: 19, egp: 799, credits: 1900, welcomeCredits: 0,
    dailyJobs: 25, parallel: 1, maxImage: "2048", videoAudio: false, watermark: false,
    commercial: true, priority: false,
    audience: ["Freelancers and first-time creators.", "المستقلون وصناع المحتوى الجدد."],
  },
  {
    id: "creator", name: ["Creator", "المحترف"], usd: 39, egp: 1599, credits: 3900, welcomeCredits: 0,
    dailyJobs: 60, parallel: 2, maxImage: "4096", videoAudio: true, watermark: false,
    commercial: true, priority: false,
    audience: ["Designers shipping client work every week.", "المصممون الذين ينشرون أعمال عملاء أسبوعيًا."],
  },
  {
    id: "studio", name: ["Studio", "الاستوديو"], usd: 149, egp: 5999, credits: 14900, welcomeCredits: 0,
    dailyJobs: 150, parallel: 3, maxImage: "4096", videoAudio: true, watermark: false,
    commercial: true, priority: true,
    audience: ["Teams and agencies with campaign volume.", "الفرق والوكالات ذات حجم الحملات الكبير."],
  },
] as const;

export const creditPacks = [
  { credits: 1000, usd: 12, egp: 499, name: ["1,000 credits", "١٠٠٠ رصيد"] },
  { credits: 5000, usd: 55, egp: 2199, name: ["5,000 credits", "٥٠٠٠ رصيد"] },
  { credits: 15000, usd: 150, egp: 5999, name: ["15,000 credits", "١٥٠٠٠ رصيد"] },
] as const;

/** Credit price per generation, derived from the verified provider cost. */
export const modelCredits: Record<ModelId, number> = {
  "flux-schnell": 5,
  "wan-22": 50,
  "birefnet": 10,
  "aura-sr": 20,
  "flux-edit": 25,
};

/** Provider cost in USD for one run at the default parameters. Used for margin scenarios only. */
export const modelProviderCost: Record<ModelId, number> = {
  "flux-schnell": 0.003,
  "wan-22": 0.2,
  "birefnet": 0.01,
  "aura-sr": 0.02,
  "flux-edit": 0.03,
};

/** Planned models that are documented but not connected yet, with their verified list cost. */
export const plannedModelCostUsd = {
  image2k: 0.15,
  image4k: 0.3,
  video5s: 1,
  video5sAudio: 2,
  video5sFast: 0.56,
};

export const paymentFeeRate = 0.0275;
export const paymentFeeFixedUsd = 0.06;

export function plan(id: PlanId) {
  const found = plans.find((item) => item.id === id);
  if (!found) throw new Error("unknown_plan");
  return found;
}

export function outputsPerPlan(id: PlanId, credits: number) {
  return Math.floor(plan(id).credits / credits);
}

export function creditPriceUsd(credits: number) {
  return credits * creditUsd;
}

/** Net revenue after payment fees for one paid subscription or pack. */
export function netRevenue(usd: number) {
  return Math.max(0, usd - (usd * paymentFeeRate + paymentFeeFixedUsd));
}

/** Worst-case provider cost if every credit is spent on the most expensive per-credit model. */
export function worstCaseCost(id: PlanId, costPerCredit = modelProviderCost["wan-22"] / modelCredits["wan-22"]) {
  return plan(id).credits * costPerCredit;
}

export type Scenario = {
  plan: PlanId;
  usd: number;
  net: number;
  cost: number;
  margin: number;
};

export function scenarios(): Scenario[] {
  return plans.filter((item) => item.usd > 0).map((item) => {
    const net = netRevenue(item.usd);
    const cost = worstCaseCost(item.id);
    return { plan: item.id, usd: item.usd, net, cost, margin: (net - cost) / net };
  });
}

export function monthlyEgpPerUsd() {
  return plans.filter((item) => item.usd > 0).map((item) => ({ plan: item.id, rate: item.egp / item.usd }));
}
