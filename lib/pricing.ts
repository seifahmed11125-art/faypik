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
 * - One credit is USD 0.01 of listed value. Preview rates are estimates.
 *   Only a validated server quote may reserve funds.
 * - No plan offers unlimited generation.
 */

export const planIds = ["free", "lite", "starter", "creator", "studio"] as const;
export type PlanId = (typeof planIds)[number];

export const creditUsd = 0.01;


/** Planning values used for margin scenarios, not customer-facing claims. */
export const paymentFeeRate = 0.0275;
export const paymentFeeFixedUsd = 0.06;
export const infraPerAccountUsd = 0.6;
export const planningEgpPerUsd = 50;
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
    id: "free", name: ["Free", "مجاني"], usd: 0, egp: 0, credits: 0, welcomeCredits: 40,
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

/** Display estimates for existing presets. Sandbox rates are separate. */
export const modelCredits: Record<ModelId, number> = {
  "flux-schnell": 5,
  "wan-22": 87,
  "birefnet": 10,
  "aura-sr": 20,
  "flux-edit": 25,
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
