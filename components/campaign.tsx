"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Copy, Layers3, Sparkles } from "lucide-react";
import { buildCampaign, platforms, type Campaign, type CampaignDraft, type PlatformId } from "../lib/campaign";
import { isBrandKitReady } from "../lib/brand-kit";
import { useProjects } from "../lib/local-store";
import { href, pick, type Locale } from "../lib/routes";
import { useBrandKit } from "./brand-store";
import { changeWorkspace, useCloudWorkspace } from "./cloud-workspace";
import { PageHeading } from "./shell";

export function CampaignPage({ locale }: { locale: Locale }) {
  const t = (en: string, ar: string) => pick(locale, en, ar);
  const { kit } = useBrandKit();
  const cloud = useCloudWorkspace();
  const [localProjects, setProjects] = useProjects();
  const projects = cloud.data?.projects.filter((project) => !project.archived) ?? localProjects;
  const [brief, setBrief] = useState("");
  const [chosen, setChosen] = useState<PlatformId[]>(["ig-feed", "ig-story"]);
  const [concepts, setConcepts] = useState(2);
  const [plan, setPlan] = useState<Campaign>();
  const [projectId, setProjectId] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState("");

  const ready = isBrandKitReady(kit);
  const targetProject = projects.some((project) => project.id === projectId) ? projectId : projects[0]?.id ?? "";

  function toggle(id: PlatformId) {
    setChosen((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
    setPlan(undefined);
  }

  function generate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    try {
      setPlan(buildCampaign({ brief, kit, platformIds: chosen, concepts }));
    } catch (error) {
      setMessage(String(error instanceof Error ? error.message : "campaign_failed"));
    }
  }

  async function saveDraft(concept: CampaignDraft) {
    if (!targetProject) return;
    setBusy(true);
    setMessage("");
    const draft = {
      id: crypto.randomUUID(), kind: "Image" as const, model: "FLUX.1 Schnell",
      prompt: concept.prompt, ratio: concept.ratio,
    };
    try {
      if (cloud.data) {
        await changeWorkspace({ ...draft, action: "save-draft", projectId: targetProject, draftId: draft.id });
        await cloud.reload();
      } else {
        const added = setProjects((current) => current.map((project) => project.id === targetProject
          ? { ...project, drafts: [...project.drafts, draft] } : project));
        if (!added) throw new Error("draft_failed");
      }
      setMessage(t("Concept saved as a studio draft.", "الفكرة اتحفظت كمسودة في الاستوديو."));
    } catch {
      setMessage(t("The draft could not be saved.", "تعذّر حفظ المسودة."));
    } finally { setBusy(false); }
  }

  async function copyPrompt(id: string, prompt: string) {
    try {
      await navigator.clipboard.writeText(prompt);
      setCopied(id);
      window.setTimeout(() => setCopied(""), 1600);
    } catch { setCopied(""); }
  }

  return (
    <>
      <PageHeading title={t("Campaign generator", "مولّد الحملات")}
        description={t("Turn one brief into a consistent set of prompt drafts for every placement. Images are generated separately, at a published price.", "حوّل فكرة واحدة إلى مجموعة برومبتات متناسقة لكل مقاس. توليد الصور يتم بشكل منفصل بسعر معلن.")} />

      {!ready && <p className="notice">{t("Add a brand name and audience first — the generator uses them in every prompt.", "أضف اسم العلامة والجمهور أولًا، لأن المولّد يستخدمهم في كل برومبت.")} <Link className="inline-link" href={href(locale, "brand")}>{t("Open brand kit", "افتح هوية العلامة")}</Link></p>}

      <form className="panel form-stack" onSubmit={generate}>
        <label>{t("Brief", "الفكرة")}<textarea value={brief} rows={3} maxLength={600} required
          placeholder={t("e.g. Ramadan gifting set for a home fragrance brand", "مثلًا: مجموعة هدايا رمضان لعلامة عطور منزلية")}
          onChange={(event) => { setBrief(event.target.value); setPlan(undefined); }} /></label>
        <fieldset className="form-stack">
          <legend>{t("Placements", "المقاسات")}</legend>
          <div className="campaign-platforms">
            {platforms.map((platform) => <label className="check-label" key={platform.id}>
              <input type="checkbox" checked={chosen.includes(platform.id)} onChange={() => toggle(platform.id)} />
              <span>{t(platform.name[0], platform.name[1])} <small>{platform.size} · {platform.ratio}</small></span>
            </label>)}
          </div>
        </fieldset>
        <div className="form-row">
          <label>{t("Concepts", "عدد الأفكار")}<select value={concepts} onChange={(event) => { setConcepts(Number(event.target.value)); setPlan(undefined); }}>
            {[1, 2, 3, 4].map((value) => <option key={value} value={value}>{value}</option>)}
          </select></label>
          <label>{t("Save drafts to", "حفظ المسودات في")}<select value={targetProject} onChange={(event) => setProjectId(event.target.value)} disabled={!projects.length}>
            {projects.length ? projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)
              : <option value="">{t("No project yet", "مفيش مشروع بعد")}</option>}
          </select></label>
        </div>
        <button className="button primary" disabled={!ready || !chosen.length}><Layers3 size={16} />{t("Build campaign", "ابنِ الحملة")}</button>
        {!projects.length && <small>{t("Create a project first to save drafts.", "أنشئ مشروعًا أولًا لحفظ المسودات.")} <Link className="inline-link" href={href(locale, "projects")}>{t("Projects", "المشاريع")}</Link></small>}
        {message && <p role="status">{message}</p>}
      </form>

      {plan && <section className="section">
        <div className="section-heading"><h2>{t("Campaign drafts", "مسودات الحملة")}</h2><span className="badge">{plan.drafts.length} {t("drafts", "مسودة")}</span></div>
        <div className="campaign-grid">
          {plan.drafts.map((concept) => <article className="panel campaign-card" key={concept.id}>
            <small>{t(concept.name[0], concept.name[1])} · {concept.size} · {concept.ratio}</small>
            <h3 dir="auto">{concept.headline}</h3>
            <p className="campaign-formats"><span>{t(concept.angle[0], concept.angle[1])}</span><span>{t("Independent draft", "مسودة مستقلة")}</span></p>
            <textarea readOnly rows={5} value={concept.prompt} aria-label={t("Prompt", "البرومبت")} />
            <div className="card-actions">
              <button className="button secondary" type="button" onClick={() => void copyPrompt(concept.id, concept.prompt)}>
                <Copy size={15} />{copied === concept.id ? t("Copied", "تم النسخ") : t("Copy", "انسخ")}
              </button>
              <button className="button secondary" type="button" disabled={busy || !targetProject} onClick={() => void saveDraft(concept)}>
                <Sparkles size={15} />{t("Save as draft", "احفظ كمسودة")}
              </button>
              <Link className="text-link" href={href(locale, "image", { model: "FLUX.1 Schnell", view: "draft" })}>{t("Open studio", "افتح الاستوديو")}</Link>
            </div>
          </article>)}
        </div>
        <p className="fine-print">{t("These are prompt drafts, not generated images. Each run shows its credit price before you confirm it.", "دي مسودات برومبت، مش صور مولّدة. كل تشغيل يعرض سعر الرصيد قبل التأكيد.")}</p>
      </section>}
    </>
  );
}
