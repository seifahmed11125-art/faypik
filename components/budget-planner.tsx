"use client";

import { useEffect, useState } from "react";
import { ArrowUpRight, Calculator } from "lucide-react";
import Link from "next/link";
import { plans } from "../lib/pricing";
import type { choices } from "../lib/server/rate-card";
import { href, pick, type Locale } from "../lib/routes";

type Choice=typeof choices[number];
type Snapshot={name:string;status:string;settings:string;each:number};
type Estimate={key:string;each:number;credits:number};
const samples=[
  ["Glass campaign","حملة زجاجية","Amber perfume bottle on brushed steel, narrow rim light, soft ivory bounce, 85mm macro, negative space at left for copy, no lettering.","زجاجة عطر عنبرية فوق فولاذ مصقول، إضاءة حواف ضيقة وانعكاس عاجي ناعم، عدسة ماكرو 85 مم، مساحة فارغة يسارًا دون كتابة."],
  ["Editorial portrait","بورتريه تحريري","Studio portrait in pleated indigo silk against warm plaster. Side light through linen, natural skin texture, quiet expression, chest-up framing.","بورتريه حريري نيلي أمام جدار دافئ، ضوء جانبي عبر الكتان، ملمس بشرة طبيعي وتعبير هادئ وكادر من الصدر."],
  ["Two-second reveal","لقطة ثانيتين","One continuous slow push toward a ceramic cup on dark stone. A curl of steam crosses a shaft of morning light. Locked horizon, no cuts.","اقتراب بطيء متصل من فنجان خزفي فوق حجر داكن. يمر البخار في شعاع ضوء صباحي، أفق ثابت بلا قطع."],
] as const;

