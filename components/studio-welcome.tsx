import Image from "next/image";
import Link from "next/link";
import { Clapperboard, FileText, Sparkles } from "lucide-react";
import { href, pick, type Locale } from "../lib/routes";

export function StudioWelcome({ locale, kind }: { locale: Locale; kind: "Image" | "Video" }) {
  const t = (en: string, ar: string) => pick(locale, en, ar);
  const video = kind === "Video";
  const Icon = video ? Clapperboard : Sparkles;
  return <section className={`studio-welcome ${video ? "welcome-video" : "welcome-image"}`}>
    <div className="studio-welcome-art"><Image src={video ? "/art/vision-ribbon.webp" : "/art/architecture-editorial.webp"} alt="" fill sizes="(max-width: 600px) 100vw, 70vw" /></div>
    <div className="studio-welcome-content"><span className="studio-welcome-icon"><Icon size={24} /></span>
      <p className="section-kicker">{t("SPACE FOR YOUR NEXT IDEA", "مساحة لفكرتك القادمة")}</p>
      <h2>{video ? t("Every story starts", "لكل حكاية") : t("Your imagination,", "خيالك،")}<br /><em>{video ? t("with a frame.", "مشهد أول.") : t("a blank canvas.", "ولوحة تنتظره.")}</em></h2>
      <p>{t("Shape your prompt, choose a model, and save the direction in Drafts while generation is unavailable.", "صِغ وصفك، واختر النموذج، واحفظ اتجاهك الإبداعي في المسودات إلى أن يتاح التوليد.")}</p>
      <Link className="button primary" href={href(locale, video ? "video" : "image", { view: "draft" })}><FileText size={16} />{t("Compose a draft", "ابدأ مسودة")}</Link>
    </div>
    <span className="studio-welcome-credit">{t("Original concept artwork", "عمل تصوّري أصلي")}</span>
  </section>;
}
