"use client";

import { modelCredits } from "../lib/pricing";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ArrowUpRight, Film, Pause, Play, Sparkles } from "lucide-react";
import { href, pick, type Locale } from "../lib/routes";

type Scene = {
  id: string;
  src: string;
  thumb: string;
  tag: readonly [string, string];
  title: readonly [string, string];
  prompt: readonly [string, string];
  model: string;
  kind: "image" | "video";
  ratio: string;
  credits: number;
};

const scenes: readonly Scene[] = [
  {
    id: "pavilion",
    src: "/art/hero-pavilion.avif",
    thumb: "/art/concept-3.avif",
    tag: ["Architecture · 16:9", "عمارة · ١٦:٩"],
    title: ["Desert pavilion", "جناح صحراوي"],
    prompt: [
      "Monolithic travertine desert pavilion at blue hour, warm interior glow over mirror pool",
      "جناح صحراوي من الحجر الجيري وقت الشفق الأزرق مع إضاءة دافئة وانعكاس مائي",
    ],
    model: "FLUX.1 Schnell",
    kind: "image",
    ratio: "16:9",
    credits: modelCredits["flux-schnell"],
  },
  {
    id: "monolith",
    src: "/art/hero-monolith.avif",
    thumb: "/art/concept-2.avif",
    tag: ["Product · Studio", "منتج · استوديو"],
    title: ["Smoked glass monolith", "زجاج مدخّن"],
    prompt: [
      "Smoked-glass sculptural flacon on wet obsidian slate, ultraviolet and cyan caustic light",
      "قارورة زجاجية داكنة على حجر أردواز مبلل مع انكسارات ضوء بنفسجية وسماوية",
    ],
    model: "FLUX.1 Dev",
    kind: "image",
    ratio: "16:9",
    credits: modelCredits["flux-edit"],
  },
  {
    id: "editorial",
    src: "/art/concept-1.avif",
    thumb: "/art/concept-1.avif",
    tag: ["Editorial · 4:5", "تحريري · ٤:٥"],
    title: ["Studio portrait", "بورتريه أزياء"],
    prompt: [
      "High-contrast editorial portrait in sculptural silk, crisp directional studio rim light",
      "بورتريه أزياء بتباين عالٍ وحرير منحوت مع إضاءة حافة استوديو دقيقة",
    ],
    model: "FLUX.1 Schnell",
    kind: "image",
    ratio: "4:5",
    credits: modelCredits["flux-schnell"],
  },
  {
    id: "motion",
    src: "/art/concept-4.avif",
    thumb: "/art/concept-4.avif",
    tag: ["Motion · Wan 2.2", "حركة · Wan 2.2"],
    title: ["Iridescent sculpture", "منحوتة ضوئية"],
    prompt: [
      "Slow orbital camera around liquid chrome prism refracting violet and cyan studio beams",
      "حركة كاميرا بطيئة حول منشور معدني سائل يعكس أضواء بنفسجية وسماوية",
    ],
    model: "Wan 2.2",
    kind: "video",
    ratio: "16:9",
    credits: modelCredits["wan-22"],
  },
];

const subscribeReducedMotion = (cb: () => void) => {
  const media = window.matchMedia("(prefers-reduced-motion: reduce)");
  media.addEventListener("change", cb);
  return () => media.removeEventListener("change", cb);
};
const getReducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const getReducedMotionServer = () => false;

/**
 * Interactive director viewport for the hero. Uses pre-rendered project concept art paired with a
 * lightweight GPU-composited light canvas and live prompt/quote telemetry.
 */
