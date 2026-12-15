"use client";

import { BrowserBoundary } from "./browser-scope";
import Image from "next/image";
import Link from "next/link";
import { useRef, useSyncExternalStore, type ReactNode } from "react";
import {
  Aperture, Crop, PenTool, PanelLeftClose, PanelLeftOpen, AudioLines, BookOpenText, ChevronRight, CircleHelp, Compass, FlaskConical, FolderOpen, Gem, Globe2, Megaphone, Palette,
  CreditCard, FileLock2, Heart, Images, Shield, UserRound, Layers3, Menu, PanelsTopLeft, Plug, Sparkles, Video, WandSparkles, X,
} from "lucide-react";
import { groups, href, label, pick, type Locale, type Route } from "../lib/routes";

const reviewOnly = process.env.NEXT_PUBLIC_FAYPIK_REVIEW_ONLY === "true";

export const icons = {
  explore: Compass, library: Images, saved: Heart, image: Sparkles, video: Video, tools: WandSparkles,
  prompts: BookOpenText,
  canvas: PenTool, "image-tools": Crop, campaign: Megaphone, brand: Palette,
  account: UserRound, billing: CreditCard, files: FileLock2, admin: Shield,
  privacy: Shield, terms: Shield, refunds: CreditCard,
  assistant: AudioLines, projects: FolderOpen, generate: FlaskConical, models: Layers3, connections: Plug, pricing: Gem,
};

const railKey = "filuma-compact-nav";
let fallback: boolean | undefined;
function compactMode(defaultCompact = false) {
  try { return fallback ?? ((localStorage.getItem(railKey) ?? (defaultCompact ? "1" : "0")) === "1"); }
  catch { return fallback ?? false; }
}
function subscribeRail(update: () => void) {
  window.addEventListener("filuma:nav", update);
  window.addEventListener("storage", update);
  return () => {
    window.removeEventListener("filuma:nav", update);
    window.removeEventListener("storage", update);
  };
}
function toggleRail(compact:boolean) {
  try { localStorage.setItem(railKey, compact ? "1" : "0"); fallback = undefined; }
  catch { fallback = compact; }
  window.dispatchEvent(new Event("filuma:nav"));
}

