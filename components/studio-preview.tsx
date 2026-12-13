"use client";

import Image from "next/image";
import Link from "next/link";
import { Camera, ImagePlus, Layers, Sparkles, Upload } from "lucide-react";
import { availableModels } from "../lib/models";
import { modelCredits } from "../lib/pricing";
import { href, pick, type Locale } from "../lib/routes";

/**
 * Always-visible studio shell.
 *
 * The real generation controls disappear when the provider is disabled; this keeps the workspace
 * visible and explainable instead of an empty page, and it never pretends to have run anything.
 */
export function StudioPreview({ locale, kind }: { locale: Locale; kind?: "Image" | "Video" }) {
  const t = (en: string, ar: string) => pick(locale, en, ar);
  const video = kind === "Video";
  const models = availableModels.filter((model) => !kind || model.kind === kind);

  return (
    <section className="studio-shell" aria-label={t("Studio preview", "معاينة الاستوديو")}>
      <div className="studio-canvas">
        <Image src={video ? "/art/concept-5.webp" : "/art/concept-1.webp"} alt="" fill sizes="(max-width: 900px) 92vw, 52vw" />
        <div className="studio-canvas-glow" />
        <span className="studio-badge">{t("Preview workspace", "مساحة معاينة")}</span>
        <div className="studio-canvas-copy">
          <h2>{video ? t("Your shot starts here", "مشهدك يبدأ هنا") : t("Your canvas is ready", "الكانفس جاهزة")}</h2>
          <p>{t("Connect the studio to generate. Every control below is the real layout — nothing is simulated.", "اربط الاستوديو للتوليد. كل عناصر التحكم أدناه هي الواجهة الفعلية — لا محاكاة لنتائج.")}</p>
        </div>
      </div>

      <div className="studio-panel">
        <label className="studio-field">{t("Prompt", "الوصف")}
          <textarea rows={4} disabled placeholder={t("Describe subject, lighting, lens and composition…", "صِف الموضوع والإضاءة والعدسة والتكوين…")} />
        </label>
        <div className="studio-ratios" aria-label={t("Aspect ratio", "نسبة الأبعاد")}>
          {["1:1", "4:5", "16:9", "9:16"].map((ratio) => <span key={ratio} data-active={ratio === (video ? "16:9" : "1:1")}>
            <i style={{ aspectRatio: ratio.replace(":", "/") }} />{ratio}
          </span>)}
        </div>
        <div className="studio-models" aria-label={t("Model", "النموذج")}>
          {models.map((model) => <span key={model.key} data-active={model.key === models[0]?.key}>
            <Layers size={14} />{model.name}<small>{modelCredits[model.key as keyof typeof modelCredits]} {t("cr", "رصيد")}</small>
          </span>)}
        </div>
        <div className="studio-toggles">
          <span><Upload size={14} />{t("Reference image", "صورة مرجعية")}</span>
          <span><Camera size={14} />{t("Camera & lens presets", "إعدادات الكاميرا والعدسة")}</span>
          <span><ImagePlus size={14} />{t("Negative prompt", "الوصف السلبي")}</span>
        </div>
        <div className="studio-actions">
          <span className="button primary" aria-disabled="true">{video ? t("Generate video", "ولّد فيديو") : t("Generate image", "ولّد صورة")}<Sparkles size={15} /></span>
          <Link className="text-link" href={href(locale, "models")}>{t("Compare models", "قارن النماذج")}</Link>
        </div>
        <p className="fine-print">{t("Generation is disabled in this environment. Nothing here charges credits.", "التوليد مقفول في البيئة الحالية. لا شيء هنا يخصم أرصدة.")}</p>
      </div>

      <div className="studio-history">
        <div className="section-heading"><h2>{t("Recent results", "أحدث النتائج")}</h2><small>{t("Empty until the studio is connected", "فارغ حتى يتم ربط الاستوديو")}</small></div>
        <div className="studio-history-empty">
          <span><Sparkles size={18} /></span>
          <p>{t("Your first result will appear here with its project, model and credit cost.", "أول نتيجة ستظهر هنا مع المشروع والموديل وتكلفة الرصيد.")}</p>
        </div>
      </div>
    </section>
  );
}
