"use client";

import { useState, type FormEvent } from "react";
import { Copy, Palette, Save } from "lucide-react";
import { brandPrompt, parseBrandKit, tones, type BrandKit, type Tone } from "../lib/brand-kit";
import { pick, type Locale } from "../lib/routes";
import { useBrandKit } from "./brand-store";
import { PageHeading } from "./shell";

const toneLabels: Record<Tone, [string, string]> = {
  premium: ["Premium", "فاخر"],
  friendly: ["Friendly", "ودود"],
  bold: ["Bold", "جسور"],
  minimal: ["Minimal", "بسيط"],
  playful: ["Playful", "مرح"],
};

export function Brand({ locale }: { locale: Locale }) {
  const { kit, save, mode, error } = useBrandKit();
  if (mode === "loading") {
    return <>
      <PageHeading title={pick(locale, "Brand kit", "هوية العلامة")} description={pick(locale, "Loading your brand kit…", "جاري تحميل هوية العلامة…")} />
      <p role="status">{pick(locale, "Loading…", "جاري التحميل…")}</p>
    </>;
  }
  return <BrandForm locale={locale} initial={kit} save={save} mode={mode} error={error} />;
}

function BrandForm({ locale, initial, save, mode, error }: {
  locale: Locale;
  initial: BrandKit;
  save: (kit: BrandKit) => Promise<boolean>;
  mode: "cloud" | "local";
  error: string;
}) {
  const t = (en: string, ar: string) => pick(locale, en, ar);
  const [draft, setDraft] = useState<BrandKit>(initial);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  const update = (patch: Partial<BrandKit>) => setDraft((current) => ({ ...current, ...patch }));
  const list = (value: string) => value.split(",").map((item) => item.trim()).filter(Boolean).slice(0, 12);
  const preview = parseBrandKit(draft) ? brandPrompt(parseBrandKit(draft)!, locale) : "";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    const saved = await save(draft);
    setMessage(saved ? t("Brand kit saved.", "تم حفظ هوية العلامة.") : t("Could not save the brand kit. Check the highlighted fields.", "تعذّر حفظ الهوية. راجع الحقول المطلوبة."));
    setBusy(false);
  }

  async function copyPrompt() {
    if (!preview) return;
    try {
      await navigator.clipboard.writeText(preview);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch { setCopied(false); }
  }

  return (
    <>
      <PageHeading title={t("Brand kit", "هوية العلامة")}
        description={t("Save the colours, type and voice once. Every campaign prompt reuses them instead of starting from zero.", "احفظ الألوان والخطوط والنبرة مرة واحدة، وكل برومبت حملة يعيد استخدامها بدل البدء من الصفر.")} />
      <p className="notice">{mode === "cloud"
        ? t("Saved to your workspace, private to this account.", "محفوظة في مساحة عملك، وخاصة بحسابك.")
        : mode === "local"
          ? t("Saved on this browser. Sign in to sync it with your workspace.", "محفوظة على المتصفح ده. سجّل الدخول لمزامنتها مع مساحة عملك.")
          : t("Loading…", "جاري التحميل…")}</p>
      {error && <p className="notice" role="alert">{t("The brand kit could not be loaded or saved.", "تعذّر تحميل أو حفظ الهوية.")}</p>}

      <form className="studio-grid" onSubmit={submit}>
        <section className="panel form-stack">
          <h2>{t("Identity", "الهوية")}</h2>
          <label>{t("Brand name", "اسم العلامة")}<input value={draft.name} maxLength={60} required onChange={(event) => update({ name: event.target.value })} /></label>
          <label>{t("Tagline", "الشعار النصي")}<input value={draft.tagline} maxLength={100} onChange={(event) => update({ tagline: event.target.value })} /></label>
          <label>{t("Audience", "الجمهور")}<input value={draft.audience} maxLength={160} required placeholder={t("e.g. young professionals in Cairo", "مثلًا: محترفون شباب في القاهرة")} onChange={(event) => update({ audience: event.target.value })} /></label>
          <div className="form-row">
            <label>{t("Tone", "النبرة")}<select value={draft.tone} onChange={(event) => update({ tone: event.target.value as Tone })}>
              {tones.map((tone) => <option key={tone} value={tone}>{t(...toneLabels[tone])}</option>)}
            </select></label>
            <label>{t("Call to action", "الدعوة للإجراء")}<input value={draft.cta} maxLength={40} onChange={(event) => update({ cta: event.target.value })} /></label>
          </div>
          <h2>{t("Type", "الخطوط")}</h2>
          <div className="form-row">
            <label>{t("Heading font", "خط العناوين")}<input value={draft.fonts.heading} maxLength={40} onChange={(event) => update({ fonts: { ...draft.fonts, heading: event.target.value } })} /></label>
            <label>{t("Body font", "خط النصوص")}<input value={draft.fonts.body} maxLength={40} onChange={(event) => update({ fonts: { ...draft.fonts, body: event.target.value } })} /></label>
          </div>
          <h2>{t("Palette", "لوحة الألوان")}</h2>
          <div className="form-row brand-colors">
            {(["primary", "secondary", "accent"] as const).map((slot) => <label key={slot}>
              {t(slot === "primary" ? "Primary" : slot === "secondary" ? "Secondary" : "Background", slot === "primary" ? "أساسي" : slot === "secondary" ? "ثانوي" : "الخلفية")}
              <span className="color-field"><input type="color" value={draft.colors[slot]} aria-label={slot} onChange={(event) => update({ colors: { ...draft.colors, [slot]: event.target.value } })} /><code>{draft.colors[slot]}</code></span>
            </label>)}
          </div>
          <label>{t("Motifs or keywords (comma separated)", "عناصر أو كلمات مفتاحية (بفاصلة)")}<input value={draft.keywords.join(", ")} onChange={(event) => update({ keywords: list(event.target.value) })} placeholder="linen, copper, morning light" /></label>
          <label>{t("Things to avoid", "أشياء نتجنبها")}<input value={draft.avoid.join(", ")} onChange={(event) => update({ avoid: list(event.target.value) })} placeholder="neon, stock smiles, lorem text" /></label>
          <button className="button primary" disabled={busy}><Save size={16} />{t("Save brand kit", "احفظ الهوية")}</button>
          {message && <p role="status">{message}</p>}
        </section>

        <section className="panel brand-preview" aria-live="polite">
          <span className="tool-icon"><Palette size={20} /></span>
          <h2>{draft.name || t("Your brand", "علامتك")}</h2>
          <p>{draft.tagline || t("Add a tagline to see it here.", "أضف شعارًا نصيًا ليظهر هنا.")}</p>
          <div className="brand-swatches" aria-label={t("Palette preview", "معاينة الألوان")}>
            {[draft.colors.primary, draft.colors.secondary, draft.colors.accent].map((color) => <span key={color} style={{ background: color }} />)}
          </div>
          <h3>{t("Prompt fragment", "جزء البرومبت")}</h3>
          <p className="wrap-code">{preview || t("Fill the name and audience to generate the fragment.", "اكتب الاسم والجمهور لتوليد الجزء.")}</p>
          <div className="card-actions">
            <button className="button secondary" type="button" disabled={!preview} onClick={() => void copyPrompt()}>
              <Copy size={15} />{copied ? t("Copied", "تم النسخ") : t("Copy fragment", "انسخ الجزء")}
            </button>
          </div>
          <small>{t("The campaign generator adds this fragment to every prompt.", "مولّد الحملات يضيف الجزء ده لكل برومبت.")}</small>
        </section>
      </form>
    </>
  );
}
