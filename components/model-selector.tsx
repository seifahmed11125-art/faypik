"use client";

import {imageTools,toolLink} from "../lib/image-tool-registry";
import Link from "next/link";
import Image from "next/image";
import { useState } from "react";
import { ArrowUpRight, Sparkles } from "lucide-react";
import { advancedCapabilities, models, type ModelId } from "../lib/generation";
import { modelCredits } from "../lib/pricing";
import { budgetSplit, intents, qualities, recommend, tracks, type Intent, type Quality } from "../lib/selector";
import { href, pick, type Locale } from "../lib/routes";
import "./plan-guide.css";

const intentLabels: Record<Intent, [string,string]> = {
  concept:["Concept image","صورة مبدئية"], product:["Product shot","صورة منتج"], motion:["Short video","فيديو قصير"],
  edit:["Restyle a photo","تغيير أسلوب صورة"], cutout:["Remove background","إزالة الخلفية"],
  upscale:["Upscale an image","رفع الدقة"], layout:["Design a layout","تصميم منشور"], resize:["Crop or resize","قص أو تغيير المقاس"],
};
const qualityLabels:Record<Quality,[string,string]> = {
  draft:["Fast draft","مسودة سريعة"], balanced:["Balanced","متوازن"], final:["Premium finish","جودة نهائية"],
};

export function SmartModelSelector({locale, live=[]}:{locale:Locale;live?:ModelId[]}) {
  const t=(en:string,ar:string)=>pick(locale,en,ar);
  const [intent,setIntent]=useState<Intent>("concept");
  const [quality,setQuality]=useState<Quality>("balanced");
  const [budget,setBudget]=useState("1900");
  const [count,setCount]=useState("1");
  const [reference,setReference]=useState(false);
  const credits=budget==='' ? NaN : Number(budget);
  const result=recommend(intent,quality,credits,Number(count),reference);
  const unavailable=result?.id==="aura-sr" && imageTools.upscale.status==="unavailable";
  const local=intent==="resize" ? "image-tools" : "canvas";
  const track=result?.track ?? "FREE";
  const cost=result?.cost;
  const split=budgetSplit(credits);
  const short=cost && cost.remaining<0;
  const optional=intent==="product" || intent==="concept";
  const art=intent==="motion" ? "concept-5" : intent==="layout" ? "hero-pavilion" : intent==="edit" ? "concept-1" : "hero-monolith";

  return <section className="smart-selector" aria-labelledby="smart-selector-title">
    <div className="match-input">
      <div className="smart-selector-head">
        <span className="tool-icon"><Sparkles size={20}/></span>
        <div><h2 id="smart-selector-title">{t("Smart model selector","اختيار الموديل الذكي")}</h2>
          <p>{t("Plan a task with your own credit budget.","خطط للمهمة حسب ميزانيتك من الرصيد.")}</p></div>
      </div>
      <div className="smart-selector-controls">
        <label>{t("What are you making?","بتعمل إيه؟")}
          <select value={intent} onChange={e=>{setIntent(e.target.value as Intent); setCount("1"); setReference(false);}}>
            {intents.map(value=><option key={value} value={value}>{t(...intentLabels[value])}</option>)}
          </select>
        </label>
        <label>{t("Quality target","هدف الجودة")}
          <select value={quality} disabled={!result} onChange={e=>setQuality(e.target.value as Quality)}>
            {qualities.map(value=><option key={value} value={value}>{t(...qualityLabels[value])}</option>)}
          </select>
        </label>
        <label>{t("Credits to plan with","عدد الأرصدة للتخطيط")}
          <input type="number" min={0} step={1} value={budget} onChange={e=>setBudget(e.target.value)} />
        </label>
      </div>
      {optional && <label className="pg-check"><input type="checkbox" checked={reference}
        onChange={e=>setReference(e.target.checked)}/>{t("Restyle an existing photo","استخدم صورة موجودة كمرجع")}</label>}
      {cost && <p className="smart-selector-note">{t(`For comparison · ${split.images} Schnell images or ${split.clips} Wan clips`,`للمقارنة · ${split.images} صورة Schnell أو ${split.clips} مقطع Wan`)}</p>}
      <p className="smart-selector-note">{t("Browser tools cost 0 credits. Cloud estimates use published rates. The server quote is final.","الأدوات المحلية بلا رصيد. تقديرات السحابة بالأسعار المنشورة والسعر النهائي من الخادم.")}</p>
    </div>
    <div className="match-result" aria-live="polite">
      <Image src={`/art/${art}.avif`} alt="" fill loading="eager" sizes="(max-width:980px) 93vw, 46vw"/>
      <small>{track} · {unavailable?t("Unavailable","غير متاح"):result ? live.includes(result.id) ? t("Live-enabled","مفعّل فعليًا") : t("Sandbox-supported","يدعم الاختبار") : t("Local","محلي")} · {t("Illustrative art","صورة توضيحية")}</small>
      {unavailable ? <><h3>{t(...imageTools.upscale.name)}</h3><p>{t(...imageTools.upscale.detail)}</p><StudioLink id="aura-sr" locale={locale}/></> : !result ? <>
        <h3>{local==="canvas"?t("Creative Canvas","لوحة التصميم"):t("Free image tools","أدوات الصور المجانية")}</h3>
        <p>{t("Edit locally without a model, upload or credit spend.","حرّر محليًا بدون نموذج أو رفع أو استهلاك رصيد.")}</p>
        <Link className="button primary" href={local==="image-tools"?toolLink(locale,"resize"):href(locale,local)}>{t("Open free tool","افتح الأداة المجانية")}<ArrowUpRight size={16}/></Link>
      </> : <>
        <h3>{result.name}</h3>
        <p>{models[result.id].reference ? t("Requires a reference image.","يتطلب صورة مرجعية.") :
          intent==="motion" ? t("Text to video · 480p · about 5 seconds","نص إلى فيديو · 480p · نحو ٥ ثوانٍ") :
          t("Text to image · no reference needed","نص إلى صورة · بدون مرجع")}</p>
        {cost ? <>
          <p>{cost.unit} × {count} = <strong>{cost.total} {t("credits","رصيد")}</strong> · {cost.capacity.toLocaleString(locale)} {t("runs within budget","تشغيل ضمن الميزانية")}</p>
          {short && <p className="pg-gap">{t(`Short by ${-cost.remaining} credits. You can still prepare a draft.`,`ينقصك ${-cost.remaining} رصيد. يمكنك إعداد مسودة.`)}</p>}
        </> : <p>{t("Enter a non-negative whole credit budget.","أدخل عددًا صحيحًا غير سالب.")}</p>}
        <StudioLink key={result.id} id={result.id} locale={locale} recommended count={count} onCount={setCount} draftOnly={!cost || !!short}/>
        {result.alternative && <button className="pg-link" onClick={()=>setReference(false)}>
          {t("Try a text-only draft without the reference","جرّب مسودة نصية بدون المرجع")} · FAST · {Number(count)*modelCredits["flux-schnell"]} {t('credits','رصيد')}
        </button>}
        {short && <Link className="pg-link" href={href(locale,"canvas")}>{t("Compose manually in Canvas","صمّم يدويًا في لوحة التصميم")} · FREE</Link>}
        {quality==="final" && !result.upgrade && <p>{t("No verified premium option for this task.","لا يتوفر خيار ممتاز موثّق لهذه المهمة.")}</p>}
      </>}
    </div>
    {result?.upgrade && <div className="planned-match">
      <small>PREMIUM · {t("Planned","مخطط")}</small><h3>{result.upgrade}</h3>
      <p>{t("Pricing pending verification","السعر قيد التحقق")}</p>
      <button className="button secondary" type="button" disabled>{t("Unavailable until verified","غير متاح حتى التحقق")}</button>
    </div>}
    <div className="pg-tracks">{Object.entries(tracks).map(([id,description])=>
      <span key={id} data-active={id===track}><b>{id}</b>{t(description[0],description[1])}</span>)}</div>
  </section>;
}

