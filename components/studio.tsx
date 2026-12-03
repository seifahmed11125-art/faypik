"use client";

import { Box, Clapperboard, FileText, Search, Sparkles } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { href, pick, type Locale } from "../lib/routes";
import catalogue from "../model-catalog.json";
import { useProjects, type Draft } from "../lib/local-store";
import { PageHeading } from "./shell";

type Kind = Draft["kind"];

export function Models({ locale }: { locale: Locale }) {
  const t = (en: string, ar: string) => pick(locale, en, ar);
  const [search, setSearch] = useState("");
  const [kind, setKind] = useState("All");
  const models = catalogue.filter((model) => (kind === "All" || kind === model.kind)
    && `${model.name} ${model.developer}`.toLowerCase().includes(search.trim().toLowerCase()));
  return (
    <>
      <PageHeading title={t("Model Hub", "دليل النماذج")} description={t("Browse candidate image and video models from the original catalogue.", "تصفّح نماذج الصور والفيديو المرشحة من الدليل الأصلي.")} />
      <p className="notice">{t("Catalogue preview. Availability, usage rights and pricing still need provider verification.", "هذه معاينة للدليل. توافر النماذج وحقوق استخدامها وأسعارها تحتاج إلى تحقق من المزودين.")}</p>
      <div className="toolbar">
        <div className="filters" aria-label={t("Model type", "نوع النموذج")}>
          {([["All", "الكل"], ["Image", "صور"], ["Video", "فيديو"]] as const).map(([value, ar]) => <button type="button" key={value} aria-pressed={kind === value} onClick={() => setKind(value)}>{t(value, ar)}</button>)}
        </div>
        <div className="searchbar"><Search size={18} /><input type="search" value={search} onChange={(event) => setSearch(event.target.value)} aria-label={t("Search models", "البحث عن النماذج")} placeholder={t("Search models or providers", "ابحث عن نموذج أو مزود")} /></div>
      </div>
      <div className="card-grid">
        {models.map((model) => <article className="panel model-card" key={model.name}>
          <span className="tool-icon"><Box size={20} /></span>
          <small>{model.developer} · {model.kind === "Image" ? t("Image", "صور") : t("Video", "فيديو")}</small>
          <h2>{model.name}</h2>
          {locale === "en" && <p>{model.useCase}</p>}
          <div className="card-actions">
            <Link className="button secondary" href={href(locale, model.kind === "Image" ? "image" : "video", { model: model.name })}>{t("Open in studio", "افتح في الاستوديو")}</Link>
            <a className="text-link" href={model.documentation} target="_blank" rel="noreferrer">{t("Provider docs", "وثائق المزود")}</a>
          </div>
        </article>)}
      </div>
      {models.length === 0 && <p className="empty" role="status">{t("No matching models.", "لا توجد نماذج مطابقة.")}</p>}
    </>
  );
}

export function Studio({ locale, kind }: { locale: Locale; kind: Kind }) {
  const query = useSearchParams();
  const [projects] = useProjects();
  const projectId = query.get("project") ?? "";
  const draftId = query.get("draft");
  const draft = projects.find((project) => project.id === projectId)?.drafts.find((item) => item.id === draftId && item.kind === kind);
  const requestedModel = query.get("model");
  return <StudioForm key={JSON.stringify([kind, projectId, draftId, draft?.id, requestedModel])}
    locale={locale} kind={kind} initial={draft} requestedModel={requestedModel} initialProject={projectId} missing={Boolean(draftId && !draft)} />;
}

