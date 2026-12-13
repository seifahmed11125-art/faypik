"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Expand, Heart, X } from "lucide-react";
import { useRef, useState } from "react";
import { categories, works } from "../lib/art-directions";
import { models } from "../lib/generation";
import { href, pick, type Locale } from "../lib/routes";
import { useFavorites } from "./library";

export function ArtCollection({ locale }: { locale: Locale }) {
  const t = (en: string, ar: string) => pick(locale, en, ar);
  const [filter, setFilter] = useState<keyof typeof categories | "all">("all");
  const [current, setCurrent] = useState(works[0]);
  const dialog = useRef<HTMLDialogElement>(null);
  const { favorites, busy, error, toggle } = useFavorites();
  const visible = works.filter(work => filter === "all" || work.tags.includes(filter));
  const target = current.video ? "video" : "image";
  const model = models[current.video ? "wan-22" : "flux-schnell"];
  const options = ["all", ...Object.keys(categories)] as (typeof filter)[];

  return <section className="art-collection" aria-labelledby="gallery-title">
    <div className="section-heading">
      <h2 id="gallery-title">{t("The creative edit", "مختارات إبداعية")}</h2>
      <Link className="text-link" href={href(locale, "library")}>{t("View library", "عرض المكتبة")} ↗</Link>
    </div>
    <div className="filters edit-filters" role="group" aria-label={t("Art direction", "الاتجاه الفني")}>
      {options.map(key => <button type="button" key={key} aria-pressed={filter === key} onClick={() => setFilter(key)}>
        {key === "all" ? t("All", "الكل") : t(categories[key][0],categories[key][1])}
      </button>)}
    </div>
    {error && <p role="alert">{t("Favorites could not be updated.", "تعذّر تحديث المفضلة.")}</p>}
    <div className="edit-wall" data-full={filter === "all"}>
      {visible.map(work => {
        const title = t(work.title, work.ar);
        const saved = favorites.includes(work.id);
        const tag = categories[work.tags[0]];
        return <article key={work.id}>
          <button className="edit-cover" type="button" aria-label={t("Preview", "معاينة") + " · " + title}
            onClick={() => { setCurrent(work); dialog.current?.showModal(); }}>
            <Image src={work.image} alt="" fill sizes="(max-width: 620px) 95vw, 35vw" />
            <span><small>{t(tag[0],tag[1])} · <bdi>{work.ratio}</bdi></small><strong>{title}</strong></span>
            <Expand size={18} />
          </button>
          <button type="button" className="favorite" aria-label={t(saved ? "Remove from favorites" : "Save to favorites", saved ? "إزالة من المفضلة" : "حفظ في المفضلة") + " · " + title}
            aria-pressed={saved} disabled={busy} onClick={() => void toggle(work.id, saved)}><Heart size={17} /></button>
        </article>;
      })}
    </div>
    <dialog className="edit-dialog" ref={dialog} aria-labelledby="work-title">
      <button type="button" className="favorite" aria-label={t("Close", "إغلاق")} onClick={() => dialog.current?.close()}><X size={18} /></button>
      <div className="edit-photo"><Image src={current.image} alt={t(current.title,current.ar)} fill sizes="(max-width: 680px) 94vw, 480px" /></div>
      <div className="edit-brief">
        <small>{t("Concept art · illustrative only", "عمل تصوّري للتوضيح فقط")}</small>
        <h2 id="work-title">{t(current.title,current.ar)}</h2>
        <h3>{t("Suggested prompt", "وصف مقترح")}</h3>
        <p>{t(...current.prompt)}</p>
        <bdi>{model.label} · {current.ratio}</bdi>
        <Link className="button primary" href={href(locale, target, { model:model.label, view:"draft", art:String(current.id), ratio:current.ratio })}>
          {t("Use in Studio", "استخدم في الاستوديو")}<ArrowUpRight size={16} />
        </Link>
      </div>
    </dialog>
  </section>;
}