export function StudioLink({ id, locale, recommended=false, count, onCount, draftOnly=false }: {
  id: ModelId; locale: Locale; recommended?: boolean; count?:string; onCount?:(value:string)=>void; draftOnly?:boolean;
}) {
  const t=(en:string,ar:string)=>pick(locale,en,ar);
  const model=models[id];
  const [ratio,setRatio]=useState<string>(model.ratios[0]);
  const [localCount,setLocalCount]=useState("1");
  const outputs=count ?? localCount;
  if(id==="aura-sr"||id==="birefnet")return <div className="engine-launch">
    <Link className="button secondary" href={id==="aura-sr"?toolLink(locale,"upscale"):href(locale,"tools",{model:id,mode:"sandbox"})}>
      {id==="aura-sr"?t("AI upscaling unavailable","رفع الدقة غير متاح"):t("Open Sandbox · samples","الاختبار · عينات")} <ArrowUpRight size={15}/>
    </Link>
  </div>;
  return <div className="engine-launch">
    <label>{t("Ratio","الأبعاد")}<select dir="ltr" value={ratio} onChange={e=>setRatio(e.target.value)}>
      {model.ratios.map(r=><option key={r}>{r}</option>)}
    </select></label>
    {advancedCapabilities[id].seed && <label>{t("Outputs","المخرجات")}<select value={outputs} onChange={e=>(onCount ?? setLocalCount)(e.target.value)}>
      <option>1</option><option>3</option>
    </select></label>}
    <Link className={recommended ? "button primary" : "button secondary"}
      href={href(locale,model.kind==="Video"?"video":"image",{model:model.label,view:"draft",ratio,count:outputs})}>
      {draftOnly ? t("Draft only","مسودة فقط") : recommended ? t("Use this model","استخدم النموذج") : t("Open in studio","افتح في الاستوديو")}<ArrowUpRight size={15}/>
    </Link>
  </div>;
}
