export const tiers = ["free", "pro", "premium"] as const;
export type Tier = typeof tiers[number];
export type Offer = {
  id: string; kind: "subscription" | "credits"; plan: Tier | null; name: string;
  amount: number; currency: "EGP" | "USD"; credits: number; days: number | null;
};

export const billingTermsVersion = "2026-12-03-draft";
export const localRoutes = ["privacy", "terms", "refunds"] as const;

export function money(amount: number, currency: Offer["currency"], locale: string) {
  return new Intl.NumberFormat(locale, { style: "currency", currency }).format(amount / 100);
}
