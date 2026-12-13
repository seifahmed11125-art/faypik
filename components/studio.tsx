"use client";

import { Box, Search } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { href, pick, type Locale } from "../lib/routes";
import { allModels, statusLabel, type ModelEntry } from "../lib/models";
import { CreativeStudio } from "./creative-studio";
import { useProjects, type Draft } from "../lib/local-store";
import { Generation } from "./generation";
import { SmartModelSelector } from "./model-selector";
import { changeWorkspace, useCloudWorkspace } from "./cloud-workspace";
import { PageHeading } from "./shell";

type Kind = Draft["kind"];
const reviewOnly = process.env.NEXT_PUBLIC_FAYPIK_REVIEW_ONLY === "true";

export function Models({ locale }: { locale: Locale }) {
  const t = (en: string, ar: string) => pick(locale, en, ar);
  const [search, setSearch] = useState("");
  const [kind, setKind] = useState("All");
  const [scope, setScope] = useState<"available" | "all">("available");
  const visible = allModels.filter((model) => (scope === "all" || model.status === "available")
    && (kind === "All" || kind === model.kind)
    && `${model.name} ${model.developer}`.toLowerCase().includes(search.trim().toLowerCase()));
  return (
    <>
      <PageHeading title={t("Model Hub", "دليل النماذج")}
        description={t("Use the models that are connected today, and see what is coming next without guessing.", "استخدم النماذج المتصلة فعليًا، وشوف القادم بدون تخمين.")} />
      <p className="notice">{t("Only models marked “Available now” can generate. Everything else is a documented candidate awaiting provider verification, rights and pricing.", "النماذج المعلّمة «متاح الآن» فقط هي اللي بتولّد. الباقي دليل مرشحين في انتظار التحقق من المزود والحقوق والتسعير.")}</p>
      <SmartModelSelector locale={locale} />
      <div className="toolbar">
        <div className="filters" aria-label={t("Model availability", "توافر النماذج")}>
          {([["available", "Available", "متاح"], ["all", "All models", "كل النماذج"]] as const).map(([value, en, ar]) =>
            <button type="button" key={value} aria-pressed={scope === value} onClick={() => setScope(value)}>{t(en, ar)}</button>)}
        </div>
        <div className="filters" aria-label={t("Model type", "نوع النموذج")}>
          {([["All", "الكل"], ["Image", "صور"], ["Video", "فيديو"]] as const).map(([value, ar]) => <button type="button" key={value} aria-pressed={kind === value} onClick={() => setKind(value)}>{t(value, ar)}</button>)}
        </div>
        <div className="searchbar"><Search size={18} /><input type="search" value={search} onChange={(event) => setSearch(event.target.value)} aria-label={t("Search models", "البحث عن النماذج")} placeholder={t("Search models or providers", "ابحث عن نموذج أو مزود")} /></div>
      </div>
      <div className="card-grid">
        {visible.map((model: ModelEntry) => <article className="panel model-card" key={model.key}>
          <span className="tool-icon"><Box size={20} /></span>
          <small>{model.developer} · {model.kind === "Image" ? t("Image", "صور") : t("Video", "فيديو")}</small>
          <h2>{model.name}</h2>
          <p className="model-status" data-status={model.status}>{statusLabel(model.status, locale)}</p>
          {locale === "en" && <p>{model.usage}</p>}
          <div className="card-actions">
            {model.status === "available"
              ? <Link className="button secondary" href={href(locale, model.kind === "Image" ? "image" : "video", { model: model.name, view: "draft" })}>{t("Open in studio", "افتح في الاستوديو")}</Link>
              : <button className="button secondary" type="button" disabled>{t("Not available yet", "غير متاح بعد")}</button>}
            <a className="text-link" href={model.docs} target="_blank" rel="noreferrer">{t("Provider docs", "وثائق المزود")}</a>
          </div>
        </article>)}
      </div>
      {visible.length === 0 && <p className="empty" role="status">{t("No matching models.", "لا توجد نماذج مطابقة.")}</p>}
      {scope === "available" && <p className="notice">{t("More models are connected in later milestones. Each one is enabled only after its rights, cost and output quality are verified.", "موديلات إضافية هتتصل في مراحل لاحقة. كل موديل يتفعّل بعد التحقق من حقوقه وتكلفته وجودة مخرجاته.")}</p>}
    </>
  );
}

