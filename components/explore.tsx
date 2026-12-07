"use client";

import Image from "next/image";
import Link from "next/link";
import { Box, Clapperboard, Search, Sparkles, WandSparkles, ScanLine, Layers3 } from "lucide-react";
import { href, label, pick, type Locale } from "../lib/routes";
import { Gallery } from "./library";
import { MotionStudy } from "./motion-study";
import catalogue from "../model-catalog.json";

const tools = [
  { route: "image", icon: Sparkles, image: "concept-1.webp", detail: ["From a thought to a visual.", "من فكرة إلى صورة."] },
  { route: "video", icon: Clapperboard, image: "vision-ribbon.webp", detail: ["Give your story a new dimension.", "امنح قصتك بُعدًا جديدًا."] },
  { route: "tools", icon: WandSparkles, image: "concept-2.webp", detail: ["The finishing touch changes everything.", "لمسة أخيرة تصنع الفارق."] },
  { route: "models", icon: Box, image: "concept-4.webp", detail: ["Find the right creative engine.", "اختر محرّك إبداعك."] },
] as const;
const featuredNames = ["GPT Image 2", "Nano Banana Pro", "Seedance 2.5", "Kling O3 Omni Pro"];
const featuredModels = featuredNames.flatMap((name) => catalogue.filter((model) => model.name === name));

