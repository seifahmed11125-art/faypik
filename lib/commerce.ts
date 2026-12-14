import { planIds, type PlanId } from "./pricing";

export const tiers = planIds;
export type Tier = PlanId;
export type Offer = {
  id: string; kind: "subscription" | "credits"; plan: Tier | null; name: string;
  amount: number; currency: "EGP" | "USD"; credits: number; days: number | null;
};

export const billingTermsVersion = "2026-12-03-draft";
export const localRoutes = ["privacy", "terms", "refunds"] as const;

export function money(amount: number, currency: Offer["currency"], locale: string) {
  // Preserve exact historical transactions, including any fractional adjustments.
  const digits = currency === "EGP" && amount % 100 === 0 ? 0 : 2;
  return new Intl.NumberFormat(locale, { style: "currency", currency,
    minimumFractionDigits: digits, maximumFractionDigits: digits }).format(amount / 100);
}