export function Studio({ locale, kind }: { locale: Locale; kind: Kind }) {
  const query = useSearchParams();
  const t = (en: string, ar: string) => pick(locale, en, ar);
  const route = kind === "Image" ? "image" : "video";
  const defaultLabel = kind === "Image" ? "FLUX.1 Schnell" : "Wan 2.2";
  const requestedModel = query.get("model");
  const projectId = query.get("project") ?? "";
  const draftId = query.get("draft");
  const draftView = query.get("view") === "draft" || Boolean(draftId)
    || (query.get("view") !== "generate" && Boolean(requestedModel && requestedModel !== defaultLabel));
  const params = Object.fromEntries(query);
  return <>
    <div className="creative-heading"><PageHeading title={kind === "Video" ? t("Video Studio", "استوديو الفيديو") : t("Image Studio", "استوديو الصور")}
      description={t("Compose a scene and save it to a project.", "صمّم مشهدك واحفظه في مشروع.")} />
    <div className="card-actions">
      <Link className={`button ${draftView ? "secondary" : "primary"}`} href={href(locale, route, {
        ...(projectId ? { project: projectId } : {}), view: "generate",
      })} aria-current={!draftView ? "page" : undefined}>{t("Generate", "توليد")}</Link>
      <Link className={`button ${draftView ? "primary" : "secondary"}`} href={href(locale, route, { ...params, view: "draft" })}
        aria-current={draftView ? "page" : undefined}>{t("Drafts", "المسودات")}</Link>
    </div>
    </div>
    {draftView ? <StudioDraft key={JSON.stringify([kind, projectId, draftId, requestedModel])}
      kind={kind} locale={locale} projectId={projectId} draftId={draftId} requestedModel={requestedModel} />
      : <Generation locale={locale} studio={kind}>
          <StudioDraft key={JSON.stringify([kind, projectId, requestedModel])} kind={kind} locale={locale}
            projectId={projectId} draftId={null} requestedModel={requestedModel} preview />
        </Generation>}
  </>;
}

function StudioDraft({ locale, kind, projectId, draftId, requestedModel, preview }: {
  locale: Locale; kind: Kind; projectId: string; preview?: boolean; draftId: string | null; requestedModel: string | null;
}) {
  const [localProjects] = useProjects();
  const cloud = useCloudWorkspace();
  const remote = cloud.data?.projects.find((item) => item.id === projectId);
  const local = localProjects.find((item) => item.id === projectId);
  const draft = (remote ?? local)?.drafts.find((item) => item.id === draftId && item.kind === kind);
  if (draftId && cloud.loading && !local) return <p role="status">{pick(locale, "Loading draft…", "بنحمّل المسودة…")}</p>;
  return <StudioForm key={draft?.id} locale={locale} kind={kind} preview={preview} initial={draft} initialProject={projectId}
    requestedModel={requestedModel} missing={Boolean(draftId && !draft)} cloud={cloud} />;
}

