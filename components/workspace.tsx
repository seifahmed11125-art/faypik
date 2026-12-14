"use client";

import { AudioLines, Folder, Plug } from "lucide-react";
import Link from "next/link";
import { ToolGallery } from "./tool-gallery";
import { useState, type FormEvent } from "react";
import { useProjects } from "../lib/local-store";
import { href, label, pick, type Locale } from "../lib/routes";

import { changeWorkspace, useCloudWorkspace } from "./cloud-workspace";
import { PageHeading } from "./shell";

export function Projects({ locale }: { locale: Locale }) {
  const [localProjects, setProjects] = useProjects();
  const cloud = useCloudWorkspace();
  const projects = cloud.data?.projects ?? localProjects;
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmDraft, setConfirmDraft] = useState<string>();
  const [rename, setRename] = useState<string>();
  const t = (en: string, ar: string) => pick(locale, en, ar);

  async function write(body: Record<string, unknown>) {
    setBusy(true);
    setMessage("");
    try {
      await changeWorkspace(body);
      await cloud.reload();
      return true;
    } catch {
      setMessage(t("Could not save the change.", "تعذّر حفظ التغيير."));
      return false;
    } finally { setBusy(false); }
  }

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const input = event.currentTarget.elements.namedItem("name") as HTMLInputElement;
    const name = input.value.trim();
    if (!name) {
      input.setCustomValidity(t("Enter a project name.", "أدخل اسم المشروع."));
      input.reportValidity();
      return;
    }
    const success = cloud.data ? await write({ action: "project", name })
      : setProjects((current) => [{ id: crypto.randomUUID(), name, drafts: [] }, ...current]);
    if (success) input.value = "";
    setMessage(success ? t("Project created.", "تم إنشاء المشروع.") : t("The project could not be saved.", "تعذّر حفظ المشروع."));
  }

  return (
    <>
      <PageHeading title={t("Projects", "المشاريع")} description={cloud.data ? t("Organize your cloud projects and studio drafts.", "رتّب مشاريع حسابك السحابية ومسودات الاستوديو.")
        : t("Organize studio drafts in projects saved on this browser.", "رتّب مسودات الاستوديو في مشاريع محفوظة على هذا المتصفح.")} />
      <form className="panel project-form" onSubmit={(event) => void create(event)}>
        <label>{t("Project name", "اسم المشروع")}<input name="name" maxLength={80} required placeholder={t("e.g. Summer campaign", "مثلًا حملة الصيف")} onInput={(event) => event.currentTarget.setCustomValidity("")} /></label>
        <button className="button primary" type="submit" disabled={busy || cloud.loading || cloud.error}>{t("Create project", "أنشئ مشروعًا")}</button>
      </form>
      {message && <p role="status">{message}</p>}
      {cloud.error && <p role="alert">{t("Cloud workspace could not be loaded.", "تعذّر تحميل مساحة الحساب.")}</p>}
      <div className="card-grid project-grid">
        {projects.map((project) => {
          const archived = "archived" in project && project.archived === true;
          return <article className="panel project-card" key={project.id}>
          <span className="tool-icon"><Folder size={20} /></span>
          <h2 dir="auto">{project.name}</h2>
          {archived && <p>{t("Archived", "مؤرشف")}</p>}
          {!archived && <div className="card-actions">
            <Link className="button secondary" href={href(locale, "image", { project: project.id, view: "draft" })}>{t("New image draft", "مسودة صورة جديدة")}</Link>
            <Link className="button secondary" href={href(locale, "video", { project: project.id, view: "draft" })}>{t("New video draft", "مسودة فيديو جديدة")}</Link>
          </div>}
          {cloud.data && <div className="card-actions">
            <button className="button secondary" type="button" disabled={busy}
              onClick={() => setRename(rename === project.id ? undefined : project.id)}>{t("Rename", "غيّر الاسم")}</button>
            <button className="button secondary" type="button" disabled={busy}
              onClick={() => void write({ action: archived ? "restore" : "archive", projectId: project.id })}>
              {archived ? t("Restore", "استرجع") : t("Archive", "أرشف")}
            </button>
          </div>}
          {rename === project.id && <form className="form-stack" onSubmit={(event) => {
            event.preventDefault();
            const value = new FormData(event.currentTarget).get("name");
            void write({ action: "rename", projectId: project.id, name: value }).then((saved) => { if (saved) setRename(undefined); });
          }}>
            <label>{t("New project name", "اسم المشروع الجديد")}<input name="name" defaultValue={project.name} maxLength={80} required /></label>
            <button className="button primary" disabled={busy}>{t("Save name", "احفظ الاسم")}</button>
          </form>}
          {project.drafts.length > 0 && <ul className="draft-list">
            {project.drafts.map((draft) => <li key={draft.id}>
              <Link href={href(locale, draft.kind === "Image" ? "image" : "video", { project: project.id, draft: draft.id })} dir="auto">{draft.prompt}</Link>
              <small>{draft.model}</small>
              {cloud.data && <button type="button" className="button secondary" disabled={busy} onClick={() => {
                if (confirmDraft === draft.id) void write({ action: "delete-draft", projectId: project.id, draftId: draft.id }).then(() => setConfirmDraft(undefined));
                else setConfirmDraft(draft.id);
              }}>{confirmDraft === draft.id ? t("Confirm delete", "أكّد الحذف") : t("Delete draft", "احذف المسودة")}</button>}
            </li>)}
          </ul>}
        </article>;
        })}
      </div>
      {projects.length === 0 && <div className="empty">{t("Create a project to start collecting your drafts.", "أنشئ مشروعًا لتبدأ في تجميع مسوداتك.")}</div>}
    </>
  );
}

