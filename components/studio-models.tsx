"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Check, ChevronRight, Search, X, Banana, Clapperboard, Scan, WandSparkles, Triangle, Waves, Aperture, Maximize, Hexagon, Sprout, Orbit, Film } from "lucide-react";
import { models, isModel, type ModelId } from "../lib/generation";
import { availableModels, catalogueModels } from "../lib/models";
import { modelCredits } from "../lib/pricing";
import { pick, type Locale } from "../lib/routes";
import type { choices } from "../lib/server/rate-card";

type Choice=typeof choices[number];
type RateInput={id:string;resolution:string;quality:string;seconds:number;references:number;count:number;audio:boolean};

export function useStudioEstimate(input:RateInput|null) {
  const key=input?JSON.stringify({...input,trial:false}):"";
  const [quote,setQuote]=useState<{key:string;credits:number|null}>();
  useEffect(()=>{
    if (!key) return;
    const controller=new AbortController();
    const timer=setTimeout(async()=>{
      try {
        const response=await fetch("/api/estimates",{method:"POST",headers:{"Content-Type":"application/json"},body:key,signal:controller.signal});
        const data=await response.json();
        if(!response.ok || !data.simulation || !Number.isSafeInteger(data.credits)) throw Error();
        if(!controller.signal.aborted) setQuote({key,credits:data.credits});
      } catch { if(!controller.signal.aborted) setQuote({key,credits:null}); }
    },140);
    return ()=>{clearTimeout(timer);controller.abort();};
  },[key]);
  return quote?.key===key?quote.credits:undefined;
}

const arabicUsage:Record<string,string>={
  "High-detail image edits": "تعديلات دقيقة للصور",
  "Instruction-based image edits": "تعديل الصور بالتعليمات",
  "Precision image generation": "توليد دقيق للصور",
  "Image generation & editing": "توليد الصور وتعديلها",
  "Typography & image generation": "الكتابة وتوليد الصور",
  "High-resolution editing": "تعديل عالي الدقة",
  "Product and reference editing": "تعديل المنتجات والمراجع",
  "Image creation & edits": "إنشاء الصور وتعديلها",
  "Detailed layouts and typography": "تخطيط دقيق وكتابة",
  "Fast draft edits and variations": "مسودات وبدائل سريعة",
  "Photoreal visual concepts": "تصورات فوتوغرافية واقعية",
  "Reference-based campaign compositions": "تصميم حملات بالصور المرجعية",
  "Layout & design": "التخطيط والتصميم",
  "Creative concepts & editing": "أفكار إبداعية وتعديلات",
  "Graphic design & branding": "تصميم الجرافيك والهويات",
  "Scalable SVG illustrations": "رسومات SVG قابلة للتكبير",
  "Professional SVG artwork": "رسومات SVG احترافية",
  "Typography & posters": "الخطوط والملصقات",
  "Image generation": "توليد الصور",
  "Fast concepts": "أفكار سريعة",
  "Multi-reference video": "فيديو بمراجع متعددة",
  "Fast reference video": "فيديو سريع من مرجع",
  "Text to video with audio": "نص إلى فيديو مع صوت",
  "Reference-heavy video": "فيديو بمراجع كثيرة",
  "Native 4K video": "فيديو بدقة 4K أصلية",
  "Cinematic motion": "حركة سينمائية",
  "Image to video with optional HDR": "صورة إلى فيديو مع خيار HDR",
  "720p motion from a still": "تحريك صورة بدقة 720p",
  "Video generation & editing": "توليد الفيديو وتعديله",
  "Cinematic video with audio": "مشاهد سينمائية مع صوت",
  "Fast video generation": "توليد سريع للفيديو",
  "Editorial motion": "حركة تحريرية",
  "Image to video, 480p to 1080p": "تحريك الصور من 480p إلى 1080p",
  "Video production": "إنتاج الفيديو",
  "Video with audio": "فيديو مع صوت",
  "Video generation": "توليد الفيديو",
  "Brand illustrations and SVG icons": "رسوم الهوية وأيقونات SVG",
  "Detailed SVG artwork": "رسومات SVG تفصيلية",
  "Text to video with optional audio": "نص إلى فيديو بصوت اختياري",
  "Animate a product still": "تحريك صورة منتج",
  "Token-metered generation and cutouts": "توليد وقص محسوب بالرموز",
  "Text to image at a flat output rate": "تحويل النص إلى صورة بسعر ثابت",
  "2K to 8K image series": "سلسلة صور من 2K إلى 8K",
  "Token-metered text to image": "تحويل النص إلى صورة بتكلفة حسب الرموز",
  "High-detail text to video": "فيديو تفصيلي من نص",
  "Text or image to video": "فيديو من نص أو صورة",
  "Photoreal compositions": "تكوينات فوتوغرافية واقعية",
  "Print concepts": "تصميمات للطباعة",
  "Typography and layouts": "الخطوط والتخطيط",
  "Product and lettering edits": "تعديلات المنتجات والنصوص",
  "Identity-preserving edits": "تعديلات تحفظ الهوية",
  "Targeted image edits": "تعديلات موضعية للصور",
  "Detailed imagery": "صور تفصيلية",
  "Editorial images": "صور تحريرية",
  "Reference-led motion": "حركة بمراجع بصرية",
  "Avatar lip sync": "مزامنة الشفاه للشخصيات",
  "Video with sound": "فيديو مع صوت"
};

