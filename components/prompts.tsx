"use client";

import Link from "next/link";
import { useState } from "react";
import { Copy, Search, Sparkles } from "lucide-react";
import { categoryLabels, promptCategories, prompts, type PromptTemplate } from "../lib/prompts";
import { href, pick, type Locale } from "../lib/routes";
import { PageHeading } from "./shell";

/** Free prompt library: local templates, no provider call, no credits spent. */
export function PromptLibrary({ locale }: { locale: Locale }) {
  const t = (en: string, ar: string) => pick(locale, en, ar);
  const [category, setCategory] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [copied, setCopied] = useState("");
  const visible = prompts.filter((item) => (category === "all" || item.category === category)
    && `${item.prompt} ${item.tags.join(" ")} ${item.title[0]} ${item.title[1]}`.toLowerCase().includes(search.trim().toLowerCase()));

  async function copy(item: PromptTemplate) {
    try {
      await navigator.clipboard.writeText(item.prompt);
      setCopied(item.id);
      window.setTimeout(() => setCopied(""), 1600);
    } catch { setCopied(""); }
  }

  return (
    <>
      <PageHeading title={t("Prompt library", "مكتبة البرومبتات")}
        description={t("Free, curated starting points. Copy one or open it in the studio — no credits are spent here.", "نقاط بداية مجانية ومنتقاة. انسخ واحدة أو افتحها في الاستوديو — بدون استهلاك أرصدة هنا.")} />
      <p className="notice">{t("Templates are written for the connected models. Replace the subject and keep the lighting and lens language.", "القوالب مكتوبة للموديلات المتصلة. غيّر الموضوع واحتفظ بلغة الإضاءة والعدسة.")}</p>
      <div className="toolbar">
        <div className="filters" aria-label={t("Category", "التصنيف")}>
          <button type="button" aria-pressed={category === "all"} onClick={() => setCategory("all")}>{t("All", "الكل")}</button>
          {promptCategories.map((value) => <button key={value} type="button" aria-pressed={category === value} onClick={() => setCategory(value)}>{t(...categoryLabels[value])}</button>)}
        </div>
        <div className="searchbar"><Search size={18} /><input type="search" value={search} onChange={(event) => setSearch(event.target.value)} aria-label={t("Search prompts", "البحث في البرومبتات")} placeholder={t("Search prompts or tags", "ابحث في البرومبتات أو الوسوم")} /></div>
      </div>
      <div className="prompt-grid">
        {visible.map((item) => <article className="panel prompt-card" key={item.id}>
          <small>{t(...categoryLabels[item.category])} · {item.ratio}</small>
          <h2>{t(...item.title)}</h2>
          <p className="wrap-code">{item.prompt}</p>
          <div className="card-actions">
            <button className="button secondary" type="button" onClick={() => void copy(item)}>
              <Copy size={15} />{copied === item.id ? t("Copied", "تم النسخ") : t("Copy prompt", "انسخ البرومبت")}
            </button>
            <Link className="button secondary" href={href(locale, "image", { model: "FLUX.1 Schnell", view: "draft" })}>
              <Sparkles size={15} />{t("Open studio", "افتح الاستوديو")}
            </Link>
          </div>
        </article>)}
      </div>
      {visible.length === 0 && <p className="empty" role="status">{t("No prompts match this filter.", "مفيش برومبتات مطابقة.")}</p>}
    </>
  );
}
