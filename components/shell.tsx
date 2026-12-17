"use client";

import { BrowserBoundary, scopedFetch, type BrowserScope } from "./browser-scope";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import {
  House, Plus, SlidersHorizontal, LayoutGrid, Library, Coins, ChevronDown, Crop, PenTool, PanelLeftClose, PanelLeftOpen, AudioLines, BookOpenText, ChevronRight, CircleHelp, Compass, FlaskConical, FolderOpen, Gem, Globe2, Megaphone, Palette,
  CreditCard, FileLock2, Heart, Images, Shield, UserRound, Layers3, Menu, Plug, Sparkles, Video, WandSparkles, X,
} from "lucide-react";
import { href, label, pick, type Locale, type Route } from "../lib/routes";

import "./shell.css";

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

const sections = [
  { title:["Create","إنشاء"], icon:Plus, routes:["image","video","assistant"] },
  { title:["Edit","تحرير"], icon:SlidersHorizontal, routes:["image-tools","tools"] },
  { title:["Design","تصميم"], icon:LayoutGrid, routes:["canvas","campaign","brand"] },
  { title:["Explore","استكشاف"], icon:Compass, routes:["library","models","prompts"] },
  { title:["Library","المكتبة"], icon:Library, routes:["projects","saved","files","generate"] },
] as const;
const settings=["account","billing","pricing","connections"] as const;

function useDisclosure() {
  const [open,setOpen]=useState("");
  const container=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    if(!open) return;
    function outside(e:Event) {
      if(!container.current?.contains(e.target as Node)) setOpen("");
    }
    function escape(e:KeyboardEvent) {
      if(e.key!=="Escape") return;
      e.preventDefault();
      container.current?.querySelector<HTMLButtonElement>("button[aria-expanded=true]")?.focus();
      setOpen("");
    }
    document.addEventListener("pointerdown",outside);
    document.addEventListener("focusin",outside);
    document.addEventListener("keydown",escape);
    return ()=>{
      document.removeEventListener("pointerdown",outside);
      document.removeEventListener("focusin",outside);
      document.removeEventListener("keydown",escape);
    };
  },[open]);
  return {container,open,setOpen};
}

type Props={locale:Locale;route:Route};

function Destinations({items,locale,route,close}:{items:readonly Route[];close:()=>void} & Props) {
  return items.map(item=>{
    const Icon=icons[item];
    const name=item==="connections"?pick(locale,"Integrations","عمليات الربط"):label(locale,item);
    return <Link key={item} href={href(locale,item)} aria-current={item===route?"page":undefined} onClick={close}>
      <Icon size={17} aria-hidden/>{name}
    </Link>;
  });
}

function Navigation({locale,route,mobile=false,close}:Props & {
  mobile?:boolean;close?:()=>void;
}) {
  const t=(en:string,ar:string)=>pick(locale,en,ar);
  const {container,open,setOpen}=useDisclosure();
  const prefix=mobile?"drawer":"rail";
  const finish=()=>{setOpen("");close?.();};
  const home=t("Home","الرئيسية");
  return <>
    <div className="wordmark" dir="ltr">
      <Image className="brand-symbol" src="/brand/icon-color.png" alt="" width={30} height={30} unoptimized/>
      <span className="brand-wordmark">filuma</span>
    </div>
    <div className="ws-nav" ref={container}>
      <nav aria-label={t("Workspace","مساحة العمل")}>
        <Link className="ws-item" aria-label={home} href={href(locale,"explore")} onClick={finish}
          aria-current={route==="explore"?"page":undefined}><House/><span>{home}</span></Link>
        {sections.map(({title,icon:Icon,routes})=>{
          const id=title[0], name=t(title[0],title[1]),expanded=open===id;
          const active=routes.some(item=>item===route);
          return <div key={id}>
            <button className="ws-item" type="button" aria-label={name} aria-expanded={expanded}
              aria-controls={prefix+id} data-active={active} onClick={e=>{
                container.current?.style.setProperty("--fly-y",e.currentTarget.getBoundingClientRect().top+"px");
                setOpen(expanded?"":id);
              }}>
              <Icon/><span>{name}</span><ChevronRight className="ws-chevron directional"/>
            </button>
            <div id={prefix+id} hidden={!expanded} className="ws-links">
              <Destinations items={routes} locale={locale} route={route} close={finish}/>
            </div>
          </div>;
        })}
      </nav>
    </div>
  </>;
}