const pricing:Record<string,string>={
  "FLUX 3 Image":"flux3","FLUX 3 Klein":"klein","Seedream 5.5":"seedream",
  "Seedream 5.0 Lite":"seedream-lite","Nano Banana Pro":"nano-pro","Kling Image 4.0":"kling-image",
  "Recraft V4.1 Vector":"recraft","Recraft V4.1 Pro Vector":"recraft",
  "Veo 3.1":"veo","Veo 3.1 Fast":"veo-fast","Wan 3.0":"wan3","Happy Wan":"happy","Happy Wan Prime":"happy-prime",
  "Kling 4.0":"kling","Kling 4.0 Flash":"kling-flash","Seedance 2.0":"seedance",
  "Seedance 2.5":"seedance25","Seedance 2.5 Flash":"seedance-flash",
};
const notes:Record<ModelId,[string,string]>={
  "flux-schnell":["Fast text-to-image sketches · 4 ratios","صور سريعة من النص · ٤ نسب"],
  "flux-edit":["Restyle a reference image · 4 ratios","تغيير طابع صورة مرجعية · ٤ نسب"],
  "birefnet":["Isolate a subject · image required","عزل العنصر الرئيسي · يتطلب صورة"],
  "aura-sr":["Enlarge fine details · image required","تكبير التفاصيل · يتطلب صورة"],
  "wan-22":["Text to motion · landscape or portrait","تحويل النص إلى حركة · أفقي أو رأسي"],
};

function Compare({choice:r,locale,pro}:{choice:Choice;locale:Locale;pro:boolean}) {
  const t=(en:string,ar:string)=>pick(locale,en,ar);
  const [input,set]=useState<RateInput>({id:r.id,seconds:r.seconds[0],resolution:r.resolutions[0],
    quality:pro?"Pro":"standard",references:r.refs[0],count:1,audio:false});
  const credits=useStudioEstimate(input);
  return <div className="studio-compare">
    <label>{t("Resolution","الدقة")}<select value={input.resolution} onChange={e=>set({...input,resolution:e.target.value,quality:e.target.value==="720p"?"standard":input.quality})}>
      {r.resolutions.map(x=><option key={x}>{x}</option>)}</select></label>
    {!!input.seconds && <label>{t("Duration","المدة")}<select value={input.seconds} onChange={e=>set({...input,seconds:Number(e.target.value)})}>
      {r.seconds.map(x=><option key={x} value={x}>{x} s</option>)}</select></label>}
    {r.quality && <label>{t("Quality","الجودة")}<select value={input.quality} onChange={e=>set({...input,quality:e.target.value})}>
      <option value="standard">{t("Standard","قياسية")}</option>
      {input.resolution!=="720p" && <option>{r.quality}</option>}</select></label>}
    {r.audio && <label>{t("Audio","الصوت")}<select value={Number(input.audio)} onChange={e=>set({...input,audio:e.target.value==="1"})}>
      <option value="0">{t("Off","بدون")}</option><option value="1">{t("On","مع صوت")}</option></select></label>}
    {r.refs[1]>0 && <label>{t("References","المراجع")}<select value={input.references} onChange={e=>set({...input,references:Number(e.target.value)})}>
      {Array.from({length:r.refs[1]-r.refs[0]+1},(_,i)=><option key={i}>{i+r.refs[0]}</option>)}</select></label>}
    <output>{credits===undefined?"…":credits===null?t("Estimate unavailable","التقدير غير متاح"):t(`≈ ${credits} credits per output`,`≈ ${credits} رصيد لكل نتيجة`)}</output>
  </div>;
}

// Original family cues from Lucide, independent of provider branding.
const marks = [
  [/flux/i,Triangle,"#f5dfba"],[/wan/i,Waves,"#86dbff"],[/banana/i,Banana,"#ffe479"],
  [/recraft/i,Hexagon,"#ff9988"],[/seed/i,Sprout,"#8ff5c9"],[/kling/i,Orbit,"#90ecec"],
  [/veo/i,Film,"#a4bdff"],[/biref/i,Scan,"#9ce9ce"],[/aura/i,Maximize,"#f9b6e0"],
  [/gpt/i,Aperture,"#bbefda"],
] as const;
export function ModelMark({name,video}:{name:string;video:boolean}) {
  const mark=marks.find(([pattern])=>pattern.test(name));
  const Icon=mark?.[1]??(video?Clapperboard:WandSparkles);
  return <i aria-hidden="true" style={{color:mark?.[2]}}><Icon/></i>;
}

