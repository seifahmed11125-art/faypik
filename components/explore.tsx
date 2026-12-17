import Image from "next/image";
import Link from "next/link";
import { Box, Clapperboard, Search, Sparkles, WandSparkles } from "lucide-react";
import { href, label, pick, type Locale } from "../lib/routes";
import { ArtCollection } from "./art-collection";
import "./discovery.css";
import { availableModels } from "../lib/models";

const tools = [
  { route: "image", icon: Sparkles, detail: ["Compose and refine images", "تصميم الصور وتحسينها"] },
  { route: "video", icon: Clapperboard, detail: ["Storyboard your next shot", "خطط للمشهد التالي"] },
  { route: "tools", icon: WandSparkles, detail: ["Upscale, remove and refine", "تكبير وإزالة وتحسين"] },
  { route: "models", icon: Box, detail: ["Find a model for your brief", "اعثر على النموذج المناسب"] },
] as const;

const featuredModels = availableModels.slice(0, 4);

export function Explore({ locale }: { locale: Locale }) {
  const t = (en: string, ar: string) => pick(locale, en, ar);

  return (
    <>
      <section className="hero edit-hero" aria-labelledby="hero-title">
        <div className="hero-art">
          <Image src="/art/hero-pavilion.avif" alt="" fill sizes="(max-width: 680px) 95vw, 72vw" preload />
        </div>
        <div className="hero-copy">
          <p className="eyebrow"><Sparkles size={15} />{t("Filuma · Art direction", "فيلوما · الاتجاه الفني")}</p>
          <h1 id="hero-title">{t("Create beyond", "ابتكر أبعد")}<br /><em>{t("vision.", "مما تتخيل.")}</em></h1>
          <p className="hero-description">{t("Explore a composition. Take its prompt into your studio.", "استكشف تكوينًا بصريًا وانقل وصفه إلى الاستوديو.")}</p>
          <form className="searchbar hero-search" action={href(locale, "library")} role="search">
            <Search size={20} aria-hidden="true" />
            <input name="q" type="search" maxLength={120} aria-label={t("Search visual assets", "ابحث عن أصول بصرية")} placeholder={t("Try ‘editorial’ or ‘architecture’", "جرّب «أزياء» أو «عمارة»")} />
            <button type="submit" className="button primary">{t("Search", "بحث")}</button>
          </form>
        </div>
      </section>
      <nav className="edit-shortcuts" aria-label={t("Start creating", "ابدأ الإبداع")}>
        {tools.map(({ route, icon: Icon, detail }) => (
          <Link key={route} href={href(locale, route)} title={t(detail[0], detail[1])}>
            <Icon size={17} />{label(locale, route)}
          </Link>
        ))}
      </nav>
      <ArtCollection locale={locale} />
      <section className="section" aria-labelledby="featured-title">
        <div className="section-heading"><div><h2 id="featured-title">{t("Featured models", "نماذج مختارة")}</h2>
          <p>{t("Start a draft with a sandbox-supported model.", "ابدأ مسودة بنموذج يدعم بيئة الاختبار.")}</p></div>
          <Link className="button secondary" href={href(locale, "models")}>{t("View models", "عرض النماذج")}</Link>
        </div>
        <div className="tool-grid">
          {featuredModels.map((model) => {
            const video = model.kind === "Video";
            const Icon = video ? Clapperboard : Sparkles;
            return <Link className={`tool-tile ${video ? "tool-video" : "tool-image"}`} key={model.name}
              href={href(locale, video ? "video" : "image", { model: model.name, view: "draft" })}>
              <span className="tool-icon"><Icon size={20} /></span>
              <span><strong>{model.name}</strong><small>{model.developer}</small></span>
            </Link>;
          })}
        </div>
      </section>
    </>
  );
}
