"use client";

import Image from "next/image";
import { ArrowUpRight, Clapperboard, ImageIcon, Search } from "lucide-react";
import { useEffect, useState } from "react";
import { advancedCapabilities, isModel, models, type ModelId, type WorkspaceSummary } from "../lib/generation";
import { allModels, type ModelEntry } from "../lib/models";
import { modelCredits } from "../lib/pricing";
import { pick, type Locale } from "../lib/routes";
import {imageTools} from "../lib/image-tool-registry";
import { modelTrack } from "../lib/selector";
import { SmartModelSelector, StudioLink } from "./model-selector";
import "./discovery.css";

// Editorial shortlist only. Never use it to populate generation controls.
const shortlist = new Set(["FLUX 3 Klein","Seedream 5.5","Nano Banana 2.1","GPT Image 2.6 Flare",
  "Recraft V4.1 Vector","Wan 3.0 Prime","Veo 3.1 Fast","Kling 4.0 Flash"]);
const covers: Record<ModelId, number> = { "flux-schnell": 1, "wan-22": 5, "flux-edit": 4, birefnet: 2, "aura-sr": 3 };
const labels = {
  unavailable: ["Unavailable", "غير متاح"],
  sandbox: ["Sandbox-supported", "يدعم الاختبار"],
  live: ["Live-enabled", "مفعّل فعليًا"],
  planned: ["Planned", "مخطط"],
} as const;
type Access = keyof typeof labels;

function ModelCard({ entry, access, locale, index }: { entry: ModelEntry; access: Access; locale: Locale; index: number }) {
  const t = (en: string, ar: string) => pick(locale, en, ar);
  const id = entry.status === "available" && isModel(entry.key) ? entry.key : null;
  const Icon = entry.kind === "Video" ? Clapperboard : ImageIcon;
  const capability = {
    generate: entry.kind === "Video" ? t("Text to video", "نص إلى فيديو") : t("Text to image", "نص إلى صورة"),
    remove: t("Background removal", "إزالة الخلفية"), upscale: t("Image upscaling", "رفع الدقة"), transform: t("Image to image", "صورة إلى صورة"),
  };
  const tier = ({ Standard: "قياسي", Economy: "اقتصادي", Pro: "احترافي", Flagship: "رائد" } as Record<string,string>)[entry.tier];
  return <article className="engine-cover">
    <div className="engine-art" style={{ "--hue": (index * 37 + 205) % 360 } as React.CSSProperties}>
      {id ? <Image src={`/art/concept-${covers[id]}.avif`} alt="" fill sizes="(max-width:620px) 96vw, 32vw" />
        : <b aria-hidden="true">{entry.developer.slice(0,2).toUpperCase()}</b>}
      <span data-access={access}>{t(labels[access][0], labels[access][1])}</span>
      <small><Icon size={15} />{entry.kind === "Video" ? t("Video","فيديو") : t("Image","صورة")}</small>
    </div>
    <div className="engine-info">
      <small>{entry.developer} · {t("Quality tier", "فئة الجودة")} {t(entry.tier, tier ?? entry.tier)}</small>
      <h3>{entry.name}</h3>
      <p>{id ? capability[models[id].operation] : <bdi>{entry.usage}</bdi>}</p>
      {id && access==="unavailable" ? <StudioLink locale={locale} id={id}/> : id ? <>
        <div className="engine-tags">
          <span>{modelTrack[id]}</span>
          {models[id].reference && <span>{t("Reference", "مرجع")}</span>}
          {advancedCapabilities[id].seed && <span>{t("Seed", "بذرة")}</span>}
          {advancedCapabilities[id].negative && <span>{t("Negative prompt", "وصف سلبي")}</span>}
          <strong>{modelCredits[id]} {t("cr / run", "رصيد للتشغيل")}</strong>
        </div>
        <StudioLink locale={locale} id={id} />
      </> : <p>{entry.status === "early" && t("Early access · ", "وصول مبكر · ")}{t("Cloud · Filuma price pending", "سحابي · سعر فيلوما قيد التحقق")}</p>}
      <a className="text-link" href={entry.docs} target="_blank" rel="noreferrer">{t("Provider docs", "وثائق المزوّد")} <ArrowUpRight size={13} /></a>
    </div>
  </article>;
}