export function HeroStage({ locale }: { locale: Locale }) {
  const t = (en: string, ar: string) => pick(locale, en, ar);
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const reducedMotion = useSyncExternalStore(subscribeReducedMotion, getReducedMotion, getReducedMotionServer);
  const [visible, setVisible] = useState(false);
  const playing = !reducedMotion && !paused && visible;
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting));
    observer.observe(canvas);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !playing) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let frame = 0;
    const start = performance.now();
    let last = 0;
    const render = (now: number) => {
      if (now - last < 32) { frame = requestAnimationFrame(render); return; }
      last = now;
      const elapsed = (now - start) * 0.00045;
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      const x1 = w * (0.68 + Math.sin(elapsed) * 0.12);
      const y1 = h * (0.28 + Math.cos(elapsed * 0.8) * 0.1);
      const g1 = ctx.createRadialGradient(x1, y1, 0, x1, y1, w * 0.42);
      g1.addColorStop(0, "rgba(183, 167, 255, 0.22)");
      g1.addColorStop(1, "rgba(183, 167, 255, 0)");
      ctx.fillStyle = g1;
      ctx.fillRect(0, 0, w, h);

      const x2 = w * (0.26 + Math.cos(elapsed * 0.9) * 0.1);
      const y2 = h * (0.74 + Math.sin(elapsed * 0.7) * 0.08);
      const g2 = ctx.createRadialGradient(x2, y2, 0, x2, y2, w * 0.36);
      g2.addColorStop(0, "rgba(104, 233, 245, 0.17)");
      g2.addColorStop(1, "rgba(104, 233, 245, 0)");
      ctx.fillStyle = g2;
      ctx.fillRect(0, 0, w, h);

      frame = requestAnimationFrame(render);
    };
    frame = requestAnimationFrame(render);
    return () => cancelAnimationFrame(frame);
  }, [playing]);

  const current = scenes[active];
  const studioHref = href(locale, current.kind);

  return (
    <div className="director-stage" data-motion={playing ? "on" : "off"}>
      <div className="director-aura" aria-hidden="true" />
      <div className="director-frame">
        <div className="director-viewport">
          {scenes.map((scene, index) => (
            <div
              key={scene.id}
              className={`director-slide${index === active ? " is-active" : ""}`}
              aria-hidden={index !== active}
            >
              <Image
                src={scene.src}
                alt={t(scene.title[0], scene.title[1])}
                fill
                sizes="(max-width: 960px) 94vw, 52vw"
                loading={index === 0 ? "eager" : "lazy"}
              />
            </div>
          ))}
          <canvas
            ref={canvasRef}
            className="director-canvas"
            width={480}
            height={300}
            aria-hidden="true"
          />
          <div className="director-vignette" aria-hidden="true" />

          <div className="director-hud-top">
            <span className="director-pill">
              {current.kind === "video" ? <Film size={13} /> : <Sparkles size={13} />}
              <span>{t(current.tag[0], current.tag[1])}</span>
            </span>
            <button
              type="button"
              className="director-motion-btn"
              disabled={reducedMotion}
              onClick={() => setPaused((p) => !p)}
              aria-label={playing ? t("Pause ambient motion", "إيقاف الحركة") : t("Play ambient motion", "تشغيل الحركة")}
            >
              {playing ? <Pause size={13} /> : <Play size={13} />}
              <span>{playing ? t("Live lighting", "إضاءة حية") : t("Paused", "متوقف")}</span>
            </button>
          </div>
        </div>

        <div className="director-prompt-bar">
          <div className="director-prompt-copy">
            <div className="director-meta">
              <span>{current.model}</span>
              <span>·</span>
              <span>{current.ratio}</span>
              <span>·</span>
              <strong className="director-cost">
                {current.credits} {t("credits", "رصيد")}
              </strong>
            </div>
            <p>{t(current.prompt[0], current.prompt[1])}</p>
          </div>
          <Link className="director-launch" href={studioHref}>
            <span>{t("Open in studio", "افتح في الاستوديو")}</span>
            <ArrowUpRight size={15} className="directional" />
          </Link>
        </div>

        <div className="director-strip" role="tablist" aria-label={t("Concept scenes", "مشاهد العرض")}>
          {scenes.map((scene, index) => {
            const isSelected = index === active;
            return (
              <button
                key={scene.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                className={`director-thumb${isSelected ? " is-active" : ""}`}
                onClick={() => setActive(index)}
              >
                <span className="director-thumb-media">
                  <Image src={scene.thumb} alt="" fill sizes="72px" />
                </span>
                <span className="director-thumb-label">
                  <strong>{t(scene.title[0], scene.title[1])}</strong>
                  <small>{scene.model}</small>
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