function Credits({scope,locale}:{scope:BrowserScope;locale:Locale}) {
  const [value,setValue]=useState<number|null>(null);
  useEffect(()=>{
    let current:AbortController|undefined;
    async function refresh(){
      current?.abort();
      const controller=current=new AbortController();
      setValue(null);
      if(document.hidden || scope.signal.aborted) return;
      try {
        const response=await scopedFetch(scope,"/api/billing",{signal:controller.signal});
        if(!response.ok) return;
        const data=await response.json();
        const n=data.balance?.available;
        // Billing uses the live ledger when checkout is unconfigured. Never display test funds.
        if(!controller.signal.aborted && !scope.signal.aborted && data.ready===true &&
          (data.environment===null || data.environment==="live") && Number.isSafeInteger(n) && n>=0) setValue(n);
      } catch { /* No cached or guessed balance. */ }
    }
    void refresh();
    scope.signal.addEventListener("credits-changed",refresh);
    window.addEventListener("focus",refresh);
    document.addEventListener("visibilitychange",refresh);
    return ()=>{
      current?.abort();
      scope.signal.removeEventListener("credits-changed",refresh);
      window.removeEventListener("focus",refresh);
      document.removeEventListener("visibilitychange",refresh);
    };
  },[scope]);
  return <span className="ws-credits" title={value===null?pick(locale,"Balance unavailable","الرصيد غير متاح"):pick(locale,"Available credits","الرصيد المتاح")}>
    <Coins size={16}/><bdi>{value===null?"—":value.toLocaleString(locale)}</bdi> {pick(locale,"credits","رصيد")}
  </span>;
}

function AccountMenu({locale,route,scope}:Props & {scope?:BrowserScope}) {
  const {container,open,setOpen}=useDisclosure();
  const name=pick(locale,"Account menu","قائمة الحساب");
  return <div className="ws-account" ref={container}>
    <button type="button" aria-expanded={!!open} aria-controls="account-links" onClick={()=>setOpen(open?"":"account")}>
      {!reviewOnly && scope && scope.owner!=="guest" && <Credits scope={scope} locale={locale}/>}
      <span className="ws-avatar"><UserRound size={18} aria-hidden/></span>
      <span className="ws-account-title">{name}</span><ChevronDown size={14} aria-hidden/>
    </button>
    <div className="ws-links" hidden={!open} id="account-links">
      <Destinations items={settings} locale={locale} route={route} close={()=>setOpen("")}/>
    </div>
  </div>;
}

export function Shell({locale,route,children}:Props & {children:ReactNode}) {
  const drawer=useRef<HTMLDialogElement>(null);
  const t=(en:string,ar:string)=>pick(locale,en,ar);
  const otherLocale=locale==="en"?"ar":"en";
  const studio=route==="image" || route==="video";
  const compact=useSyncExternalStore(subscribeRail,()=>compactMode(studio),()=>studio);
  const control=compact?t("Expand sidebar","توسيع الشريط الجانبي"):t("Collapse sidebar","طي الشريط الجانبي");
  useEffect(()=>{
    const desktop=matchMedia("(min-width:801px)");
    const close=()=>{if(desktop.matches) drawer.current?.close();};
    desktop.addEventListener("change",close);
    return ()=>desktop.removeEventListener("change",close);
  },[]);
  const frame=(body:ReactNode,scope?:BrowserScope)=><>
    <header className="ws-bar">
      <button type="button" className="icon-button ws-toggle" aria-expanded={!compact}
        aria-controls="workspace-nav" aria-label={control} title={control} onClick={()=>toggleRail(!compact)}>
        {compact?<PanelLeftOpen className="directional" size={19}/>:<PanelLeftClose className="directional" size={19}/>}
      </button>
      <button className="icon-button mobile-menu" type="button" aria-label={t("Open menu","فتح القائمة")} onClick={()=>drawer.current?.showModal()}><Menu size={20}/></button>
      <Image className="ws-mobile-logo" src="/brand/icon-color.png" alt="filuma" width={28} height={28} unoptimized/>
      {reviewOnly && <small>{t("Preview","معاينة")}</small>}
      <Link href={href(otherLocale,route)} className="language" hrefLang={otherLocale} lang={otherLocale}
        aria-label={t("العربية — switch language","English — switch language")}><Globe2 size={16}/>{t("العربية","English")}</Link>
      <AccountMenu locale={locale} route={route} scope={scope}/>
    </header>
    <main className="content" id="main" tabIndex={-1}>{body}</main>
  </>;
  return <div className="app-shell" data-compact={compact} data-route={route}>
    <aside className="sidebar" id="workspace-nav">
      <Navigation key={route} locale={locale} route={route}/>
    </aside>
    <dialog className="drawer" ref={drawer} aria-label={t("Navigation","التنقل")}
      onClick={e=>{if(e.target===e.currentTarget)e.currentTarget.close();}}>
      <div className="drawer-content">
        <button type="button" className="icon-button drawer-close" aria-label={t("Close menu","إغلاق القائمة")} onClick={()=>drawer.current?.close()}><X size={19}/></button>
        <Navigation locale={locale} route={route} mobile close={()=>drawer.current?.close()}/>
      </div>
    </dialog>
    <div className="app-body">
      {["pricing","privacy","terms","refunds"].includes(route)?frame(children):
        <BrowserBoundary key={route} route={route} locale={locale} frame={frame}>{children}</BrowserBoundary>}
      <footer className="footer"><CircleHelp size={15}/>
        {(["privacy","terms","refunds"] as const).map(item=><Link key={item} href={href(locale,item)}>{label(locale,item)}</Link>)}
      </footer>
    </div>
  </div>;
}

export function PageHeading({ title, description }: { title: string; description: string }) {
  return <div className="page-heading"><h1>{title}</h1><p>{description}</p></div>;
}
