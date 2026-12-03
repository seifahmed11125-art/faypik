import Image from "next/image";
import Link from "next/link";
import { Box, Clapperboard, Search, Sparkles, WandSparkles } from "lucide-react";
import { href, label, pick, type Locale } from "../lib/routes";
import { Gallery } from "./library";
import catalogue from "../model-catalog.json";

const tools = [
  { route: "image", icon: Sparkles, detail: ["Compose and refine images", "تصميم الصور وتحسينها"] },
  { route: "video", icon: Clapperboard, detail: ["Storyboard your next shot", "خطط للمشهد التالي"] },
  { route: "tools", icon: WandSparkles, detail: ["Upscale, remove and refine", "تكبير وإزالة وتحسين"] },
  { route: "models", icon: Box, detail: ["Find a model for your brief", "اعثر على النموذج المناسب"] },
] as const;

const featuredNames = ["GPT Image 2", "Nano Banana Pro", "Seedance 2.5", "Kling O3 Omni Pro"];
const featuredModels = featuredNames.flatMap((name) => catalogue.filter((model) => model.name === name));

export function Explore({ locale }: { locale: Locale }) {
  const t = (en: string, ar: string) => pick(locale, en, ar);

  return (
    <>
      <section className="hero" aria-labelledby="hero-title">
        <div className="hero-art">
          <Image src="/art/concept-0.webp" alt="" fill sizes="(max-width: 680px) 85vw, 50vw" preload />
        </div>
        <div className="hero-copy">
          <p className="eyebrow"><Sparkles size={15} />{t("Creative workspace", "مساحة العمل الإبداعية")}</p>
          <h1 id="hero-title">{t("Create beyond", "ابتكر أبعد")}<br /><em>{t("vision.", "مما تتخيل.")}</em></h1>
          <p className="hero-description">{t("Find a visual reference, shape your prompt and bring your next project together.", "اعثر على مرجع بصري، وصِغ وصفك، ورتّب عناصر مشروعك القادم.")}</p>
          <form className="searchbar hero-search" action={href(locale, "library")} role="search">
            <Search size={20} aria-hidden="true" />
            <input name="q" type="search" maxLength={120} aria-label={t("Search visual assets", "ابحث عن أصول بصرية")} placeholder={t("Try ‘editorial’ or ‘architecture’", "جرّب «أزياء» أو «عمارة»")} />
            <button type="submit" className="button primary">{t("Search", "بحث")}</button>
          </form>
        </div>
      </section>
      <section className="section" aria-labelledby="create-title">
        <div className="section-heading"><h2 id="create-title">{t("Start creating", "ابدأ الإبداع")}</h2></div>
        <div className="tool-grid">
          {tools.map(({ route, icon: Icon, detail }) => (
            <Link className={`tool-tile tool-${route}`} key={route} href={href(locale, route)}>
              <span className="tool-icon"><Icon size={21} /></span>
              <span><strong>{label(locale, route)}</strong><small>{t(detail[0], detail[1])}</small></span>
            </Link>
          ))}
        </div>
      </section>
      <section className="section" aria-labelledby="gallery-title">
        <div className="section-heading"><div><h2 id="gallery-title">{t("Explore the collection", "استكشف المجموعة")}</h2><p>{t("Original concept artwork for visual reference.", "أعمال تصوّر أصلية للإلهام البصري.")}</p></div>
          <Link className="button secondary" href={href(locale, "library")}>{t("View library", "عرض المكتبة")}</Link>
        </div>
        <Gallery locale={locale} limit={4} />
      </section>
      <section className="section" aria-labelledby="featured-title">
        <div className="section-heading"><div><h2 id="featured-title">{t("Featured models", "نماذج مختارة")}</h2>
          <p>{t("Open a candidate model in the draft studio.", "افتح نموذجًا مرشحًا في استوديو المسودات.")}</p></div>
          <Link className="button secondary" href={href(locale, "models")}>{t("View models", "عرض النماذج")}</Link>
        </div>
        <div className="tool-grid">
          {featuredModels.map((model) => {
            const video = model.kind === "Video";
            const Icon = video ? Clapperboard : Sparkles;
            return <Link className={`tool-tile ${video ? "tool-video" : "tool-image"}`} key={model.name}
              href={href(locale, video ? "video" : "image", { model: model.name })}>
              <span className="tool-icon"><Icon size={20} /></span>
              <span><strong>{model.name}</strong><small>{model.developer}</small></span>
            </Link>;
          })}
        </div>
      </section>
    </>
  );
}
