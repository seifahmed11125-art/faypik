"use client";

import { useBrowserScope } from "./browser-scope";
import { blank, layer, saveDesigns } from "../lib/design";
import { importImage } from "../lib/raster";
import { useRouter, useSearchParams } from "next/navigation";
import { transferredPrompt } from "./draft-transfer";
import { works } from "../lib/art-directions";
import Image from "next/image";
import Link from "next/link";
import { Aperture, Camera, Check, Clapperboard, Grid3X3, History, ImagePlus, Layers, Palette, Scan, Maximize2, Minimize2, WandSparkles, PanelTopOpen, Play, Pause, Sparkles, Sun, X } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { brandPrompt, isBrandKitReady } from "../lib/brand-kit";
import { advancedCapabilities, isModel, models, needsPrompt, referenceLimit, type ModelId } from "../lib/generation";
import type { Draft } from "../lib/local-store";
import { ModelMark, StudioModels, useStudioEstimate } from "./studio-models";
import { modelCredits } from "../lib/pricing";
import { href, pick, type Locale } from "../lib/routes";
import { useBrandKit } from "./brand-store";
import { PromptEnhancer } from "./prompt-enhancer";
import { WorkersPanel } from "./workers-panel";
import "./creative-studio.css";

const directions = [
  { icon: Camera, name: ["Camera", "الكاميرا"], options: [["Eye level", "مستوى العين"], ["Low angle", "زاوية منخفضة"], ["Overhead", "من أعلى"]] },
  { icon: Sun, name: ["Lighting", "الإضاءة"], options: [["Golden hour", "الساعة الذهبية"], ["Softbox", "إضاءة ناعمة"], ["Neon rim", "حواف نيون"]] },
  { icon: Aperture, name: ["Lens", "العدسة"], options: [["24mm wide", "واسعة ٢٤ مم"], ["50mm prime", "ثابتة ٥٠ مم"], ["85mm portrait", "بورتريه ٨٥ مم"]] },
] as const;

type Settings = {
  model: ModelId; prompt: string; ratio: string; seconds: string; resolution: string;
  seed: string; negative: string; count: number; reference?: string;
};
type Sample = { id: string; art: number; settings: Settings };
const ids = Object.keys(models) as ModelId[];