const toolGroups = {
  assistant: [
    { icon: AudioLines, name: ["GPT", "GPT"], detail: ["Develop prompts and production briefs.", "إعداد أوصاف التوليد وملخصات الإنتاج."] },
    { icon: AudioLines, name: ["Claude", "Claude"], detail: ["Refine concepts and visual direction.", "صقل الأفكار والاتجاه البصري."] },
    { icon: AudioLines, name: ["Gemini", "Gemini"], detail: ["Explore ideas from visual references.", "استكشاف أفكار من مراجع بصرية."] },
  ],
  connections: [
    { icon: Plug, name: ["ChatGPT", "ChatGPT"] },
    { icon: Plug, name: ["Claude", "Claude"] },
    { icon: Plug, name: ["Gemini", "Gemini"] },
  ],
} as const;

export function Tools({ locale, route }: { locale: Locale; route: "tools" | keyof typeof toolGroups }) {
  const t = (en: string, ar: string) => pick(locale, en, ar);
  if (route === "tools") return <ToolGallery locale={locale} />;
  const descriptions = {
    assistant: t("Planned assistants for prompts and creative direction.", "المساعدون المخططون لكتابة الأوصاف والتوجيه الإبداعي."),
    connections: t("Planned workspace access from external AI clients via MCP.", "الوصول المخطط لمساحة العمل من تطبيقات الذكاء الاصطناعي عبر MCP."),
  };

  return (
    <>
      <PageHeading title={label(locale, route)} description={descriptions[route]} />
      <p className="notice">{t("Integration pending. This preview does not send files or requests to providers.", "الربط قيد الإعداد. هذه المعاينة لا ترسل الملفات أو الطلبات إلى المزودين.")}</p>
      <div className="card-grid">
        {toolGroups[route].map(({ icon: Icon, name, ...item }) => <article className="panel" key={name[0]}>
          <span className="tool-icon"><Icon size={20} /></span><h2>{t(name[0], name[1])}</h2>
          {"detail" in item && <p>{t(item.detail[0], item.detail[1])}</p>}
        </article>)}
      </div>
    </>
  );
}
