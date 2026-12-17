"use client";

import { useBrowserScope } from "./browser-scope";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ArrowUpRight, Check, Copy, ImagePlus, Layers3, LayoutTemplate, Save } from "lucide-react";
import { buildCampaign, platforms, type CampaignDraft, type PlatformId } from "../lib/campaign";
import { isBrandKitReady } from "../lib/brand-kit";
import { models } from "../lib/generation";
import { modelCredits } from "../lib/pricing";
import { useProjects } from "../lib/local-store";
import { href, pick, type Locale } from "../lib/routes";
import { useBrandKit } from "./brand-store";
import { useCloudWorkspace } from "./cloud-workspace";
import { imageDraft } from "./draft-transfer";
import { campaignDesign, saveDesigns } from "../lib/design";
import { artwork, brandStyle, Composition, samples, Signature } from "./identity";

type Concept = CampaignDraft & { title: string; layout: number; offset: number; originalPrompt: string; draftId: string };
const engine = models["flux-schnell"];
const unit = modelCredits["flux-schnell"];

export function CampaignPage({ locale }: { locale: Locale }) {
  const router = useRouter();
  const t = (en: string, ar: string) => pick(locale, en, ar);
  const { kit, media, mode } = useBrandKit();
  const scope=useBrowserScope();
  const cloud = useCloudWorkspace();
  const [localProjects, setProjects] = useProjects();
  const projects = cloud.data?.projects.filter(project => !project.archived) ?? localProjects;
  const [brief, setBrief] = useState("");
  const [chosen, setChosen] = useState<PlatformId[]>(["ig-feed", "ig-story"]);
  const [concepts, setConcepts] = useState(2);
  const [drafts, setDrafts] = useState<Concept[]>([]);
  const [builtBrief, setBuiltBrief] = useState("");
  const [projectId, setProjectId] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState("");
  const ready = isBrandKitReady(kit);
  const target = projects.find(project => project.id === projectId) ?? projects[0];
  const canSave = !!target && !busy && !cloud.loading && !cloud.error;
  const selected = platforms.filter(item => chosen.includes(item.id));
  const total = selected.length * concepts;
  const [builtSelection, setBuiltSelection] = useState("");
  const selection = selected.map(item => item.id).join(",") + "/" + concepts;
  const current = builtSelection === selection && builtBrief === brief.trim();

  function generate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ready || !brief.trim() || !chosen.length) return;
    const plan = buildCampaign({brief, kit, platformIds:chosen, concepts});
    const refreshed = plan.drafts.map((draft,index) => {
      const previous = builtBrief === brief.trim() && drafts.find(item => item.id === draft.id);
      if (previous) return { ...previous, originalPrompt: draft.prompt, prompt: previous.prompt === previous.originalPrompt ? draft.prompt : previous.prompt };
      const direction = Math.floor(index / chosen.length);
      return { ...draft, originalPrompt: draft.prompt, title:t(...draft.angle), layout:direction % 3, offset:direction,
        draftId:crypto.randomUUID(), headline:(direction === 1 && kit.tagline ? kit.tagline : brief.trim()).slice(0,100) };
    });
    setDrafts(refreshed);
    setBuiltBrief(brief.trim());
    setBuiltSelection(selection);
    setMessage("");
  }

  function edit(id: string, patch: Partial<Concept>) {
    setDrafts(items => items.map(item => item.id === id ? {...item, ...patch} : item));
    setMessage("");
  }

  function text(item: Concept) {
    return [item.prompt.trim(), item.title.trim(), item.headline.trim() && t("Headline: ","العنوان: ") + item.headline.trim()].filter(Boolean).join("\n");
  }

  function design(item: Concept) {
    return campaignDesign(kit,media.logo,locale,artwork(media,item.offset),item);
  }

  async function openCanvas(item: Concept) {
    setBusy(true);
    try {
      const copy={...design(item),id:crypto.randomUUID()};
      await saveDesigns(scope,[copy]);
      router.push(href(locale,"canvas",{design:copy.id}));
    } catch { setMessage(t("Local storage unavailable.","التخزين المحلي غير متاح.")); }
    finally {setBusy(false);}
  }

  async function save(items: Concept[]) {
    if (!target || !canSave || !items.length || items.some(item => !item.prompt.trim())) return;
    setBusy(true);
    setMessage("");
    const records = items.map(item => ({
      id:item.draftId, kind:"Image" as const, model:engine.label, prompt:text(item), ratio:item.ratio,
    }));
    let saved = 0;
    try {
      if (cloud.data) {
        for (const draft of records) {
          await cloud.change({...draft, action:"save-draft", projectId:target.id, draftId:draft.id});
          saved++;
        }
        await cloud.reload();
      } else {
        let found = false;
        const ok = setProjects(list => list.map(project => {
          if (project.id !== target.id) return project;
          found = true;
          const retained = project.drafts.filter(draft => !records.some(record => record.id === draft.id));
          return {...project,drafts:[...retained,...records]};
        }));
        if (!ok || !found) throw new Error("draft_failed");
      }
      try { await saveDesigns(scope,items.map(design)); }
      catch {
        setMessage(t("Project drafts saved, but local layouts could not be stored.","حُفظت المسودات وتعذّر حفظ التصاميم محليًا."));
        return;
      }
      setMessage(t(`Saved ${records.length} ${records.length === 1 ? "draft" : "drafts"} to ${target.name}.`, `تم حفظ ${records.length} مسودة في ${target.name}.`));
    } catch {
      setMessage(t(`Saved ${saved} of ${records.length}. Retry to finish.`, `تم حفظ ${saved} من ${records.length}. أعد المحاولة لإكمال الحفظ.`));
    } finally { setBusy(false); }
  }

  async function copy(item: Concept) {
    try {
      await navigator.clipboard.writeText(text(item));
      setCopied(item.id);
      window.setTimeout(() => setCopied(""), 1600);
    } catch { setMessage(t("Clipboard unavailable.","الحافظة غير متاحة.")); }
  }

  return <div className="identity" style={brandStyle(kit)}>
    <header className="id-heading">
      <div><h1>{t("Campaign generator","مولّد الحملات")}</h1>
        <small>{t("Local layouts with sample artwork. No AI runs or credit charges.","تصاميم محلية بصور توضيحية. لا توليد أو خصم رصيد.")}</small>
      </div>
      <Link className="id-kit-link" href={href(locale,"brand")}><Signature kit={kit} media={media} locale={locale}/><ArrowUpRight size={16}/></Link>
    </header>
    {!ready && mode !== "loading" && <p className="notice">{t("Save your brand name and audience to build a campaign.","احفظ اسم العلامة والجمهور لبناء الحملة.")} <Link className="inline-link" href={href(locale,"brand")}>{t("Open brand kit","افتح هوية العلامة")}</Link></p>}
    <div className="id-desk">
      <form className="id-controls" onSubmit={generate}>
        <label>{t("Brief","الفكرة")}<textarea value={brief} rows={4} dir="auto" required maxLength={600}
          placeholder={t("Introduce a new fragrance collection at dusk…","أطلق مجموعة عطور جديدة عند الغروب…")}
          onChange={e => {setBrief(e.target.value);setMessage("");}}/></label>
        <fieldset><legend>{t("Placements","المقاسات")}</legend>
          <div className="id-platforms">
            {platforms.map(platform => <label key={platform.id}>
              <input type="checkbox" checked={chosen.includes(platform.id)} onChange={() => {
                setChosen(list => list.includes(platform.id) ? list.filter(id => id !== platform.id) : [...list,platform.id]);
                setMessage("");
              }}/>
              <i style={{aspectRatio:platform.ratio.replace(":","/")}}/>
              <span>{t(platform.name[0], platform.name[1])}<small dir="ltr">{platform.ratio}</small></span>
              <Check size={14}/>
            </label>)}
          </div>
        </fieldset>
        <div className="form-row">
          <label>{t("Concepts","عدد الأفكار")}<select value={concepts} onChange={e => {setConcepts(Number(e.target.value));setMessage("");}}>
            {[1,2,3,4].map(n => <option key={n}>{n}</option>)}</select></label>
          <label>{t("Save drafts to","حفظ المسودات في")}<select value={target?.id ?? ""} disabled={!projects.length} onChange={e => {setProjectId(e.target.value);setMessage("");}}>
            {!projects.length && <option value="">{t("No project yet","لا يوجد مشروع")}</option>}
            {projects.map(project => <option key={project.id} value={project.id}>{project.name}</option>)}
          </select></label>
        </div>
        <div className="id-line"><small>{engine.label} · {total} × {unit}</small>
          <strong className="id-cost" aria-live="polite">{total*unit} {t("credits estimated","رصيد تقديري")}</strong></div>
        <button className="button primary" disabled={!ready || !chosen.length || !brief.trim() || busy}><Layers3 size={16}/>{t("Build campaign","ابنِ الحملة")}</button>
        {!projects.length && <Link className="inline-link" href={href(locale,"projects")}>{t("Create a project to save drafts","أنشئ مشروعًا لحفظ المسودات")}</Link>}
      </form>
      <div className="id-board">
        <div className="id-line"><h2>{t("Placement preview","معاينة المقاسات")}</h2><small>{selected.length} × {concepts} · {total} {t("drafts","مسودة")}</small></div>
        <div className="id-placements">
          {selected.map(platform => {
            const item = current && drafts.find(d => d.platform === platform.id);
            return <figure key={platform.id}>
              <div><Composition kit={kit} media={media} locale={locale} ratio={platform.ratio}
                headline={item ? item.headline : brief} offset={item ? item.offset : 0} layout={item ? item.layout : 0}/></div>
              <figcaption>{t(platform.name[0], platform.name[1])}<small dir="ltr">{platform.size} · {platform.ratio}</small></figcaption>
            </figure>;
          })}
        </div>
        {!chosen.length && <p>{t("Choose a placement to preview.","اختر مقاسًا للمعاينة.")}</p>}
        <small>{t("First concept per placement. The estimate assumes one image per draft.","الفكرة الأولى لكل مقاس. التقدير لصورة واحدة لكل مسودة.")}</small>
        {drafts.length > 0 && !current && <p className="notice">{t("Rebuild to apply changes. A new brief replaces unsaved concepts.","أعد بناء الحملة لتطبيق التغييرات. الفكرة الجديدة تستبدل التصاميم غير المحفوظة.")}</p>}
      </div>
    </div>

    {current && <section className="section">
      <div className="id-line"><h2>{t("Campaign drafts","مسودات الحملة")}</h2>
        <button className="button primary" disabled={!canSave || drafts.some(d=>!d.prompt.trim())} onClick={() => void save(drafts)}><Save size={16}/>{t("Save campaign","حفظ الحملة")}</button>
      </div>
      <p className="fine-print">{t("Projects store image prompts, concepts, headlines and ratios. Editable layouts are saved in Canvas on this browser.","تُحفظ أوصاف الصور والأفكار والعناوين والمقاسات في المشروع. تُحفظ التصاميم القابلة للتعديل في لوحة التصميم على هذا المتصفح.")}</p>
      {message && <p role="status" className="id-message">{message}</p>}
      <div className="id-cards">
        {drafts.map(item => <article key={item.id} className="campaign-card">
          <div className="id-line"><strong>{t(...item.name)}</strong><small dir="ltr">{item.size} · {item.ratio}</small></div>
          <div className="id-frame"><Composition kit={kit} media={media} locale={locale} ratio={item.ratio} headline={item.headline} layout={item.layout} offset={item.offset}/></div>
          <div className="id-line">
            <button className="id-upload" onClick={() => edit(item.id,{layout:(item.layout+1)%3})}><LayoutTemplate size={15}/>{t("Change layout","تغيير التخطيط")}</button>
            <button className="id-upload" onClick={() => edit(item.id,{offset:(item.offset+1)%(samples.length+media.references.length)})}><ImagePlus size={15}/>{t("Next visual","الصورة التالية")}</button>
          </div>
          <label>{t("Concept","التوجه")}<input maxLength={80} dir="auto" value={item.title} onChange={e => edit(item.id,{title:e.target.value})}/></label>
          <label>{t("Headline","العنوان")}<input maxLength={100} dir="auto" value={item.headline} onChange={e => edit(item.id,{headline:e.target.value})}/></label>
          <label>{t("Prompt","البرومبت")}<textarea dir="auto" rows={4} maxLength={3700} value={item.prompt} onChange={e => edit(item.id,{prompt:e.target.value})}/></label>
          <button className="button secondary" disabled={busy} onClick={()=>void openCanvas(item)}>{t("Open in Canvas","افتح في لوحة التصميم")}<ArrowUpRight size={15}/></button>
          <div className="card-actions">
            <button className="id-icon" aria-label={t("Copy","انسخ")} onClick={() => void copy(item)}>{copied===item.id ? <Check size={16}/> : <Copy size={16}/>}</button>
            <button className="button secondary" disabled={!canSave || !item.prompt.trim()} onClick={() => void save([item])}>{t("Save as draft","احفظ كمسودة")}</button>
            <button className="button primary" disabled={!item.prompt.trim()} onClick={() => router.push(imageDraft(scope,locale,text(item),item.ratio,target?.id))}>{t("Open studio","افتح الاستوديو")}<ArrowUpRight size={15}/></button>
          </div>
        </article>)}
      </div>
    </section>}
  </div>;
}
