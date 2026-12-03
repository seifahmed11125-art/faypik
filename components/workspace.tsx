"use client";

import { AudioLines, Folder, ImageUp, Maximize, Paintbrush, ScanLine, Plug } from "lucide-react";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useProjects } from "../lib/local-store";
import { href, label, pick, type Locale } from "../lib/routes";
import { PageHeading } from "./shell";

export function Projects({ locale }: { locale: Locale }) {
  const [projects, setProjects] = useProjects();
  const [message, setMessage] = useState("");
  const t = (en: string, ar: string) => pick(locale, en, ar);

  function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const input = event.currentTarget.elements.namedItem("name") as HTMLInputElement;
    const name = input.value.trim();
    if (!name) {
      input.setCustomValidity(t("Enter a project name.", "أدخل اسم المشروع."));
      input.reportValidity();
      return;
    }
    const success = setProjects((current) => [{ id: crypto.randomUUID(), name, drafts: [] }, ...current]);
    if (success) input.value = "";
    setMessage(success ? t("Project created.", "تم إنشاء المشروع.") : t("The project could not be saved.", "تعذّر حفظ المشروع."));
  }

  return (
    <>
      <PageHeading title={t("Projects", "المشاريع")} description={t("Organize studio drafts in projects saved on this browser.", "رتّب مسودات الاستوديو في مشاريع محفوظة على هذا المتصفح.")} />
      <form className="panel project-form" onSubmit={create}>
        <label>{t("Project name", "اسم المشروع")}<input name="name" maxLength={80} required placeholder={t("e.g. Summer campaign", "مثلًا حملة الصيف")} onInput={(event) => event.currentTarget.setCustomValidity("")} /></label>
        <button className="button primary" type="submit">{t("Create project", "أنشئ مشروعًا")}</button>
      </form>
      {message && <p role="status">{message}</p>}
      <div className="card-grid project-grid">
        {projects.map((project) => <article className="panel project-card" key={project.id}>
          <span className="tool-icon"><Folder size={20} /></span>
          <h2 dir="auto">{project.name}</h2>
          <div className="card-actions">
            <Link className="button secondary" href={href(locale, "image", { project: project.id })}>{t("New image draft", "مسودة صورة جديدة")}</Link>
            <Link className="button secondary" href={href(locale, "video", { project: project.id })}>{t("New video draft", "مسودة فيديو جديدة")}</Link>
          </div>
          {project.drafts.length > 0 && <ul className="draft-list">
            {project.drafts.map((draft) => <li key={draft.id}>
              <Link href={href(locale, draft.kind === "Image" ? "image" : "video", { project: project.id, draft: draft.id })} dir="auto">{draft.prompt}</Link>
              <small>{draft.model}</small>
            </li>)}
          </ul>}
        </article>)}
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
  const t = (en: string, ar: string) => pick(locale, en, ar);
  const descriptions = {
    tools: t("Planned editing tools for the creative workspace.", "أدوات التحرير المخططة لمساحة العمل."),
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