export function Explore({ locale }: { locale: Locale }) {
  const t = (en: string, ar: string) => pick(locale, en, ar);
  return (
    <div className="explore-page">
      <div className="explore-intro">
        <div><p className="eyebrow">{t("THE CREATIVE WORKSPACE", "مساحة الإبداع")}</p><p>{t("A little curiosity. An entirely new world.", "قليل من الفضول. وعالم جديد بالكامل.")}</p></div>
        <span className="edition-label">{t("Create beyond vision", "ابتكر أبعد مما تتخيل")}</span>
      </div>
      <section className="vision-hero" aria-labelledby="hero-title">
        <div className="vision-art"><Image src="/art/vision-ribbon.webp" alt="" fill sizes="(max-width: 800px) 100vw, 85vw" preload /></div>
        <div className="vision-copy">
          <p className="hero-kicker"><span />{t("IMAGINATION, IN FOCUS", "لخيالك مساحة أوسع")}</p>
          <h1 id="hero-title">{t("Create beyond", "ابتكر أبعد")}<br /><em>{t("vision.", "مما تتخيل.")}</em></h1>
          <p className="hero-description">{t("Turn the spark of an idea into your next visual world. Explore, compose, and make it yours.", "حوّل شرارة الفكرة إلى عالم بصري يعبّر عنك. استكشف، صمّم، وأضف لمستك.")}</p>
          <div className="hero-actions">
            <Link href={href(locale, "image")} className="button primary"><Sparkles size={16} />{t("Open Image Studio", "افتح استوديو الصور")}</Link>
            <a href="#creative-directions" className="button hero-secondary" onClick={(event) => {
              event.preventDefault();
              document.getElementById("creative-directions")?.scrollIntoView();
            }}>{t("Find inspiration", "اكتشف ما يلهمك")}</a>
          </div>
        </div>
        <div className="hero-art-caption"><span className="caption-line" /><div><strong>{t("Form without limits", "تشكيل بلا حدود")}</strong><span>{t("Original AI concept · faypik", "تصوّر أصلي بالذكاء الاصطناعي · faypik")}</span></div><ScanLine size={21} /></div>
      </section>
      <div className="discovery-bar">
        <form className="searchbar discovery-search" action={href(locale, "library")} role="search">
          <Search size={19} aria-hidden="true" />
          <input name="q" type="search" maxLength={120} aria-label={t("Search visual assets", "ابحث عن أصول بصرية")} placeholder={t("What’s on your mind? Find a visual direction…", "ما الذي يدور في خيالك؟ ابحث عن اتجاه بصري…")} />
          <button type="submit" className="button secondary">{t("Search", "بحث")}</button>
        </form>
        <div className="search-suggestions"><span>{t("Explore", "اكتشف")}</span>{[["Editorial", "أزياء"], ["Architecture", "عمارة"], ["Product", "منتج"]].map(([en, ar]) => <Link href={href(locale, "library", { q: locale === "ar" ? ar : en })} key={en}>{t(en, ar)}</Link>)}</div>
      </div>
      <section className="section creative-tools" aria-labelledby="create-title">
        <div className="section-heading"><div><p className="section-kicker">{t("YOUR NEXT MOVE", "خطوتك القادمة")}</p><h2 id="create-title">{t("Make something unmistakably you.", "ابتكر شيئًا يشبهك.")}</h2></div><span className="section-aside">{t("One workspace. Every direction.", "مساحة واحدة. آفاق متعددة.")}</span></div>
        <div className="creative-tool-grid">
          {tools.map(({ route, icon: Icon, image, detail }) => <Link className={`creative-tool creative-tool-${route}`} key={route} href={href(locale, route)}>
            <div className="creative-tool-art"><Image src={`/art/${image}`} alt="" fill sizes="(max-width: 600px) 48vw, (max-width: 1100px) 45vw, 22vw" /></div>
            <span className="creative-tool-icon"><Icon size={19} /></span>
            <div className="creative-tool-copy"><strong>{label(locale, route)}</strong><small>{t(detail[0], detail[1])}</small></div>
          </Link>)}
        </div>
      </section>
      <section className="section direction-section" id="creative-directions" aria-labelledby="gallery-title">
        <div className="section-heading"><div><p className="section-kicker">{t("A FRESH PERSPECTIVE", "من زاوية جديدة")}</p><h2 id="gallery-title">{t("Follow your curiosity.", "اتبع فضولك.")}</h2><p>{t("Original concept artwork to get your ideas moving.", "أعمال تصوّر أصلية تفتح أبوابًا لأفكارك.")}</p></div><Link className="button secondary" href={href(locale, "library")}>{t("View library", "عرض المكتبة")}</Link></div>
        <Gallery locale={locale} limit={6} photographic />
      </section>
      <section className="section motion-section" aria-label={t("Motion inspiration", "إلهام بصري متحرك")}>
        <MotionStudy locale={locale} />
        <div className="motion-copy"><p className="section-kicker">{t("THINK IN SEQUENCES", "فكّر بالمشاهد")}</p><h2>{t("An idea is only", "الفكرة مجرد")}<br /><em>{t("the beginning.", "بداية.")}</em></h2><p>{t("Build the mood. Frame the moment. Shape the next scene in Video Studio.", "اصنع الأجواء. حدّد الكادر. وخطّط للمشهد القادم في استوديو الفيديو.")}</p><Link href={href(locale, "video")} className="button secondary"><Clapperboard size={17} />{t("Explore Video Studio", "استكشف استوديو الفيديو")}</Link></div>
      </section>
      <section className="section featured-section" aria-labelledby="featured-title">
        <div className="section-heading"><div><p className="section-kicker">{t("CHOOSE YOUR PALETTE", "اختر أدواتك")}</p><h2 id="featured-title">{t("Different minds. New possibilities.", "نماذج متعددة. احتمالات جديدة.")}</h2><p>{t("Explore candidate models in the draft studio.", "استكشف النماذج المرشحة داخل استوديو المسودات.")}</p></div><Link className="button secondary" href={href(locale, "models")}>{t("View models", "عرض النماذج")}</Link></div>
        <div className="featured-model-grid">{featuredModels.map((model, index) => {
          const video = model.kind === "Video";
          return <Link className={`featured-model model-accent-${index}`} key={model.name} href={href(locale, video ? "video" : "image", { model: model.name })}>
            <div className="model-card-top"><span className="model-emblem"><Layers3 size={23} /></span><span className="model-medium">{video ? t("Video", "فيديو") : t("Image", "صورة")}</span></div>
            <strong>{model.name}</strong><span className="model-developer">{model.developer}</span><div className="model-card-bottom"><span>{t("Draft studio", "استوديو المسودات")}</span><span className="candidate-label">{t("Candidate", "مرشح")}</span></div>
          </Link>;
        })}</div>
      </section>
      <div className="explore-signoff"><Image src="/brand/icon-color.png" alt="" width={30} height={30} /><span>{t("A space for what comes next.", "مساحة لما ستبتكره بعد.")}</span><span>faypik</span></div>
    </div>
  );
}
