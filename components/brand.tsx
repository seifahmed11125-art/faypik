"use client";

import { useBrowserScope } from "./browser-scope";
import { useState, type FormEvent } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { ArrowUpRight, Check, Copy, ImagePlus, Save, X } from "lucide-react";
import { brandPrompt, parseBrandKit, tones, type BrandKit, type Tone } from "../lib/brand-kit";
import { href, pick, type Locale } from "../lib/routes";
import { brandStyle, Composition, localImage, samples, Signature } from "./identity";
import { imageDraft } from "./draft-transfer";
import { useBrandKit, type BrandMedia } from "./brand-store";
import { PageHeading } from "./shell";

const toneLabels: Record<Tone, [string, string]> = {
  premium: ["Premium", "فاخر"],
  friendly: ["Friendly", "ودود"],
  bold: ["Bold", "جسور"],
  minimal: ["Minimal", "بسيط"],
  playful: ["Playful", "مرح"],
};

export function Brand({ locale }: { locale: Locale }) {
  const { kit, media, save, mode, error } = useBrandKit();
  if (mode === "loading") {
    return <>
      <PageHeading title={pick(locale, "Brand kit", "هوية العلامة")} description={pick(locale, "Loading your brand kit…", "جاري تحميل هوية العلامة…")} />
      <p role="status">{pick(locale, "Loading…", "جاري التحميل…")}</p>
    </>;
  }
  return <BrandForm locale={locale} initial={kit} initialMedia={media} save={save} mode={mode} error={error} />;
}

