import type { ModelId } from "./generation";

/**
 * Published pricing for the current release.
 *
 * The database is the billing source of truth: `private.billing_offers` must contain an offer that
 * matches a plan below before checkout can be enabled. This module is the catalogue the product,
 * the marketing page, the margin scenarios and the admin review read from, so a price is written once.
 *
 * Rules:
 * - USD is the base price. EGP is an independent regional target for purchasing power, never an FX
 *   conversion of the USD amount.
 * - One credit is USD 0.01 of listed value. Every model's credit price is its verified provider
 *   cost multiplied by the target markup, rounded up, so any usage mix keeps roughly the same margin.
 * - No plan offers unlimited generation.
 */

export const planIds = ["free", "lite", "starter", "creator", "studio"] as const;
export type PlanId = (typeof planIds)[number];

export const creditUsd = 0.01;
export const targetMarkup = 2.4;

/** Planning values used for margin scenarios, not customer-facing claims. */
export const paymentFeeRate = 0.0275;
export const paymentFeeFixedUsd = 0.06;
export const infraPerAccountUsd = 0.6;
export const planningEgpPerUsd = 50;
/** Worst observed provider cost per credit across connected and planned models (Veo 5s / 240). */
export const worstCostPerCredit = 0.0042;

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
  audience: readonly [string, string];
};

export const plans: readonly Plan[] = [
  {
    id: "free", name: ["Free", "مجاني"], usd: 0, egp: 0, credits: 0, welcomeCredits: 100,
    dailyJobs: 10, parallel: 1, maxImage: "1024", videoAudio: false, watermark: true,
    commercial: false, priority: false,
    audience: ["Edit locally. Grants require separate approval.", "حرّر محليًا. المنح تتطلب موافقة منفصلة."],
  },
  {
    id: "lite", name: ["Lite", "لايت"], usd: 9, egp: 399, credits: 900, welcomeCredits: 0,
    dailyJobs: 15, parallel: 1, maxImage: "2048", videoAudio: false, watermark: false,
    commercial: true, priority: false,
    audience: ["A low entry price for students and side projects.", "سعر بداية منخفض للطلبة والمشاريع الجانبية."],
  },
  {
    id: "starter", name: ["Starter", "البداية"], usd: 19, egp: 849, credits: 1900, welcomeCredits: 0,
    dailyJobs: 30, parallel: 1, maxImage: "2048", videoAudio: false, watermark: false,
    commercial: true, priority: false,
    audience: ["Freelancers and first-time creators.", "المستقلون وصناع المحتوى الجدد."],
  },
  {
    id: "creator", name: ["Creator", "المحترف"], usd: 39, egp: 1699, credits: 3900, welcomeCredits: 0,
    dailyJobs: 60, parallel: 2, maxImage: "4096", videoAudio: true, watermark: false,
    commercial: true, priority: false,
    audience: ["Designers shipping client work every week.", "المصممون الذين ينشرون أعمال عملاء أسبوعيًا."],
  },
  {
    id: "studio", name: ["Studio", "الاستوديو"], usd: 99, egp: 4299, credits: 9900, welcomeCredits: 0,
    dailyJobs: 120, parallel: 3, maxImage: "4096", videoAudio: true, watermark: false,
    commercial: true, priority: true,
    audience: ["Small teams and agencies running campaigns.", "الفرق الصغيرة والوكالات التي تدير حملات."],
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

export function plan(id: PlanId) {
  const found = plans.find((item) => item.id === id);
  if (!found) throw new Error("unknown_plan");
  return found;
}

export function creditPriceUsd(credits: number) {
  return credits * creditUsd;
}

export function outputsPerPlan(id: PlanId, credits: number) {
  const price = plan(id).credits;
  return credits > 0 ? Math.floor(price / credits) : 0;
}

/** Net revenue after payment fees for one paid subscription or pack. */
export function netRevenue(usd: number) {
  return Math.max(0, usd - (usd * paymentFeeRate + paymentFeeFixedUsd));
}

/** Contribution after payment fees and the planning infrastructure allowance per account. */
export function netContribution(usd: number) {
  return netRevenue(usd) - infraPerAccountUsd;
}

/** Worst-case provider cost if every credit is spent on the most expensive connected model. */
export function worstCaseCost(id: PlanId) {
  return plan(id).credits * worstCostPerCredit;
}

/** Margin for a plan in a given currency, after fees, infrastructure and worst-case usage. */
export function planMargin(id: PlanId, currency: "USD" | "EGP") {
  const item = plan(id);
  if (item.usd === 0) return { revenue: 0, net: 0, cost: 0, margin: 0 };
  const grossUsd = currency === "USD" ? item.usd : item.egp / planningEgpPerUsd;
  const net = netContribution(grossUsd);
  const cost = worstCaseCost(id);
  return { revenue: grossUsd, net, cost, margin: net > 0 ? (net - cost) / net : 0 };
}

/** Gross margin of one generation at its published credit price. */
export function modelMargin(id: ModelId) {
  const revenue = modelCredits[id] * creditUsd;
  const cost = modelProviderCost[id];
  return { revenue, cost, margin: (revenue - cost) / revenue };
}

/** Gross margin for a planned model quoted at a given credit price and provider cost. */
export function plannedMargin(credits: number, costUsd: number) {
  const revenue = credits * creditUsd;
  return { revenue, cost: costUsd, margin: (revenue - costUsd) / revenue };
}

export type Scenario = { plan: PlanId; currency: "USD" | "EGP"; gross: number; net: number; cost: number; margin: number };

export function scenarios(): Scenario[] {
  return plans.flatMap((item) => item.usd === 0 ? [] : (["USD", "EGP"] as const).map((currency) => {
    const result = planMargin(item.id, currency);
    return { plan: item.id, currency, gross: result.revenue, net: result.net, cost: result.cost, margin: result.margin };
  }));
}

export function monthlyEgpPerUsd() {
  return plans.filter((item) => item.usd > 0).map((item) => ({ plan: item.id, rate: item.egp / item.usd }));
}
