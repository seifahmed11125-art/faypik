"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { href, pick, type Locale } from "../lib/routes";
import { CreativeStudio } from "./creative-studio";
import { useProjects, type Draft } from "../lib/local-store";
import { Generation } from "./generation";
import { useCloudWorkspace } from "./cloud-workspace";
import { Image as Photo, Video } from "lucide-react";

export { Models } from "./model-hub";

type Kind = Draft["kind"];
const reviewOnly = process.env.NEXT_PUBLIC_FAYPIK_REVIEW_ONLY === "true";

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
    <div className="creative-heading"><h1>{kind === "Video" ? <Video/> : <Photo/>}{kind === "Video" ? t("Video Studio", "استوديو الفيديو") : t("Image Studio", "استوديو الصور")}</h1>
    <div className="card-actions">
      <Link className={`button ${draftView ? "secondary" : "primary"}`} href={href(locale, route, {
        ...(projectId ? { project: projectId } : {}), ...(requestedModel ? { model: requestedModel } : {}), view: "generate",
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
  const [generationDraft, setGenerationDraft] = useState<{ model:string; prompt: string; ratio: string; projectId: string }>();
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
        await cloud.change({ kind: draft.kind, model: draft.model, prompt: draft.prompt, ratio: draft.ratio, seconds: draft.seconds, reference: draft.reference, action: "save-draft", projectId, draftId: draft.id });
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
            <p>{[summary.model, summary.ratio, summary.resolution, summary.seconds && `${summary.seconds} ${t("sec", "ث")}`, summary.reference].filter(Boolean).join(" · ")}</p>
            <p className="prompt-output" dir="auto">{summary.prompt}</p>
            {!preview && summary.prompt.length <= 1800 && <button className="button secondary" type="button"
              onClick={() => setGenerationDraft({ model:summary.model, prompt: summary.prompt, ratio: summary.ratio, projectId })}>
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