function BrandForm({ locale, initial, initialMedia, save, mode, error }: {
  locale: Locale;
  initial: BrandKit;
  initialMedia: BrandMedia;
  save: (kit: BrandKit, media: BrandMedia) => Promise<boolean>;
  mode: "cloud" | "local";
  error: string;
}) {
  const t = (en: string, ar: string) => pick(locale, en, ar);
  const [draft, setDraft] = useState<BrandKit>(initial);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  const scope=useBrowserScope();
  const [media, setMedia] = useState(initialMedia);
  const [layout, setLayout] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [copied, setCopied] = useState("");
  const parsed = parseBrandKit(draft);
  const preview = parsed ? brandPrompt(parsed, locale) : "";
  const update = (patch: Partial<BrandKit>) => {
    setDraft(current => ({ ...current, ...patch }));
    setMessage("");
  };

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || uploading || !parsed || !parsed.audience) {
      setMessage(t("Check the name, audience and HEX values.", "راجع الاسم والجمهور وأكواد الألوان."));
      return;
    }
    const destination = (event.nativeEvent as SubmitEvent).submitter?.getAttribute("value");
    setBusy(true);
    const saved = await save(parsed, media);
    setBusy(false);
    if (!saved) return setMessage(t("Save failed. Check your storage and try again.", "تعذر الحفظ. تحقق من مساحة التخزين وحاول مجددًا."));
    setMessage(t("Brand kit saved.", "تم حفظ هوية العلامة."));
    if (destination === "campaign") router.push(href(locale,"campaign"));
    if (destination === "studio") router.push(imageDraft(scope,locale,preview,"1:1"));
  }

  async function copy(value: string, key: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(key);
      window.setTimeout(() => setCopied(""), 1600);
    } catch { setMessage(t("Clipboard unavailable.", "الحافظة غير متاحة.")); }
  }

  async function upload(file: File | undefined, logo: boolean) {
    if (!file || uploading) return;
    setUploading(true);
    setMessage("");
    try {
      const src = await localImage(file,logo);
      setMedia(current => logo ? { ...current, logo:src } : {
        ...current, references:[...current.references,src], cover:samples.length + current.references.length,
      });
    } catch { setMessage(t("Choose a PNG, JPEG or WebP up to 5 MB.", "اختر صورة PNG أو JPEG أو WebP حتى ٥ ميجابايت.")); }
    finally { setUploading(false); }
  }

  function picker(logo: boolean) {
    return <label className="id-upload"><ImagePlus size={16} />
      {logo ? t("Upload logo","رفع شعار") : t("Add reference","أضف مرجعًا")}
      <input type="file" disabled={uploading || (!logo && media.references.length >= 4)}
        accept="image/png,image/jpeg,image/webp" onChange={e => {void upload(e.target.files?.[0],logo); e.target.value = "";}} />
    </label>;
  }

  return <form onSubmit={submit} className="identity" style={brandStyle(draft)}>
    <header className="id-heading">
      <div><h1>{t("Brand kit","هوية العلامة")}</h1>
        <small>{mode === "local" ? t("Saved on this browser. Images stay local.","تُحفظ الهوية والصور في هذا المتصفح.")
          : t("Account settings sync. Images are local previews for this page only.","تتم مزامنة الإعدادات. الصور معاينات محلية لهذه الصفحة فقط.")}</small>
      </div>
      <button className="button primary" disabled={busy || uploading}><Save size={16} />{t("Save brand kit","احفظ الهوية")}</button>
    </header>
    {message && <p role="status" className="id-message">{message}</p>}
    {error && <p role="alert">{t("Could not load or save your kit.","تعذّر تحميل الهوية أو حفظها.")}</p>}
    <div className="id-desk">
      <div className="id-controls">
        <div className="id-line"><h2>{t("Identity","الهوية")}</h2>{picker(true)}
          {media.logo && <button type="button" className="id-icon" aria-label={t("Remove logo","إزالة الشعار")} onClick={() => {setMedia({...media, logo:undefined});setMessage("");}}><X size={16}/></button>}
        </div>
        <label>{t("Brand name","اسم العلامة")}<input required maxLength={60} dir="auto" placeholder={t("Your brand","علامتك")} value={draft.name} onChange={e => update({name:e.target.value})}/></label>
        <label>{t("Tagline","الشعار النصي")}<input maxLength={100} dir="auto" value={draft.tagline} placeholder={t("A line to remember","عبارة لا تُنسى")} onChange={e => update({tagline:e.target.value})}/></label>
        <h2>{t("Palette","لوحة الألوان")}</h2>
        <div className="id-colors">
          {(["primary","secondary","accent"] as const).map((slot,i) => {
            const title = t(["Primary","Secondary","Background"][i],["أساسي","ثانوي","خلفية"][i]);
            const color = draft.colors[slot];
            const set = (value:string) => update({colors:{...draft.colors,[slot]:value}});
            return <div key={slot}>
              <label>{title}<input type="color" value={/^#[\da-f]{6}$/i.test(color) ? color : "#000000"} onChange={e => set(e.target.value)} /></label>
              <div><input aria-label={title+" HEX"} required dir="ltr" pattern="#[0-9a-fA-F]{6}" maxLength={7} value={color} onChange={e => set(e.target.value)} />
                <button type="button" aria-label={t("Copy ","نسخ ")+title} onClick={() => void copy(color,slot)}>{copied === slot ? <Check size={14}/> : <Copy size={14}/>}</button></div>
            </div>;
          })}
        </div>
        <h2>{t("Typography","الخطوط")}</h2>
        <datalist id="id-fonts">{["Inter","Georgia","Arial","Verdana","Tahoma","Trebuchet MS","Courier New","Times New Roman"].map(font => <option key={font}>{font}</option>)}</datalist>
        <div className="form-row">
          {(["heading","body"] as const).map(font => <label key={font}>{font === "heading" ? t("Heading font","خط العناوين") : t("Body font","خط النصوص")}
            <input list="id-fonts" dir="ltr" maxLength={40} value={draft.fonts[font]} onChange={e => update({fonts:{...draft.fonts,[font]:e.target.value}})} />
          </label>)}
        </div>
        <h2>{t("Voice & direction","الصوت والتوجه")}</h2>
        <label>{t("Audience","الجمهور")}<input required maxLength={160} value={draft.audience} placeholder={t("Who are you speaking to?","من تخاطب؟")} onChange={e => update({audience:e.target.value})}/></label>
        <div className="form-row">
          <label>{t("Tone","النبرة")}<select value={draft.tone} onChange={e => update({tone:e.target.value as Tone})}>
            {tones.map(tone => <option key={tone} value={tone}>{t(...toneLabels[tone])}</option>)}
          </select></label>
          <label>{t("Call to action","الدعوة للإجراء")}<input maxLength={40} value={draft.cta} onChange={e => update({cta:e.target.value})}/></label>
        </div>
        {(["keywords","avoid"] as const).map(key => <label key={key}>{key === "keywords" ? t("Motifs or keywords","العناصر والكلمات المفتاحية") : t("Things to avoid","عناصر نتجنبها")}
          <input defaultValue={initial[key].join(", ")} maxLength={240} placeholder={t("Separate with commas","افصل بفواصل")}
            onChange={e => update({[key]:e.target.value.split(/[,،]/).map(s => s.trim()).filter(Boolean).slice(0,12)})} />
        </label>)}
      </div>

      <div className="id-board">
        <div className="id-line"><h2>{t("Brand in use","تطبيق الهوية")}</h2>
          <div className="id-switch">{[t("Cover","غلاف"),t("Split","تقسيم"),t("Poster","ملصق")].map((name,i) =>
            <button type="button" key={name} aria-pressed={layout===i} onClick={() => setLayout(i)}>{name}</button>)}</div>
        </div>
        <Composition kit={draft} media={media} locale={locale} headline={draft.tagline} ratio="16:9" layout={layout}/>
        <div className="id-applications">
          <div className="id-specimen"><Signature kit={draft} media={media} locale={locale}/>
            <strong>{t("Aa 01","أب ٠١")}</strong><span>{draft.fonts.heading} / {draft.fonts.body}</span>
            <p dir="auto">{draft.tagline || t("Your voice, in your own type.","صوتك بخطك الخاص.")}</p>
          </div>
          <Composition kit={draft} media={media} locale={locale} headline={draft.tagline} ratio="1:1" layout={(layout+1)%3} offset={1}/>
        </div>
        <div className="id-line"><h2>{t("Moodboard","لوحة الإلهام")}</h2>{picker(false)}</div>
        <div className="id-mood">
          {[...samples,...media.references].map((src,i) => <div key={i}>
            <button type="button" aria-pressed={media.cover===i} aria-label={t("Use visual ","استخدم الصورة ")+(i+1)}
              onClick={() => {setMedia({...media,cover:i});setMessage("");}}>
              <Image src={src} alt="" fill sizes="110px" unoptimized={src.startsWith("data:")}/>
            </button>
            {i >= samples.length && <button type="button" className="id-icon" aria-label={t("Remove reference","إزالة المرجع")+" "+(i-samples.length+1)}
              onClick={() => {setMedia({...media,cover:media.cover===i ? 0 : media.cover>i ? media.cover-1 : media.cover,references:media.references.filter((_,j)=>j!==i-samples.length)});setMessage("");}}><X size={14}/></button>}
          </div>)}
        </div>
        <small>{t("Choose a cover or add up to four references. Local mockups use installed fonts and sample art.","اختر غلافًا أو أضف حتى أربعة مراجع. المعاينات محلية بخطوط الجهاز وصور توضيحية.")}</small>
        <details><summary>{t("Prompt fragment","جزء البرومبت")}</summary><p dir="auto">{preview}</p>
          <button type="button" className="button secondary" disabled={!preview} onClick={() => void copy(preview,"prompt")}>{copied==="prompt" ? t("Copied","تم النسخ") : t("Copy fragment","انسخ الجزء")}</button>
        </details>
        <div className="id-line">
          <button className="button secondary" disabled={busy || uploading} value="studio">{t("Save & open Studio","حفظ وفتح الاستوديو")}</button>
          <button className="button primary" disabled={busy || uploading} value="campaign">{t("Save & start campaign","حفظ وبدء حملة")}<ArrowUpRight size={16}/></button>
        </div>
      </div>
    </div>
  </form>;
}
