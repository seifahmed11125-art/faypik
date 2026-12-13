import Image from "next/image";
import { ArrowUpRight } from "lucide-react";
import { pick, type Locale } from "../lib/routes";

/**
 * Balanced, gap-free editorial Bento showcase built from the project's original concept artwork.
 * These are illustrative art assets, not stock photography and not model output.
 */
const works = [
  { src: "/art/hero-pavilion.avif", title: ["Desert architecture", "عمارة الصحراء"], tag: ["Architecture", "عمارة"], span: "hero" },
  { src: "/art/hero-monolith.avif", title: ["Obsidian caustic", "انكسار الأوبسيديان"], tag: ["Product", "منتج"], span: "wide" },
  { src: "/art/concept-1.avif", title: ["Editorial muse", "أزياء تحريرية"], tag: ["Fashion", "أزياء"], span: "square" },
  { src: "/art/concept-4.avif", title: ["Liquid identity", "هوية سائلة"], tag: ["3D", "ثلاثي الأبعاد"], span: "square" },
  { src: "/art/concept-5.avif", title: ["Soft horizon", "أفق هادئ"], tag: ["Landscape", "مناظر"], span: "wide" },
  { src: "/art/concept-0.avif", title: ["Refracted glass", "زجاج منحوت"], tag: ["Sculpture", "نحت ضوئي"], span: "wide" },
] as const;

export function CreativeGallery({ locale }: { locale: Locale }) {
  const t = (en: string, ar: string) => pick(locale, en, ar);
  return (
    <>
      <div className="creative-bento">
        {works.map((work, index) => (
          <figure className={`bento-card bento-${work.span}`} key={work.src}>
            <Image
              src={work.src}
              alt={t(work.title[0], work.title[1])}
              fill
              sizes={work.span === "square" ? "(max-width: 760px) 94vw, 24vw" : "(max-width: 760px) 94vw, 48vw"}
              loading={index < 2 ? "eager" : "lazy"}
            />
            <figcaption>
              <span>{t(work.tag[0], work.tag[1])}</span>
              <strong>{t(work.title[0], work.title[1])}</strong>
              <ArrowUpRight size={15} className="directional" />
            </figcaption>
          </figure>
        ))}
      </div>
      <p className="fine-print">{t("Original concept artwork included with the project. Not stock photography, and not presented as model output.", "أعمال تصوّر أصلية ضمن المشروع. ليست صورًا من مكتبات stock، ولا تُعرض كمخرجات نماذج.")}</p>
    </>
  );
}