export function Shell({ locale, route, children }: { locale: Locale; route: Route; children: ReactNode }) {
  const drawer = useRef<HTMLDialogElement>(null);
  const t = (en: string, ar: string) => pick(locale, en, ar);
  const otherLocale = locale === "en" ? "ar" : "en";

  const studio = route === "image" || route === "video";
  const compact = useSyncExternalStore(subscribeRail, () => compactMode(studio), () => studio);
  const control = compact ? t("Expand sidebar", "توسيع الشريط الجانبي") : t("Collapse sidebar", "طي الشريط الجانبي");
  function positionLabel(link: HTMLAnchorElement) {
    if (!compact) return;
    const rect = link.getBoundingClientRect();
    link.style.setProperty("--hint-y", Math.max(24, Math.min(window.innerHeight - 24, rect.top + rect.height / 2)) + "px");
  }
  const hints:Partial<Record<Route,string>>={
    image:t("Compose image drafts","أنشئ مسودات الصور"), video:t("Plan shots and motion","خطّط للمشاهد والحركة"),
    tools:t("Browse tools and templates","تصفّح الأدوات والقوالب"), models:t("Compare models","قارن النماذج"),
    canvas:t("Edit and export locally","حرّر وصدّر محليًا"),
  };
  const menu = (
    <>
      <Link className="wordmark" href={href(locale, "explore")} onClick={() => drawer.current?.close()} aria-label="filuma">
        <Image className="brand-symbol" src="/brand/icon-color.png" alt="" width={30} height={30} unoptimized />
        <span className="brand-wordmark">filuma</span>
      </Link>
      <div className="workspace-mark"><span><PanelsTopLeft size={17} /></span><div>
        <strong>{t("Personal workspace", "مساحة عمل شخصية")}</strong>
        <small>{reviewOnly ? t("Preview build", "نسخة معاينة") : t("Creative workspace", "مساحة عمل إبداعية")}</small>
      </div></div>
      <nav aria-label={t("Workspace", "مساحة العمل")}>
        {groups.map((group) => (
          <div className="nav-group" key={group.label[0]}>
            <p>{t(group.label[0], group.label[1])}</p>
            {group.routes.map((item) => {
              const Icon = icons[item];
              return <Link key={item} href={href(locale, item)} aria-label={label(locale, item)} title={compact?undefined:hints[item]}
                onFocus={e => positionLabel(e.currentTarget)} onMouseEnter={e => positionLabel(e.currentTarget)} aria-current={item === route ? "page" : undefined} onClick={() => drawer.current?.close()}>
                <Icon size={17} /><span>{label(locale, item)}{compact && hints[item] && <small style={{display:"block",color:"#c5c6de"}}>{hints[item]}</small>}</span>
              </Link>;
            })}
          </div>
        ))}
      </nav>
      <Link className="sidebar-bottom" href={href(locale, "pricing")} onClick={() => drawer.current?.close()}>
        <Gem size={17} /><div><strong>{t("Plans & credits", "الباقات والأرصدة")}</strong><small>{t("USD and EGP", "دولار وجنيه مصري")}</small></div>
        <ChevronRight size={15} className="directional" />
      </Link>
    </>
  );

  return (
    <div className="app-shell" data-compact={compact} data-route={route}>
      <aside className="sidebar" id="workspace-nav">{menu}</aside>
      <dialog className="drawer" ref={drawer} aria-label={t("Navigation", "التنقل")} onClick={(event) => {
        if (event.target === event.currentTarget) event.currentTarget.close();
      }}>
        <div className="drawer-content">
          <button type="button" className="icon-button drawer-close" aria-label={t("Close menu", "إغلاق القائمة")} onClick={() => drawer.current?.close()}><X size={19} /></button>
          {menu}
        </div>
      </dialog>
      <div className="app-body">
        <header className="topbar">
          <button className="icon-button mobile-menu" type="button" aria-label={t("Open menu", "فتح القائمة")} onClick={() => drawer.current?.showModal()}><Menu size={20} /></button>
          <button className="icon-button rail-toggle" type="button" aria-expanded={!compact}
            aria-controls="workspace-nav" aria-label={control} title={control} onClick={() => toggleRail(!compact)}>
            {compact ? <PanelLeftOpen className="directional" size={18}/> : <PanelLeftClose className="directional" size={18}/>}
          </button>
          <div className="crumb"><Aperture size={16} /><span>{t("Workspace", "مساحة العمل")}</span><ChevronRight size={13} className="directional" /><strong>{label(locale, route)}</strong></div>
          <Link href={href(otherLocale, route)} className="language" hrefLang={otherLocale} lang={otherLocale} aria-label={t("العربية — switch language", "English — switch language")}><Globe2 size={16} /><span>{t("العربية", "English")}</span></Link>
          <Link href={href(locale, "image")} className="button primary top-create"><Sparkles size={16} />{t("Create", "إنشاء")}</Link>
        </header>
        <main className="content" id="main" tabIndex={-1}>{["pricing","privacy","terms","refunds"].includes(route)?children:<BrowserBoundary key={route} route={route} locale={locale}>{children}</BrowserBoundary>}</main>
        <footer className="footer"><CircleHelp size={15} />
          {(["privacy", "terms", "refunds"] as const).map((item) => <Link key={item} href={href(locale, item)} aria-label={label(locale, item)}
                onFocus={e => positionLabel(e.currentTarget)} onMouseEnter={e => positionLabel(e.currentTarget)}>{label(locale, item)}</Link>)}
        </footer>
      </div>
    </div>
  );
}

export function PageHeading({ title, description }: { title: string; description: string }) {
  return <div className="page-heading"><h1>{title}</h1><p>{description}</p></div>;
}