export function CreativeStudio({ locale, kind, initial, requestedModel, onEdit, onReview, children }: {
  locale: Locale; kind: Draft["kind"]; initial?: Draft; requestedModel: string | null;
  onEdit: () => void; onReview: (draft: Draft) => void; children: ReactNode;
}) {
  const t = (en: string, ar: string) => pick(locale, en, ar);
  const video = kind === "Video";
  const available = ids.filter(id => models[id].kind === kind);
  const preferred = initial?.model ?? requestedModel;
  const match = available.find(id => id === preferred || models[id].label === preferred);
  const [unselected,setUnselected]=useState(preferred!=null && !match);
  // Keep a compatible form shape while waiting for an explicit choice.
  const first = match ?? available[0];
  const initialRatios: readonly string[] = models[first].ratios;
  const scope=useBrowserScope();
  const router = useRouter();
  const query = useSearchParams();
  const artwork = !initial && works.find(work => String(work.id) === query.get("art") && work.video === video);
  const ratioHint = initial?.ratio ?? query.get("ratio") ?? "";
  const countHint = !initial && advancedCapabilities[first].seed && query.get("count") === "3" ? 3 : 1;
  const [settings, setSettings] = useState<Settings>({
    model: first,
    ratio: initialRatios.includes(ratioHint) ? ratioHint : initialRatios[0],
    prompt: initial?.prompt ?? (artwork ? t(...artwork.prompt) : transferredPrompt(scope,query.get("transfer"))),
    seconds: initial?.seconds && /^([2-9]|10)$/.test(initial.seconds)?initial.seconds:"5", resolution: initial?.resolution && ["480p","580p","720p"].includes(initial.resolution)?initial.resolution:"480p", reference: initial?.reference,
    seed: initial?.seed ?? "", negative: initial?.negative ?? "", count: initial?.count ?? countHint,
  });
  const { model, prompt, ratio, seconds, resolution, reference, seed, negative, count } = settings;
  const engine = models[model];
  const caps = advancedCapabilities[model];
  const dynamic = video && (seconds !== "5" || resolution !== "480p");
  const estimate = useStudioEstimate(dynamic ? {id:model,resolution,seconds:Number(seconds),quality:"standard",count,audio:false,references:0}:null);
  const cost = unselected ? null : dynamic ? estimate : modelCredits[model]*count;
  const [focus,setFocus]=useState(false);
  const directionPanel=useRef<HTMLDetailsElement>(null);
  const advancedPanel=useRef<HTMLDetailsElement>(null);
  useEffect(()=>{
    if(window.matchMedia("(min-width:961px)").matches){
      if(directionPanel.current) directionPanel.current.open=true;
      if(advancedPanel.current) advancedPanel.current.open=true;
    }
  },[]);
  const board=useRef<HTMLElement>(null);
  const [playing,setPlaying]=useState(false);
  const [inspiration,setInspiration]=useState<number>();
  const sizes:Record<string,string>={"1:1":"768 × 768","4:5":"880 × 1100","16:9":"1024 × 576","9:16":"576 × 1024"};
  const format=video ? resolution+" · "+seconds+"s" : model==="birefnet" ? t("Source size","حجم المصدر") : model==="aura-sr" ? "×4" : sizes[ratio];
  useEffect(()=>{
    if(!focus) return;
    const escape=(e:KeyboardEvent)=>{
      if(e.key==="Escape") setFocus(false);
      if(e.key==="Tab"){
        const buttons=board.current?.querySelectorAll("button");
        if(!buttons?.length) return;
        const first=buttons[0], last=buttons[buttons.length-1];
        if(e.shiftKey && document.activeElement===first){e.preventDefault();last.focus();}
        if(!e.shiftKey && document.activeElement===last){e.preventDefault();first.focus();}
      }
    };
    window.addEventListener("keydown",escape);
    return ()=>window.removeEventListener("keydown",escape);
  },[focus]);
  const { kit } = useBrandKit();
  const localFile = useRef<File | null>(null);
  const [fileUrl, setFileUrl] = useState("");
  const [error, setError] = useState("");
  const [grid, setGrid] = useState(false);
  const [fit, setFit] = useState(false);
  const [history, setHistory] = useState<Sample[]>([]);
  const [active, setActive] = useState<Sample>();
  const [w, h] = ratio.split(":").map(Number);
  const startingArt = inspiration ?? (artwork ? Number(artwork.image.match(/concept-(\d+)/)?.[1] ?? 1)
    : video ? 5 : model === "birefnet" ? 2 : model === "aura-sr" ? 3 : model === "flux-edit" ? 4 : 1);
  const art = active?.art ?? startingArt;
  const scene = works.find(work=>work.image==="/art/concept-"+art+".webp") ?? works[0];
  const example = (work:typeof scene)=> (video?t("Slow cinematic tracking shot. ","لقطة سينمائية بحركة بطيئة. "):"")+t(...work.prompt);
  const sampleMode = !fileUrl || !!active;

  useEffect(() => () => { if (fileUrl) URL.revokeObjectURL(fileUrl); }, [fileUrl]);

  function edit(patch: Partial<Settings>) {
    setSettings({ ...settings, ...patch });
    setActive(undefined);
    setError("");
    onEdit();
  }

  function choose(id: string) {
    if (!isModel(id) || !available.includes(id)) return;
    setUnselected(false);
    const ratios: readonly string[] = models[id].ratios;
    setInspiration(undefined);
    edit({ model: id, ratio: ratios.includes(ratio) ? ratio : ratios[0],
      ...(!advancedCapabilities[id].seed && { count: 1, seed: "" }) });
  }

  function append(text: string, previous = "") {
    const base = previous ? prompt.split("\n").filter(line => line !== previous).join("\n") : prompt;
    const next = [base.trimEnd(), text].filter(Boolean).join("\n");
    if (next.length > 4000) return setError(t("Shorten the prompt first.", "اختصر الوصف أولاً."));
    edit({ prompt: next });
  }

  function upload(file?: File) {
    if (!file) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type) || !file.size || file.size > referenceLimit) {
      setError(t("Choose a PNG, JPEG or WebP up to 2 MB.", "اختر PNG أو JPEG أو WebP حتى ٢ ميجابايت."));
      return;
    }
    localFile.current = file;
    setFileUrl(URL.createObjectURL(file));
    edit({ reference: file.name });
  }

  async function openCanvas() {
    try {
      const width = w===16 ? 1920 : 1080;
      const height = Math.round(width*h/w);
      const design=blank(width,height);
      design.name=t("Studio still","صورة الاستوديو");
      const src = fileUrl && !active && localFile.current ? (await importImage(localFile.current)).src : `/art/concept-${art}.webp`;
      design.layers.push(layer("image",width/2,height/2,width,height,{src,fit}));
      await saveDesigns(scope,[design]);
      router.push(href(locale,"canvas",{design:design.id}));
    } catch {setError(t("Could not save the local canvas.","تعذر حفظ التصميم محليًا."));}
  }

  function demo() {
    const samples = Array.from({ length: count }, (_, i) => ({
      id: crypto.randomUUID(), art: ((history[0]?.art ?? startingArt) + count - i) % 6,
      settings,
    }));
    setHistory([...samples, ...history].slice(0, 12));
    setActive(samples[0]);
  }

  return <div className="creative">
    <form className="creative-controls" onSubmit={event => {
      event.preventDefault();
      if(unselected) return;
      const field = event.currentTarget.elements.namedItem("prompt") as HTMLTextAreaElement;
      if (!prompt.trim()) {
        field.setCustomValidity(t("Enter a prompt.", "أدخل وصفًا."));
        field.reportValidity();
        field.setCustomValidity("");
        return;
      }
      if ((event.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "demo") return demo();
      onReview({ id: initial?.id ?? crypto.randomUUID(), kind, model: engine.label, prompt: prompt.trim(),
        ratio, resolution:video?resolution:undefined, seconds: video ? seconds : undefined, reference, seed, negative, count });
    }}>
      <div className="studio-model">
        <div className="creative-row"><label htmlFor="studio-model"><span><Layers/>{t("Model","النموذج")}</span></label>
          {!unselected && <StudioModels locale={locale} model={model} choose={choose}/>}
        </div>
        <div className="studio-selected">
          {!unselected && <ModelMark name={engine.label} video={video}/>}
          <select id="studio-model" value={unselected?"":engine.label} onChange={e=>choose(available.find(id=>models[id].label===e.target.value)??"")}>
            {unselected && <option disabled value="">{t("Choose a model","اختر نموذجًا")}</option>}
            {available.map(id=><option key={id} value={models[id].label}>{models[id].label}</option>)}
          </select>
          <small>{unselected?t("Selected model unavailable. Choose again.","النموذج المحدد غير متاح. اختر نموذجًا آخر."):model==="flux-schnell"?t("FAST · Private test","FAST · اختبار خاص"):video?t("Text to video · Silent","نص إلى فيديو · صامت"):t("Reference edit","تعديل بالمرجع")}</small>
        </div>
      </div>
      <div className="studio-compose" onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();upload(e.dataTransfer.files[0]);}}>
        <div className="creative-row"><label htmlFor="creative-prompt">{t("Prompt","الوصف")}</label>
          <button type="button" className="studio-search" disabled={prompt.includes(example(scene))} onClick={()=>append(example(scene))}><WandSparkles/>{t("Use sample prompt","أضف وصف المثال")}</button></div>
        <textarea id="creative-prompt" name="prompt" required rows={4} dir="auto" maxLength={4000} value={prompt}
          placeholder={video?t("Describe the scene, camera movement and action…","صِف المشهد وحركة الكاميرا والأحداث…"):t("Describe your subject, setting and lighting…","صِف العنصر والمكان والإضاءة…")}
          onChange={e=>edit({prompt:e.target.value})}/>
        {!video && needsPrompt(model) && <PromptEnhancer locale={locale} prompt={prompt}
          limit={prompt.length>1800?4000:1800} onApply={prompt=>edit({prompt})}/>}
        <div className="creative-row">
        <label className="creative-upload"><ImagePlus />{t("Reference image", "صورة مرجعية")}
          <input type="file" accept="image/png,image/jpeg,image/webp" onChange={e => { upload(e.target.files?.[0]); e.target.value = ""; }} />
        </label>
        {isBrandKitReady(kit) ? <button type="button" className="field-action" onClick={() => append(brandPrompt(kit, locale))}>
          <Palette />{t("Add", "أضف")} {kit.name}</button>
          : <Link className="text-link" href={href(locale,"brand")}><Palette />{t("Brand Kit", "هوية العلامة")}</Link>}
        <small>{prompt.length} / 4000</small>
        </div>
      {reference && <div className="creative-row"><small>{reference} · {t("Only the name is saved", "يُحفظ الاسم فقط")}</small>
        <button type="button" aria-label={t("Remove reference", "إزالة المرجع")} onClick={() => { localFile.current=null; setFileUrl(""); edit({reference: undefined}); }}><X /></button></div>}
      {error && <p role="alert">{error}</p>}
        <small>{t("Drop a local image · 2 MB max","أفلت صورة محلية · حتى ٢ ميجابايت")}</small>
      </div>
      {!needsPrompt(model) && <small>{t("This tool uses the reference only. The prompt is a draft note.", "تستخدم الأداة المرجع فقط. الوصف ملاحظة للمسودة.")}</small>}
      <details ref={directionPanel} className="studio-section">
        <summary>{t("Camera, lighting & lens","الكاميرا والإضاءة والعدسة")}</summary>
        <div className="creative-presets">
        {directions.map(({ icon: Icon, name, options }) => {
          const labels = options.map(([en, ar]) => t(en, ar));
          const selected = labels.find(label => prompt.split("\n").includes(label)) ?? "";
          return <label key={name[0]}><span><Icon />{t(name[0], name[1])}</span>
            <select value={selected} onChange={e => append(e.target.value, selected)}>
              <option value="">{t("None", "بدون")}</option>
              {labels.map(label => <option key={label}>{label}</option>)}
            </select></label>;
        })}
      </div>
      </details>
      {initial && !initialRatios.includes(initial.ratio) && <small>{t("This draft’s ratio is unavailable. Review the new framing before saving.", "نسبة المسودة غير متاحة. راجع الإطار قبل الحفظ.")}</small>}
      <fieldset><legend>{t("Aspect ratio","نسبة الأبعاد")}</legend>
        <div className="creative-ratios">{engine.ratios.map(value =>
          <button key={value} type="button" dir="ltr" aria-pressed={ratio === value} onClick={() => edit({ratio: value})}>
            <i style={{aspectRatio: value.replace(":", "/")}} />{value}
          </button>)}</div>
      </fieldset>
      {video && <div className="creative-presets">
        <label>{t("Resolution","الدقة")}<select value={resolution} onChange={e=>edit({resolution:e.target.value})}>
          {["480p","580p","720p"].map(x=><option key={x}>{x}</option>)}</select></label>
        <label>{t("Duration","المدة")}<select value={seconds} onChange={e=>edit({seconds:e.target.value})}>
          {Array.from({length:9},(_,i)=><option key={i} value={i+2}>{i+2} s</option>)}</select></label>
        <label>{t("Audio","الصوت")}<span className="studio-fixed">{t("Silent","صامت")}</span></label>
      </div>}
      {(caps.seed || caps.negative) && <details ref={advancedPanel} className="studio-section">
        <summary>{t("Advanced settings","إعدادات متقدمة")} · {count}×</summary>
      {caps.seed && <div className="creative-presets">
        <label>{t("Seed", "البذرة")}<input type="number" min={0} max={2147483647 - count + 1} placeholder={t("Auto", "تلقائي")} value={seed} onChange={e => edit({seed:e.target.value})} /></label>
        <label>{t("Outputs", "المخرجات")}<select value={count} onChange={e => edit({count:Number(e.target.value)})}>
          {[1,3].map(n => <option key={n}>{n}</option>)}</select></label>
      </div>}
      {caps.negative && <label>{t("Negative prompt", "الوصف السلبي")}<textarea rows={2} maxLength={500} dir="auto" value={negative} onChange={e => edit({negative:e.target.value})} /></label>}
      </details>}
      <div className="studio-submit">
      <div className="creative-row creative-total">
        <small>{t("Cloud estimate","تقدير سحابي")} · {count} × {cost?cost/count:"–"}</small>
        <strong aria-live="polite">{cost===undefined?"…":cost===null?t("Unavailable","غير متاح"):cost+" "+t("credits","رصيد")}</strong>
      </div>
      <div className="creative-actions">
        <button className="button primary" type="submit" disabled={unselected} value="demo"><Sparkles />{t("Local demo", "عرض محلي")}</button>
        <button className="button secondary" type="submit" disabled={unselected} value="review">{t("Review draft", "راجع المسودة")}</button>
      </div>
      <small className="studio-disclosure">{t("Demo uses sample stills · 0 credits. Draft settings only.","العرض صور توضيحية مجانية. الإعدادات للمسودة فقط.")}</small>
      </div>
    </form>
    <div className="creative-work">
      {!unselected && !video && model==="flux-schnell" && <WorkersPanel locale={locale} prompt={prompt}
        compatible={ratio==="1:1" && count===1 && !seed && !negative && !reference && !fileUrl}/>}
      <section ref={board} className="creative-board" data-focus={focus}>
        <div className="creative-row">
          <h2>{video?<Clapperboard/>:<Scan/>}{video?t("Your shot starts here","مشهدك يبدأ هنا"):t("Your canvas is ready","الكانفس جاهزة")}</h2>
          <div className="creative-tools">
            <button type="button" aria-label={t("Composition grid", "شبكة التكوين")} aria-pressed={grid} onClick={() => setGrid(!grid)}><Grid3X3 /></button>
            <button type="button" aria-pressed={fit} onClick={() => setFit(!fit)}>{t("Fit", "احتواء")}</button>
            <button type="button" title={t("Focus view","عرض مركّز")} aria-label={t("Focus view","عرض مركّز")} aria-pressed={focus} onClick={()=>setFocus(!focus)}>{focus?<Minimize2/>:<Maximize2/>}</button>
          </div>
        </div>
        <div className="creative-stage">
          <div className="creative-frame" data-grid={grid} data-playing={video && playing} style={{width:"min(100cqw, "+(100*w/h)+"cqh)",aspectRatio:w/h,animationDuration:seconds+"s"}}>
            {fileUrl && !active ? <Image unoptimized src={fileUrl} alt={t("Local reference", "مرجع محلي")} fill style={{objectFit:fit ? "contain":"cover"}}
              onError={() => {localFile.current=null; setFileUrl(""); edit({reference:undefined}); setError(t("Cannot read image.", "تعذّرت قراءة الصورة."));}} />
              : <Image src={`/art/concept-${art}.webp`} alt="" fill sizes="(max-width: 960px) 92vw, 48vw" style={{objectFit:fit ? "contain":"cover"}} />}
          </div>
        </div>
        {video && <div className="studio-motion">
          <button type="button" aria-pressed={playing} onClick={()=>setPlaying(!playing)}>{playing?<Pause/>:<Play/>}{t("Local pan preview","معاينة حركة محلية")}</button>
          <span data-playing={playing}><i style={{animationDuration:seconds+"s"}}/></span><small dir="ltr">{seconds}s</small>
        </div>}
        <div className="creative-row studio-caption">
          <div><strong>{sampleMode?video?t("Sample still · local pan only","صورة توضيحية · حركة محلية فقط"):t("Sample art · not generated","صورة توضيحية · غير مولّدة"):t("Local reference","مرجع محلي")}</strong>
          <small>{t("Draft","مسودة")} · <bdi dir="ltr">{ratio} · {format}</bdi></small></div>
          <button type="button" className="field-action" onClick={openCanvas}><PanelTopOpen/>{t("Save still to Canvas","حفظ الصورة في لوحة التصميم")}</button>
        </div>
        {active && fileUrl && <button type="button" className="field-action" onClick={() => setActive(undefined)}>{t("Show reference", "عرض المرجع")}</button>}
      </section>
      {children}
      <section className="creative-gallery-panel">
        <div className="creative-row"><h2><History/>{history.length?t("Demo history","سجل العروض"):t("Scene starters","مشاهد للبدء")}</h2>
          {history.length?<button type="button" onClick={()=>{setHistory([]);setActive(undefined);}}>{t("Clear","مسح")}</button>:<small>{t("Sample artwork","أعمال توضيحية")}</small>}
        </div>
        {!history.length?<div className="studio-starters">{works.map(work=>{
          const id=Number(work.image.match(/concept-(\d+)/)?.[1]);
          return <button key={work.id} type="button" aria-pressed={sampleMode && id===art} onClick={()=>{
            setInspiration(id);
            if(!prompt.trim() || works.some(item=>prompt===example(item))) edit({prompt:example(work)});
            setActive({id:"starter",art:id,settings});
          }}>
            <Image src={work.image} alt="" fill sizes="150px"/><span>{t(work.title,work.ar)}</span>
          </button>;
        })}</div>

          : <div className="creative-strip">{history.map(sample =>
            <button key={sample.id} type="button" aria-pressed={active?.id === sample.id} onClick={() => {
              edit({...sample.settings, reference});
              setActive(sample);
            }}>
              <Image src={`/art/concept-${sample.art}.webp`} alt="" width={144} height={88} />
              {active?.id === sample.id && <Check />}
              <bdi>{sample.settings.ratio} · {models[sample.settings.model].label}</bdi>
              <span dir="auto">{sample.settings.prompt}</span>
            </button>)}</div>}
      </section>
    </div>
  </div>;
}
