import Image from "next/image";
import { ArrowUpRight } from "lucide-react";
import { pick, type Locale } from "../lib/routes";

/**
 * Varied creative cards built from the project's original concept artwork.
 * These are illustrative art assets, not stock photography and not model output.
 */
const works = [
  { src: "/art/concept-3.webp", title: ["Desert architecture", "عمارة الصحراء"], tag: ["Architecture", "عمارة"], size: "wide" },
  { src: "/art/concept-1.webp", title: ["Editorial muse", "أزياء تحريرية"], tag: ["Fashion", "أزياء"], size: "tall" },
  { src: "/art/concept-2.webp", title: ["Product ritual", "طقوس المنتج"], tag: ["Product", "منتج"], size: "small" },
  { src: "/art/concept-4.webp", title: ["Liquid identity", "هوية سائلة"], tag: ["3D", "ثلاثي الأبعاد"], size: "small" },
  { src: "/art/concept-5.webp", title: ["Soft horizon", "أفق هادئ"], tag: ["Landscape", "مناظر"], size: "wide" },
  { src: "/art/concept-10.svg", title: ["Packaging study", "دراسة تغليف"], tag: ["Mockup", "نموذج عرض"], size: "small" },
] as const;

export function CreativeGallery({ locale }: { locale: Locale }) {
  const t = (en: string, ar: string) => pick(locale, en, ar);
  return (
    <>
      <div className="creative-grid">
        {works.map((work, index) => (
          <figure className={`creative-card ${work.size}`} key={work.src}>
            <Image src={work.src} alt={t(work.title[0], work.title[1])} fill sizes="(max-width: 760px) 92vw, (max-width: 1100px) 45vw, 30vw"
              loading={index === 0 ? "eager" : "lazy"} />
            <figcaption>
              <span>{t(work.tag[0], work.tag[1])}</span>
              <strong>{t(work.title[0], work.title[1])}</strong>
              <ArrowUpRight size={15} />
            </figcaption>
          </figure>
        ))}
      </div>
      <p className="fine-print">{t("Original concept artwork included with the project. Not stock photography, and not presented as model output.", "أعمال تصوّر أصلية ضمن المشروع. ليست صورًا من مكتبات stock، ولا تُعرض كمخرجات نماذج.")}</p>
    </>
  );
}