export function BudgetPlanner({locale,planId,setPlanId}:{locale:Locale;planId:string;setPlanId:(id:string)=>void}) {
  const t=(en:string,ar:string)=>pick(locale,en,ar);
  const fmt=(n:number)=>n.toLocaleString(locale);
  const [list,setList]=useState<Choice[]>([]);
  const [model,setModel]=useState("flux-schnell");
  const [resolution,setResolution]=useState("");
  const [quality,setQuality]=useState("standard");
  const [duration,setDuration]=useState(0);
  const [refs,setRefs]=useState(0);
  const [audio,setAudio]=useState(false);
  const [outputs,setOutputs]=useState("1");
  const [custom,setCustom]=useState("100");
  const [pinned,pin]=useState<Snapshot>();
  const [estimate,setEstimate]=useState<Estimate>();
  const [error,setError]=useState("");
  const plan=plans.find(p=>p.id===planId);
  const trial=planId==="free";
  const budget=plan?plan.credits||plan.welcomeCredits:custom===""?NaN:Number(custom);
  const options=trial?list.filter(r=>r.trial):list;
  const current=options.find(r=>r.id===model)??options[0];
  const count=Number(outputs);
  const valid=Number.isSafeInteger(count)&&count>=1&&count<=(trial?(current?.id==="wan-22"?1:3):4)
    &&Number.isSafeInteger(budget)&&budget>=0;
  const key=current && valid?JSON.stringify({id:current.id,quality:trial?"standard":quality,
    resolution:trial?current.trial:resolution||current.resolutions[0],references:trial?0:refs,
    seconds:trial?(current.id==="wan-22"?2:0):duration,audio:trial?false:audio,count,trial}):"";
  useEffect(()=>{
    const ac=new AbortController();
    fetch("/api/estimates",{signal:ac.signal}).then(async r=>{
      if(!r.ok) throw new Error();
      setList(await r.json());
    }).catch(()=>{if(!ac.signal.aborted)setError("catalogue");});
    return ()=>ac.abort();
  },[]);
  useEffect(()=>{
    if(!key) return;
    const ac=new AbortController();
    const timer=setTimeout(async()=>{
      try {
        const r=await fetch("/api/estimates",{method:"POST",headers:{"Content-Type":"application/json"},body:key,signal:ac.signal});
        if(!r.ok) throw new Error();
        const result=await r.json();
        if(result.simulation!==true || !Number.isSafeInteger(result.each) || result.each<=0 ||
          !Number.isSafeInteger(result.credits) || result.credits!==result.each*JSON.parse(key).count) throw new Error();
        if(!ac.signal.aborted){setEstimate({...result,key});setError("");}
      } catch { if(!ac.signal.aborted) setError(key); }
    },150);
    return ()=>{clearTimeout(timer);ac.abort();};
  },[key]);
  function select(r:Choice) {
    setModel(r.id);setQuality("standard");setAudio(false);setRefs(r.refs[0]);setResolution(r.resolutions[0]);
    setDuration(r.seconds[0]);setOutputs("1");
  }
  const result=estimate?.key===key && error!==key?estimate:null;
  const status=trial?t("Welcome simulation · paused","محاكاة الترحيب · متوقفة"):
    current?.id==="flux-schnell"?t("Private operator test · estimate only","اختبار مشغّل خاص · تقدير فقط"):
    ["wan-preset","wan-22","flux-edit"].includes(current?.id)?t("Studio draft · estimate only","مسودة استوديو · تقدير فقط"):t("Planned model · estimate only","نموذج مخطط · تقدير فقط");
  const snapshot=current && result ? {
    status,name:current.name,each:result.each,
    settings:[resolution||current.resolutions[0],duration && duration+"s",quality==="standard"?t("Standard","قياسي"):quality,
      refs && fmt(refs)+t(" ref"," مرجع"),current.audio && (audio?t("Audio","صوت"):t("Silent","صامت"))].filter(Boolean).join(" · "),
  }:null;
  const left=budget-(result?.credits??0);
  return <section id="calculator" className="pg-calc" aria-labelledby="calc-title" tabIndex={-1}>
    <div>
      <h2 id="calc-title"><Calculator size={22}/>{t("Credit calculator","حاسبة الرصيد")}</h2>
      <p>{t("Simulate up to four jobs. No generation or charge.","احسب تكلفة ما يصل إلى أربعة طلبات توليد، لكل طلب نتيجة واحدة. لا يُخصم أي رصيد.")}</p>
      <div className="pg-fields">
        <label>{t("Credit source","مصدر الرصيد")}
          <select value={planId} onChange={e=>setPlanId(e.target.value)}>
            {plans.map(p=><option key={p.id} value={p.id}>{t(...p.name)} · {fmt(p.credits||p.welcomeCredits)}</option>)}
            <option value="custom">{t("Custom balance","رصيد مخصص")}</option>
          </select>
        </label>
        {!plan && <label>{t("Available credits","الرصيد المتاح")}<input type="number" min="0" value={custom} onChange={e=>setCustom(e.target.value)}/></label>}
        {current && <>
          <label>{t("Cloud model","النموذج السحابي")}
            <select dir="ltr" value={current.id} onChange={e=>select(options.find(r=>r.id===e.target.value)!)}>
              {options.map(r=><option key={r.id} value={r.id}>{r.name}</option>)}
            </select>
          </label>
          {!trial && <>
            <label>{t("Resolution","الدقة")}<select value={resolution||current.resolutions[0]} onChange={e=>{setResolution(e.target.value);setQuality("standard");}}>
              {current.resolutions.map(r=><option key={r}>{r}</option>)}
            </select></label>
            {current.quality && <label>{t("Quality","الجودة")}<select value={quality} onChange={e=>setQuality(e.target.value)}>
              <option value="standard">{t("Standard","قياسي")}</option>
              <option disabled={current.quality==="HDR" && resolution==="720p"}>{current.quality}</option>
            </select></label>}
            {duration>0 && <label>{t("Seconds","المدة بالثواني")}<select value={duration} onChange={e=>setDuration(Number(e.target.value))}>
              {current.seconds.map(s=><option key={s}>{s}</option>)}
            </select></label>}
            {current.audio && <label>{t("Audio","الصوت")}<select value={Number(audio)} onChange={e=>setAudio(e.target.value==="1")}>
              <option value="0">{t("Off","بدون")}</option><option value="1">{t("On","مع صوت")}</option>
            </select></label>}
            {current.refs[1]>0 && <label>{t("Reference images","صور مرجعية")}<select value={refs} onChange={e=>setRefs(Number(e.target.value))}>
              {Array.from({length:current.refs[1]-current.refs[0]+1},(_,i)=><option key={i}>{current.refs[0]+i}</option>)}
            </select></label>}
          </>}
          <label>{t("Total outputs","عدد النتائج المطلوبة")}<input type="number" min="1" max={trial?(model==="wan-22"?1:3):4} value={outputs} onChange={e=>setOutputs(e.target.value)}/></label>
        </>}
      </div>
      {current && <strong className="pg-status">{status}</strong>}
      {trial?<><p>{t("Paused · One reviewed grant. Up to three eligible images or one silent 2-second clip. No renewal.","متوقف · منحة واحدة بعد المراجعة. حتى ثلاث صور مؤهلة أو مقطع صامت لثانيتين دون تجديد.")}</p>
        {samples.map(([en,ar,p,a])=><details key={en}><summary>{t(en,ar)}</summary><p>{t(p,a)}</p></details>)}
      </>:<p>{t("Pin a rate and change the model or settings to compare costs. Sandbox rates are separate.","ثبّت التقدير ثم غيّر النموذج أو الإعدادات للمقارنة. تختلف أسعار بيئة الاختبار.")}</p>}
    </div>
    <div className="pg-total" aria-live="polite">
      {error==="catalogue" || (key && error===key)?<p role="alert">{t("Estimate unavailable. Check settings.","التقدير غير متاح. تحقق من الإعدادات.")}</p>:
      !valid?<p role="alert">{t("Check the whole-number balance and output limit.","أدخل رصيدًا صحيحًا وعدد نتائج ضمن الحد المسموح.")}</p>:result?<>
        <small>{t("Estimated spend","الاستهلاك التقديري")}</small>
        <small>{t("Credits per output × outputs","تكلفة النتيجة × عدد النتائج")} · <bdi dir="ltr">{fmt(result.each)} × {fmt(count)}</bdi></small>
        <h3>{fmt(result.credits)} <span>{t("credits",result.credits%100===0?"رصيد":result.credits>=3 && result.credits<=10?"أرصدة":"رصيدًا")}</span></h3>
        <progress value={Math.min(result.credits,budget)} max={budget||1} aria-label={t("Budget used","الرصيد المستخدم")}/>
        <strong className={left<0?"pg-gap":""}>{left<0?t(`Short by ${fmt(-left)} credits`,`العجز في الرصيد: ${fmt(-left)}`):t(`${fmt(left)} credits left`,`الرصيد المتبقي: ${fmt(left)}`)}</strong>
        {!trial && <p>{t(`Up to ${fmt(Math.floor(budget/result.each))} outputs on this balance`,`عدد النتائج التقديري بهذا الرصيد: ${fmt(Math.floor(budget/result.each))}`)}{plan && <><br/>{t(`Daily limit: ${fmt(plan.dailyJobs)} generation requests`,`الحد اليومي: ${fmt(plan.dailyJobs)} طلبًا`)}</>}</p>}
      </>:<p>{t("Calculating…","جارٍ الحساب…")}</p>}
      {!trial && snapshot && <button className="pg-action" onClick={()=>pin(pinned?undefined:snapshot)}>
        {pinned?t("Clear comparison","مسح المقارنة"):t("Pin for comparison","ثبّت للمقارنة")}
      </button>}
      <Link className="pg-link" href={href(locale,"models")}>{t("Smart model selector","اختيار النموذج الذكي")} <ArrowUpRight size={15}/></Link>
    </div>
    {pinned && <div className="pg-versus">
      {[pinned,snapshot].map((item,i)=><div key={i}>
        <small>{i?t("Current","الحالي"):t("Pinned","المثبّت")}</small>
        {item?<><strong><bdi>{item.name}</bdi></strong><span>{item.settings}</span><small>{item.status}</small>
          <b>{fmt(item.each)} {t("credits / output","رصيد لكل نتيجة")}</b></>:t("No estimate","لا يوجد تقدير")}
      </div>)}
    </div>}
  </section>;
}
