"use client";

import Link from "next/link";
import { useState } from "react";
import { Check } from "lucide-react";
import { plans } from "../lib/pricing";
import { href, pick, type Locale } from "../lib/routes";

/**
 * Interactive USD / EGP pricing preview for the public landing page.
 */
export function LandingPricing({ locale }: { locale: Locale }) {
  const t = (en: string, ar: string) => pick(locale, en, ar);
  const [currency, setCurrency] = useState<"USD" | "EGP">("USD");

  return (
    <>
      <div className="landing-pricing-top">
        <div className="landing-heading">
          <span className="section-kicker">{t("Pricing", "الأسعار")}</span>
          <h2>{t("Pricing that survives your invoice", "أسعار تصمد أمام الفاتورة")}</h2>
          <p>{t("USD is the base price. EGP is set for local purchasing power. No unlimited plan.", "الدولار هو السعر الأساسي، والجنيه مُحدد للقوة الشرائية المحلية. مفيش باقة غير محدودة.")}</p>
        </div>
        <div className="currency-switch" role="group" aria-label={t("Currency", "العملة")}>
          {(["USD", "EGP"] as const).map((code) => (
            <button
              key={code}
              type="button"
              aria-pressed={currency === code}
              onClick={() => setCurrency(code)}
            >
              {code}
            </button>
          ))}
        </div>
      </div>

      <div className="landing-plans">
        {plans.map((plan) => {
          const isFeatured = plan.id === "creator";
          const priceLabel =
            plan.usd === 0
              ? currency === "USD"
                ? "$0"
                : t("0 EGP", "٠ جنيه")
              : currency === "USD"
                ? `$${plan.usd}`
                : `${plan.egp.toLocaleString("en-US")} ${t("EGP", "جنيه")}`;

          return (
            <article key={plan.id} className={isFeatured ? "featured" : undefined}>
              <div className="plan-head">
                <h3>{pick(locale, plan.name[0], plan.name[1])}</h3>
                {isFeatured && <span className="plan-badge">{t("Featured", "مميزة")}</span>}
              </div>
              <div className="landing-price">
                <strong>{priceLabel}</strong>
                <small>{t("per month", "شهريًا")}</small>
              </div>
              <p className="plan-credits">
                {plan.usd === 0
                  ? t("100 welcome credits, one time", "١٠٠ رصيد ترحيبي لمرة واحدة")
                  : t(`${plan.credits.toLocaleString("en-US")} credits / mo`, `${plan.credits.toLocaleString("en-US")} رصيد / شهريًا`)}
              </p>
              <ul className="plan-spec">
                <li><Check size={13} />{t(`Up to ${plan.maxImage}px`, `حتى ${plan.maxImage} بكسل`)}</li>
                <li><Check size={13} />{plan.commercial ? t("Commercial rights", "ترخيص تجاري") : t("Personal trial", "تجربة شخصية")}</li>
              </ul>
              <small className="plan-alt">
                {plan.egp === 0
                  ? t("No card required", "بدون بطاقة")
                  : currency === "USD"
                    ? `${plan.egp.toLocaleString("en-US")} ${t("EGP regional", "جنيه إقليمي")}`
                    : `$${plan.usd} USD`}
              </small>
            </article>
          );
        })}
      </div>

      <div className="landing-inline-actions">
        <Link className="button primary" href={href(locale, "pricing")}>
          {t("Compare plans and credits", "قارن الباقات والأرصدة")}
        </Link>
      </div>
    </>
  );
}
