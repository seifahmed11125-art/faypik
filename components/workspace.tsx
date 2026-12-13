"use client";

import { AudioLines, Folder, ImageUp, Maximize, Paintbrush, ScanLine, Plug } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useProjects } from "../lib/local-store";
import { href, label, pick, type Locale } from "../lib/routes";
import { Generation } from "./generation";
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
  tools: [
    { icon: ImageUp, name: ["Image upscaling", "رفع دقة الصورة"], detail: ["Increase detail and output resolution.", "زيادة التفاصيل ودقة المخرجات."] },
    { icon: ScanLine, name: ["Background removal", "إزالة الخلفية"], detail: ["Isolate a subject for compositing.", "فصل العنصر لاستخدامه في تصميم آخر."] },
    { icon: Paintbrush, name: ["Generative fill", "الملء التوليدي"], detail: ["Replace an area using a text prompt.", "استبدال جزء من الصورة بوصف نصي."] },
    { icon: Maximize, name: ["Image expansion", "توسيع الصورة"], detail: ["Extend the image beyond its original frame.", "توسيع الصورة خارج حدود إطارها الأصلي."] },
  ],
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

export function Tools({ locale, route }: { locale: Locale; route: keyof typeof toolGroups }) {
  const query = useSearchParams();
  const selected = query.get("model");
  const t = (en: string, ar: string) => pick(locale, en, ar);
  const descriptions = {
    tools: t("Choose an image editing operation.", "اختار عملية تعديل للصور."),
    assistant: t("Planned assistants for prompts and creative direction.", "المساعدون المخططون لكتابة الأوصاف والتوجيه الإبداعي."),
    connections: t("Planned workspace access from external AI clients via MCP.", "الوصول المخطط لمساحة العمل من تطبيقات الذكاء الاصطناعي عبر MCP."),
  };

  if (route === "tools") {
    const editing = [
      ["birefnet", "Background removal", "إزالة الخلفية", ScanLine],
      ["aura-sr", "Image upscaling", "رفع دقة الصورة", ImageUp],
      ["flux-edit", "Image to image", "توليد من صورة", Paintbrush],
    ] as const;
    const active = editing.find(([id]) => id === selected);
    return <>
      <PageHeading title={active ? t(active[1], active[2]) : label(locale, route)} description={descriptions.tools} />
      <p className="notice"><Link className="inline-link" href={href(locale,"image-tools")}>{t("Free image tools", "أدوات الصور المجانية")}</Link> · {t("Local crop, resize and conversion. AI operations below may require credits.", "قص وتغيير حجم وتحويل محلي. أدوات الذكاء الاصطناعي أدناه قد تتطلب رصيدًا.")}</p>
      <div className="card-grid">
        {editing.map(([id, en, ar, Icon]) => <article className="panel" key={id}>
          <span className="tool-icon"><Icon size={20} /></span><h2>{t(en, ar)}</h2>
          <Link className="button secondary" href={href(locale, "tools", { model: id })}>{t("Open tool", "افتح الأداة")}</Link>
        </article>)}
        {!active && toolGroups.tools.slice(2).map(({ name, detail, icon: Icon }) => <article className="panel" key={name[0]}>
          <span className="tool-icon"><Icon size={20} /></span><h2>{t(name[0], name[1])}</h2>
          <p>{t(detail[0], detail[1])}</p><small>{t("Planned", "قيد التخطيط")}</small>
        </article>)}
      </div>
      {active && <section className="section"><Generation locale={locale} editor /></section>}
    </>;
  }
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
