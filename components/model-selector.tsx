"use client";

import Link from "next/link";
import { useState } from "react";
import Image from "next/image";
import { advancedCapabilities, isModel, models, type ModelId } from "../lib/generation";
import { ArrowUpRight, Sparkles } from "lucide-react";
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
  const [budget, setBudget] = useState("1900");
  const result = recommend(intent, quality);
  const credits = Math.min(100000, Math.max(0, Number(budget) || 0));
  const split = budgetSplit(credits);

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
      <div className="match-input">
      <div className="smart-selector-head">
        <span className="tool-icon"><Sparkles size={20} /></span>
        <div>
          <h2 id="smart-selector-title">{t("Smart model selector", "اختيار الموديل الذكي")}</h2>
          <p>{t("Choose a task and compare your budget across models.", "اختر مهمة وقارن ما تتيحه ميزانيتك عبر النماذج.")}</p>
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
          <input type="number" min={0} max={100000} step={1} value={budget}
            onChange={e => setBudget(e.target.value)} onBlur={() => setBudget(String(Math.floor(credits)))} />
        </label>
      </div>
      <p className="smart-selector-note">{t("For comparison", "للمقارنة")} · {split.images} {t("Schnell images or", "صورة Schnell أو")} {split.clips} {t("Wan clips", "مقطع Wan")}</p>
      </div>
      <div className="match-result" aria-live="polite">
        <Image src="/art/hero-monolith.avif" alt="" fill loading="eager" sizes="(max-width:980px) 93vw, 46vw" />
        <small>{t(...qualityLabels[quality])} · {t("Illustrative artwork","صورة توضيحية")}</small>
        <h3>{result.best.name}</h3>
        <p>{result.best.credits} {t("credits per run","رصيد للتشغيل")} · {Math.floor(credits / result.best.credits).toLocaleString(locale)} {t("runs within budget","تشغيل ضمن الميزانية")}</p>
        {isModel(result.best.key) && <StudioLink key={result.best.key} id={result.best.key} locale={locale} recommended />}
      </div>
      {result.upgrade && <div className="planned-match">
        <small>{t("Planned alternative", "بديل مخطط")}</small>
        <h3>{result.upgrade.name}</h3>
        <p>≈ {result.upgrade.credits} {t("credits per run · provisional", "رصيد للتشغيل · تقديري")}</p>
        <button className="button secondary" type="button" disabled>{t("Unavailable until verified", "غير متاح حتى التحقق")}</button>
      </div>}
    </section>
  );
}

export function StudioLink({ id, locale, recommended = false }: { id: ModelId; locale: Locale; recommended?: boolean }) {
  const t = (en:string, ar:string) => pick(locale,en,ar);
  const model = models[id];
  const [ratio, setRatio] = useState<string>(model.ratios[0]);
  const [count, setCount] = useState("1");
  return <div className="engine-launch">
    <label>{t("Ratio","الأبعاد")}<select dir="ltr" value={ratio} onChange={e => setRatio(e.target.value)}>
      {model.ratios.map(r => <option key={r}>{r}</option>)}
    </select></label>
    {advancedCapabilities[id].seed && <label>{t("Outputs","المخرجات")}<select value={count} onChange={e => setCount(e.target.value)}>
      <option>1</option><option>3</option>
    </select></label>}
    <Link className={recommended ? "button primary" : "button secondary"}
      href={href(locale, model.kind === "Video" ? "video" : "image", { model:model.label, view:"draft", ratio, count })}>
      {recommended ? t("Use this model","استخدم النموذج") : t("Open in studio","افتح في الاستوديو")}<ArrowUpRight size={15} />
    </Link>
  </div>;
}
