"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, Film, Image as ImageIcon, Layers3, Sparkles } from "lucide-react";
import { creditUsd, modelCredits } from "../lib/pricing";
import { href, pick, type Locale } from "../lib/routes";

type EngineOption = {
  id: "flux-schnell" | "flux-edit" | "wan-22";
  label: string;
  kind: "image" | "video";
  spec: readonly [string, string];
  note: readonly [string, string];
};

const engines: readonly EngineOption[] = [
  {
    id: "flux-schnell",
    label: "FLUX.1 Schnell",
    kind: "image",
    spec: ["Fast concept image · up to 2048px", "صور سريعة · حتى ٢٠٤٨ بكسل"],
    note: ["Seed supported", "يدعم Seed"],
  },
  {
    id: "flux-edit",
    label: "FLUX.1 Dev",
    kind: "image",
    spec: ["Reference image-to-image transform", "تحويل مرجعي صورة إلى صورة"],
    note: ["Private upload", "رفع خاص"],
  },
  {
    id: "wan-22",
    label: "Wan 2.2",
    kind: "video",
    spec: ["Text-to-video motion clip · 5s–10s", "مقطع فيديو من نص · ٥–١٠ ثوانٍ"],
    note: ["Negative prompt + seed", "يدعم الوصف السلبي + Seed"],
  },
];

const ratios = ["1:1", "4:5", "16:9"] as const;

const presets = [
  {
    id: "pavilion",
    src: "/art/concept-3.avif",
    name: ["Desert light", "ضوء الصحراء"],
    brief: [
      "Sandstone and glass, sculpted shadows in late afternoon sun",
      "حجر رملي وزجاج وظلال منحوتة في ضوء العصر",
    ],
  },
  {
    id: "monolith",
    src: "/art/concept-2.avif",
    name: ["Fragrance campaign", "حملة عطر"],
    brief: [
      "Sculpted fragrance bottle, burgundy backdrop and a silver rim light",
      "زجاجة عطر منحوتة وخلفية عنابية وإضاءة فضية على الحواف",
    ],
  },
  {
    id: "fashion",
    src: "/art/concept-1.avif",
    name: ["Editorial portrait", "بورتريه تحريري"],
    brief: [
      "Sculpted cream organza silhouette, sharp key light, warm stone backdrop",
      "تصميم حريري منحوت بإضاءة رئيسية حادة وخلفية حجرية دافئة",
    ],
  },
] as const;

/**
 * Interactive landing-page workbench demonstration: lets visitors inspect aspect framing,
 * model selection and exact credit math before entering the authenticated studio.
 */
export function LandingStudioDemo({ locale }: { locale: Locale }) {
  const t = (en: string, ar: string) => pick(locale, en, ar);
  const frame = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (!frame.current) return;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting));
    observer.observe(frame.current);
    return () => observer.disconnect();
  }, []);
  const [engineIdx, setEngineIdx] = useState(0);
  const [ratio, setRatio] = useState<(typeof ratios)[number]>("16:9");
  const [presetIdx, setPresetIdx] = useState(1);

  const engine = engines[engineIdx];
  const preset = presets[presetIdx];
  const credits = modelCredits[engine.id];
  const effectiveRatio = engine.kind === "video" && ratio === "4:5" ? "16:9" : ratio;

  return (
    <div className="workbench-demo">
      <div className="workbench-controls">
        <div className="wb-group">
          <span className="wb-label">{t("1 · Visual direction", "١ · الاتجاه البصري")}</span>
          <div className="wb-pills" role="group" aria-label={t("Visual direction", "الاتجاه البصري")}>
            {presets.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={presetIdx === idx}
                className={`wb-pill${presetIdx === idx ? " is-active" : ""}`}
                onClick={() => setPresetIdx(idx)}
              >
                {t(item.name[0], item.name[1])}
              </button>
            ))}
          </div>
        </div>

        <div className="wb-group">
          <span className="wb-label">{t("2 · Connected model", "٢ · الموديل المتصل")}</span>
          <div className="wb-engine-list" role="group" aria-label={t("Connected model", "الموديل المتصل")}>
            {engines.map((item, idx) => {
              const active = engineIdx === idx;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={active}
                  className={`wb-engine${active ? " is-active" : ""}`}
                  onClick={() => setEngineIdx(idx)}
                >
                  <span className="wb-engine-icon">
                    {item.kind === "video" ? <Film size={15} /> : item.id === "flux-edit" ? <Layers3 size={15} /> : <ImageIcon size={15} />}
                  </span>
                  <span className="wb-engine-meta">
                    <strong>{item.label}</strong>
                    <small>{t(item.spec[0], item.spec[1])}</small>
                  </span>
                  <span className="wb-engine-cost">{modelCredits[item.id]} cr</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="wb-group">
          <span className="wb-label">{t("3 · Aspect ratio", "٣ · نسبة الأبعاد")}</span>
          <div className="wb-pills" role="group" aria-label={t("Aspect ratio", "نسبة الأبعاد")}>
            {ratios.map((r) => {
              const disabled = engine.kind === "video" && r === "4:5";
              return (
                <button
                  key={r}
                  type="button"
                  disabled={disabled}
                  aria-pressed={effectiveRatio === r}
                  className={`wb-pill mono${effectiveRatio === r ? " is-active" : ""}`}
                  onClick={() => setRatio(r)}
                >
                  {r}
                </button>
              );
            })}
          </div>
        </div>

        <div className="wb-quote-bar">
          <div>
            <small>{t("Estimated cost", "التكلفة التقديرية")}</small>
            <strong>
              {credits} {t("credits", "رصيد")} · <span>${(credits * creditUsd).toFixed(2)}</span>
            </strong>
            <p>{t(engine.note[0], engine.note[1])}</p>
          </div>
          <Link className="button primary" href={href(locale, engine.kind)}>
            {t("Try in studio", "جرّب في الاستوديو")}
            <ArrowRight size={15} className="directional" />
          </Link>
        </div>
      </div>

      <div className="workbench-canvas">
        <div className="wb-canvas-header">
          <span className="wb-status-dot">
            <Sparkles size={13} />
            {t("Interactive frame preview", "معاينة تفاعلية للإطار")}
          </span>
          <span className="mono wb-dims">
            {engine.label} · {effectiveRatio}
          </span>
        </div>
        <div className="wb-stage-center">
          <div
            ref={frame} className="wb-frame"
            data-ratio={effectiveRatio}
            data-motion={visible && engine.kind === "video" ? "pan" : "still"}
          >
            <Image
              src={preset.src}
              alt={t(preset.name[0], preset.name[1])}
              fill
              sizes="(max-width: 900px) 92vw, 45vw"
              loading="lazy"
            />
            <div className="wb-grid-overlay" aria-hidden="true" />
            <span className="wb-frame-caption">{t(preset.brief[0], preset.brief[1])}</span>
          </div>
        </div>
        <p className="wb-footnote">
          {t(
            "Illustrative concept preview showing live ratio framing and exact published credit quotes.",
            "معاينة توضيحية لأعمال المشروع الأصلية تعرض تغيير المقاس وسعر الرصيد المعلن."
          )}
        </p>
      </div>
    </div>
  );
}
