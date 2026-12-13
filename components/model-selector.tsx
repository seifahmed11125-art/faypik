"use client";

import Link from "next/link";
import { useState } from "react";
import { Sparkles } from "lucide-react";
import { budgetSplit, intents, qualities, recommend, type Intent, type Quality } from "../lib/selector";
import { href, pick, type Locale } from "../lib/routes";

/**
 * Public Smart Model Selector. It never promises a model that is not connected: the "upgrade" card
 * is labelled as catalogue-only and cannot be opened in the studio.
 */
export function SmartModelSelector({ locale }: { locale: Locale }) {
  const t = (en: string, ar: string) => pick(locale, en, ar);
  const [intent, setIntent] = useState<Intent>("concept");
  const [quality, setQuality] = useState<Quality>("balanced");
  const [budget, setBudget] = useState(1900);
  const result = recommend(intent, quality);
  const split = budgetSplit(budget);

  const intentLabels: Record<Intent, [string, string]> = {
    concept: ["Concept image", "صورة تصور"],
    product: ["Product shot", "صورة منتج"],
    motion: ["Short video", "فيديو قصير"],
    edit: ["Restyle a photo", "تحويل صورة"],
    cutout: ["Remove background", "إزالة خلفية"],
    upscale: ["Upscale an image", "رفع دقة"],
  };
  const qualityLabels: Record<Quality, [string, string]> = {
    draft: ["Draft", "مسودة"],
    balanced: ["Balanced", "متوازن"],
    final: ["Final quality", "جودة نهائية"],
  };

  return (
    <section className="smart-selector" aria-labelledby="smart-selector-title">
      <div className="smart-selector-head">
        <span className="tool-icon"><Sparkles size={20} /></span>
        <div>
          <h2 id="smart-selector-title">{t("Smart model selector", "اختيار الموديل الذكي")}</h2>
          <p>{t("Tell us the job and the quality you need. We pick the cheapest connected model, and name the better one that is not connected yet.", "قولنا المهمة والجودة المطلوبة. نختار أرخص موديل متصل، ونسمّي الأفضل غير المتصل.")}</p>
        </div>
      </div>
      <div className="smart-selector-controls">
        <label>{t("What are you making?", "بتعمل إيه؟")}
          <select value={intent} onChange={(event) => setIntent(event.target.value as Intent)}>
            {intents.map((value) => <option key={value} value={value}>{t(...intentLabels[value])}</option>)}
          </select>
        </label>
        <label>{t("Quality target", "هدف الجودة")}
          <select value={quality} onChange={(event) => setQuality(event.target.value as Quality)}>
            {qualities.map((value) => <option key={value} value={value}>{t(...qualityLabels[value])}</option>)}
          </select>
        </label>
        <label>{t("Credits to plan with", "عدد الأرصدة للتخطيط")}
          <input type="number" min={100} max={100000} step={100} value={budget}
            onChange={(event) => setBudget(Math.max(100, Math.min(100000, Number(event.target.value) || 0)))} />
        </label>
      </div>
      <div className="smart-selector-result" aria-live="polite">
        <article>
          <small>{t("Best connected model", "أفضل موديل متصل")}</small>
          <h3>{result.best.name}</h3>
          <p>{result.best.credits} {t("credits per run", "رصيد للتشغيل")} · {t(...result.best.note)}</p>
          <Link className="button secondary" href={intent === "motion" ? href(locale, "video", { model: result.best.name, view: "draft" }) : href(locale, "image", { model: result.best.name, view: "draft" })}>
            {t("Use this model", "استخدم الموديل ده")}
          </Link>
        </article>
        {result.upgrade && <article data-planned="true">
          <small>{t("Better model · not connected", "موديل أفضل · غير متصل")}</small>
          <h3>{result.upgrade.name}</h3>
          <p>≈ {result.upgrade.credits} {t("credits per run", "رصيد للتشغيل")} · {t(...result.upgrade.note)}</p>
          <button className="button secondary" type="button" disabled>{t("Unavailable until verified", "غير متاح حتى التحقق")}</button>
        </article>}
        <article className="smart-budget">
          <small>{t(`What ${budget.toLocaleString("en-US")} credits buy`, `الـ ${budget.toLocaleString("en-US")} رصيد بيجيبوا إيه`)}</small>
          <h3>{split.images.toLocaleString("en-US")} {t("images", "صورة")}</h3>
          <p>{t("or", "أو")} {split.clips} {t("× 5s clips on the connected models", "× مقطع ٥ ثوانٍ على الموديلات المتصلة")}</p>
        </article>
      </div>
      <p className="smart-selector-note">{t(...result.explanation)}</p>
    </section>
  );
}