export function StudioModels({locale,model,choose}:{locale:Locale;model:ModelId;choose:(id:string)=>void}) {
  const t=(en:string,ar:string)=>pick(locale,en,ar);
  const dialog=useRef<HTMLDialogElement>(null);
  const search=useRef<HTMLInputElement>(null);
  const [query,setQuery]=useState("");
  const [compare,setCompare]=useState("");
  const [rates,setRates]=useState<Choice[]>([]);
  const [open,setOpen]=useState(false);
  const kind=models[model].kind;
  const [tab,setTab]=useState("all");
  const pricedModel=(name:string)=>rates.some(r=>r.id===pricing[name]);
  const matches=[...availableModels,...catalogueModels].filter(m=>m.kind===kind &&
    (tab==="all" || tab===(isModel(m.key)?"draft":pricedModel(m.name)?"estimate":"planned")) &&
    [m.name,m.developer,m.usage,arabicUsage[m.usage],...(isModel(m.key)?notes[m.key]:[])].join(" ").toLowerCase().includes(query.trim().toLowerCase()));
  const choice=rates.find(r=>r.id===pricing[compare]);
  function show() {
    setOpen(true);
    dialog.current?.showModal();
    search.current?.focus();
    if (!rates.length) fetch("/api/estimates").then(r=>r.ok?r.json():[]).then(setRates).catch(()=>setRates([]));
  }
  return <>
    <button type="button" className="studio-search" aria-haspopup="dialog" onClick={show}><Search/>{t("Browse models","تصفّح النماذج")}</button>
    <dialog className="studio-library" ref={dialog} aria-label={t("Model library","مكتبة النماذج")}
      onClose={()=>{setTab("all");setQuery("");setCompare("");setOpen(false);}}>
      <div className="creative-row">
        <h2>{compare || t(kind+" models",kind==="Video"?"نماذج الفيديو":"نماذج الصور")}</h2>
        <button type="button" aria-label={t("Close","إغلاق")} onClick={()=>dialog.current?.close()}><X/></button>
      </div>
      <label className="studio-filter" hidden={!!compare}><Search/><input ref={search} type="search"
        placeholder={t("Search by model, provider or task","ابحث بالاسم أو المزوّد أو المهمة")} aria-label={t("Search models","ابحث عن نموذج")}
        value={query} onKeyDown={e=>{if(e.key==="Enter")e.preventDefault();}} onChange={e=>setQuery(e.target.value)}/></label>
      {!compare && <div className="studio-tabs" role="group" aria-label={t("Availability","التوافر")}>
        {[["all",t("All","الكل")],["draft",t("Drafts","مسودات")],["estimate",t("Estimates","تقديرات")],["planned",t("Planned","مخطط")]].map(([key,name])=>
          <button key={key} type="button" aria-pressed={tab===key} onClick={()=>setTab(key)}>{name}</button>)}
      </div>}
      {compare && choice ? <>
        <button type="button" onClick={()=>setCompare("")}><ArrowLeft className="directional"/>{t("Back to models","العودة للنماذج")}</button>
        <p>{t("Planned · Estimate only. These settings cannot be used to generate.","مخطط · للتقدير فقط. لا يمكن التوليد بهذه الإعدادات.")}</p>
        <Compare key={choice.id} choice={choice} locale={locale} pro={compare.includes("Pro Vector")}/>
      </> : open && <div className="studio-results">
        {!matches.length && <p role="status">{t("No matches. Try a different name.","لا توجد نتائج. جرّب اسمًا آخر.")}</p>}
        {matches.map(m=>{
          const id=m.key;
          const local=isModel(id);
          const priced=pricedModel(m.name);
          return <button key={id} type="button" disabled={!local&&!priced} aria-pressed={local?id===model:undefined}
            onClick={()=>{if(local){choose(id);dialog.current?.close();}else setCompare(m.name);}}>
            <ModelMark name={m.name} video={kind==="Video"}/>
            <span><bdi>{m.name}</bdi><small>{m.developer} · {local?t(...notes[id]):t(m.usage,arabicUsage[m.usage]??m.usage)}</small></span>
            <span>{local?<>{id==="flux-schnell"?t("Private test","اختبار خاص"):t("Draft preset","إعداد مسودة")} · {modelCredits[id]} {t("cr","رصيد")}</>:priced?t("Planned · Estimate","مخطط · تقدير"):t("Planned","مخطط")}</span>
            {id===model?<Check/>:local||priced?<ChevronRight className="directional"/>:null}
          </button>;
        })}
      </div>}
      <small>{t("Studio selections edit local drafts. Cloud access is restricted.","اختيارات الاستوديو للمسودات المحلية. الوصول السحابي مقيّد.")}</small>
    </dialog>
  </>;
}