function StudioForm({ locale, kind, initial, initialProject, requestedModel, missing, cloud, preview }: {
  locale: Locale;
  kind: Kind;
  preview?: boolean;
  initial?: Draft;
  initialProject: string;
  requestedModel: string | null;
  missing: boolean;
  cloud: ReturnType<typeof useCloudWorkspace>;
}) {
  const [localProjects, setProjects] = useProjects();
  const projects = cloud.data?.projects.filter((item) => !item.archived) ?? localProjects;
  const [saving, setSaving] = useState(false);
  const [generationDraft, setGenerationDraft] = useState<{ prompt: string; ratio: string; projectId: string }>();
  const [summary, setSummary] = useState<Draft | undefined>(initial);
  const [projectId, setProjectId] = useState(initialProject);
  const [savedId, setSavedId] = useState(initial ? { project: initialProject, draft: initial.id } : undefined);
  const [feedback, setFeedback] = useState("");
  const t = (en: string, ar: string) => pick(locale, en, ar);
  async function save() {
    if (!summary || saving || !projects.some((project) => project.id === projectId)) return;
    const draft = { ...summary, id: savedId?.project === projectId ? savedId.draft : crypto.randomUUID() };
    if (cloud.data) {
      setSaving(true);
      try {
        await changeWorkspace({ kind: draft.kind, model: draft.model, prompt: draft.prompt, ratio: draft.ratio, seconds: draft.seconds, reference: draft.reference, action: "save-draft", projectId, draftId: draft.id });
        setSavedId({ project: projectId, draft: draft.id });
        setFeedback(t("Draft saved to project.", "تم حفظ المسودة في المشروع."));
      } catch { setFeedback(t("Draft could not be saved.", "تعذّر حفظ المسودة.")); }
      finally { setSaving(false); }
      return;
    }
    let added = false;
    const success = setProjects((current) => current.map((project) => {
      if (project.id !== projectId) return project;
      added = true;
      return { ...project, drafts: [...project.drafts.filter((item) => item.id !== draft.id), draft] };
    }));
    if (success && added) setSavedId({ project: projectId, draft: draft.id });
    setFeedback(success && added ? t("Draft saved to project.", "تم حفظ المسودة في المشروع.") : t("Draft could not be saved.", "تعذّر حفظ المسودة."));
  }

  return (
    <>
      {cloud.error && !reviewOnly && <p role="alert">{t("Could not load your cloud workspace.", "تعذّر تحميل مساحة العمل السحابية.")}</p>}
      {missing && <p className="notice" role="status">{t("This draft is unavailable in this browser.", "هذه المسودة غير متاحة في هذا المتصفح.")}</p>}
      <CreativeStudio locale={locale} kind={kind} initial={initial} requestedModel={requestedModel}
        onEdit={() => { setSummary(undefined); setFeedback(""); setGenerationDraft(undefined); }}
        onReview={draft => { setSummary(draft); setFeedback(""); }}>
        {summary && <section className="creative-review">
            <h2>{t("Draft review", "مراجعة المسودة")}</h2>
            <p>{[summary.model, summary.ratio, summary.seconds && `${summary.seconds} ${t("sec", "ث")}`, summary.reference].filter(Boolean).join(" · ")}</p>
            <p className="prompt-output" dir="auto">{summary.prompt}</p>
            {!preview && summary.prompt.length <= 1800 && <button className="button secondary" type="button"
              onClick={() => setGenerationDraft({ prompt: summary.prompt, ratio: summary.ratio, projectId })}>
              {t("Use prompt in generator", "استخدم الوصف في التوليد")}
            </button>}
            <small>{cloud.data ? t("Account draft · advanced controls stay in this session.", "مسودة الحساب · الإعدادات المتقدمة لهذه الجلسة فقط.")
              : t("Drafts are saved on this browser.", "المسودات تُحفظ في هذا المتصفح.")}</small>
            {projects.length ? <div className="form-stack">
              <label>{t("Project", "المشروع")}<select value={projectId} onChange={(event) => { setProjectId(event.target.value); setFeedback(""); }}>
                <option value="">{t("Select a project", "اختر مشروعًا")}</option>
                {projects.map((project) => <option value={project.id} key={project.id}>{project.name}</option>)}
              </select></label>
              <button type="button" className="button secondary" disabled={saving || cloud.loading || cloud.error || !projects.some((project) => project.id === projectId)} onClick={() => void save()}>{t("Save draft", "احفظ المسودة")}</button>
            </div> : <Link className="button secondary" href={href(locale, "projects")}>{t("Create a project first", "أنشئ مشروعًا أولًا")}</Link>}
            {feedback && <p role="status">{feedback}</p>}
        </section>}
      </CreativeStudio>
      {generationDraft && <section className="section">
        <h2>{t("Generate from draft", "ولّد من المسودة")}</h2>
        <Generation locale={locale} studio={kind} draft={generationDraft}><></></Generation>
      </section>}
    </>
  );
}