export function Models({ locale }: { locale: Locale }) {
  const t = (en: string, ar: string) => pick(locale, en, ar);
  const [search, setSearch] = useState("");
  const [kind, setKind] = useState("All");
  const [scope, setScope] = useState("supported");
  const [live, setLive] = useState<ModelId[]>([]);
  useEffect(() => {
    if (process.env.NEXT_PUBLIC_FAYPIK_REVIEW_ONLY === "true") return;
    const controller = new AbortController();
    // Only the account's enabled list can establish live access. Fail closed.
    fetch("/api/generation", { cache: "no-store", signal:controller.signal })
      .then(async response => {
        if (!response.ok) return;
        const data: WorkspaceSummary = await response.json();
        if (!controller.signal.aborted && data.mode === "live" && Array.isArray(data.availableModels)) {
          setLive(data.availableModels.filter(isModel));
        }
      }).catch(() => {});
    return () => controller.abort();
  }, []);
  function access(entry: ModelEntry): Access {
    if (entry.status !== "available" || !isModel(entry.key)) return "planned";
    if (entry.key === "aura-sr") return imageTools.upscale.status;
    return live.includes(entry.key) ? "live" : "sandbox";
  }
  const visible = allModels.filter(entry =>
    ((scope === "shortlist" && shortlist.has(entry.name)) || scope === "all" || (scope === "supported" ? !["planned","unavailable"].includes(access(entry)) : access(entry) === scope))
    && (kind === "All" || kind === entry.kind)
    && [entry.name, entry.developer, entry.usage, entry.tier].join(" ").toLowerCase().includes(search.trim().toLowerCase()));

  return <div className="hub">
    <h1>{t("Model Hub", "دليل النماذج")}</h1>
    <SmartModelSelector locale={locale} live={live} />
    <div className="hub-bar">
      <div className="filters edit-filters" role="group" aria-label={t("Model type","نوع النموذج")}>
        {([["All","الكل"],["Image","صورة"],["Video","فيديو"]] as const).map(([en,ar]) =>
          <button key={en} type="button" aria-pressed={kind === en} onClick={() => setKind(en)}>{t(en,ar)}</button>)}
      </div>
      <label><select aria-label={t("Availability","التوافر")} value={scope} onChange={e => setScope(e.target.value)}>
        <option value="supported">{t("Supported models","النماذج المدعومة")}</option>
        <option value="shortlist">{t("Launch shortlist · planned","مرشحو الإطلاق · مخطط")}</option>
        <option value="all">{t("Full catalogue","الدليل الكامل")}</option>
        {Object.entries(labels).map(([key,label]) => <option key={key} value={key}>{t(label[0],label[1])}</option>)}
      </select></label>
      <div className="searchbar"><Search size={18} /><input type="search" value={search} onChange={e => setSearch(e.target.value)}
        aria-label={t("Search models","البحث عن النماذج")} placeholder={t("Model, provider or task","النموذج أو المزوّد أو المهمة")} /></div>
    </div>
    <p className="hub-note">{visible.length} {t("models · Concept artwork only. Costs are estimates. Quality tiers are editorial guides.", "نموذج · الصور توضيحية والتكلفة تقديرية. فئات الجودة إرشادية.")}</p>
    <div className="engine-wall">
      {visible.map((entry,index) => <ModelCard key={entry.key} locale={locale} entry={entry} access={access(entry)} index={index} />)}
    </div>
    {!visible.length && <div className="empty" role="status">
      <p>{scope === "live" && !live.length ? t("No live models confirmed for this workspace.", "لا توجد نماذج مفعّلة مؤكدة في مساحة العمل.") : t("No matching models.", "لا توجد نماذج مطابقة.")}</p>
      <button type="button" className="button secondary" onClick={() => {setKind("All"); setSearch(""); setScope("supported");}}>{t("Reset filters","مسح الفلاتر")}</button>
    </div>}
  </div>;
}