function StudioForm({ locale, kind, initial, initialProject, requestedModel, missing }: {
  locale: Locale;
  kind: Kind;
  initial?: Draft;
  initialProject: string;
  requestedModel: string | null;
  missing: boolean;
}) {
  const [projects, setProjects] = useProjects();
  const models = catalogue.filter((model) => model.kind === kind);
  const [summary, setSummary] = useState<Draft | undefined>(initial);
  const [projectId, setProjectId] = useState(initialProject);
  const [savedId, setSavedId] = useState(initial ? { project: initialProject, draft: initial.id } : undefined);
  const [feedback, setFeedback] = useState("");
  const video = kind === "Video";
  const t = (en: string, ar: string) => pick(locale, en, ar);
  const defaultModel = models.find((model) => model.name === (initial?.model ?? requestedModel))?.name ?? models[0].name;

  function review(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const prompt = String(data.get("prompt") ?? "").trim();
    const promptField = form.elements.namedItem("prompt") as HTMLTextAreaElement;
    if (!prompt) {
      promptField.setCustomValidity(t("Enter a prompt.", "أدخل وصفًا."));
      promptField.reportValidity();
      return;
    }
    const file = data.get("reference");
    setSummary({
      id: summary?.id ?? crypto.randomUUID(),
      kind,
      model: String(data.get("model")),
      prompt,
      ratio: String(data.get("ratio")),
      seconds: video ? String(data.get("seconds")) : undefined,
      reference: file instanceof File && file.name ? file.name : initial?.reference,
    });
    setFeedback("");
  }

  function save() {
    if (!summary || !projects.some((project) => project.id === projectId)) return;
    const draft = { ...summary, id: savedId?.project === projectId ? savedId.draft : crypto.randomUUID() };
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
      <PageHeading title={video ? t("Video Studio", "استوديو الفيديو") : t("Image Studio", "استوديو الصور")}
        description={t("Prepare a prompt, choose your settings and save a draft to a project.", "جهّز الوصف، واختر الإعدادات، واحفظ مسودة في مشروع.")} />
      <p className="notice">{t("Draft workspace. Review and save drafts here. Generation runs separately in the beta.", "مساحة للمسودات. راجع واحفظ المسودات هنا. التوليد في القسم التجريبي.")}</p>
      <Link className="button secondary studio-beta" href={href(locale, "generate", { model: video ? "wan-22" : "flux-schnell" })}>
        {t("Open generation beta", "افتح التوليد التجريبي")}
      </Link>
      {missing && <p className="notice" role="status">{t("This draft is unavailable in this browser.", "هذه المسودة غير متاحة في هذا المتصفح.")}</p>}
      <div className="studio-grid">
        <form className="panel form-stack" onSubmit={review} onChange={() => { setSummary(undefined); setFeedback(""); }}>
          <label>{t("Model", "النموذج")}<select name="model" defaultValue={defaultModel}>{models.map((model) => <option key={model.name}>{model.name}</option>)}</select></label>
          <label>{t("Prompt", "الوصف")}<textarea name="prompt" required maxLength={4000} rows={6} defaultValue={initial?.prompt}
            onInput={(event) => event.currentTarget.setCustomValidity("")}
            placeholder={t("Describe the subject, lighting, style and composition…", "صِف الموضوع والإضاءة والأسلوب والتكوين…")} /></label>
          <div className="form-row">
            <label>{t("Aspect ratio", "نسبة الأبعاد")}<select name="ratio" defaultValue={initial?.ratio ?? (video ? "16:9" : "1:1")}>
              {["1:1", "16:9", "9:16", "4:5"].map((ratio) => <option key={ratio} value={ratio}>{ratio}</option>)}</select></label>
            {video && <label>{t("Duration", "المدة")}<select name="seconds" defaultValue={initial?.seconds ?? "5"}>{["5", "10"].map((seconds) => <option key={seconds} value={seconds}>{seconds} {t("seconds", "ثوانٍ")}</option>)}</select></label>}
          </div>
          <label>{t("Reference filename", "اسم الملف المرجعي")}<input type="file" name="reference" accept="image/*" /><small>{t("Only the filename is saved.", "يُحفظ اسم الملف فقط.")}</small></label>
          <button className="button primary" type="submit"><FileText size={16} />{t("Review draft", "راجع المسودة")}</button>
        </form>
        <section className={`canvas ${summary ? "canvas-filled" : ""}`} aria-live="polite" aria-atomic="false">
          {summary ? <>
            <h2>{t("Draft review", "مراجعة المسودة")}</h2>
            <p>{[summary.model, summary.ratio, summary.seconds && `${summary.seconds} ${t("sec", "ث")}`, summary.reference].filter(Boolean).join(" · ")}</p>
            <p className="prompt-output" dir="auto">{summary.prompt}</p>
            {projects.length ? <div className="form-stack">
              <label>{t("Project", "المشروع")}<select value={projectId} onChange={(event) => { setProjectId(event.target.value); setFeedback(""); }}>
                <option value="">{t("Select a project", "اختر مشروعًا")}</option>
                {projects.map((project) => <option value={project.id} key={project.id}>{project.name}</option>)}
              </select></label>
              <button type="button" className="button secondary" disabled={!projects.some((project) => project.id === projectId)} onClick={save}>{t("Save draft", "احفظ المسودة")}</button>
            </div> : <Link className="button secondary" href={href(locale, "projects")}>{t("Create a project first", "أنشئ مشروعًا أولًا")}</Link>}
            {feedback && <p role="status">{feedback}</p>}
          </> : <div><span className="canvas-icon">{video ? <Clapperboard /> : <Sparkles />}</span><h2>{t("Draft preview", "معاينة المسودة")}</h2><p>{t("Review your settings here before saving them.", "راجع إعداداتك هنا قبل حفظها.")}</p></div>}
        </section>
      </div>
    </>
  );
}
