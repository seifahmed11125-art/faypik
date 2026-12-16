"use client";

import { scopedFetch, useBrowserScope } from "./browser-scope";
import Image from "next/image";
import { Download, Zap } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { KLEIN, SCHNELL, isWorkersPreset, type WorkersPreset } from "../lib/workers-presets";
import { models } from "../lib/generation";
import { modelTrack } from "../lib/selector";
import { href, pick, type Locale } from "../lib/routes";

type Permit={id:string;maximum:number;preset:WorkersPreset};
type Result={asset:string;neurons:number|null;elapsedMs:number;review:boolean};
const path="/api/generation/workers";

export function WorkersPanel({locale,prompt,compatible}:{
  locale:Locale;prompt:string;compatible:boolean;
}) {
  const scope=useBrowserScope();
  const t=(en:string,ar:string)=>pick(locale,en,ar);
  const [preset,setPreset]=useState<WorkersPreset>(SCHNELL);
  const [access,setAccess]=useState<{operator:boolean;preset:WorkersPreset;quote?:Permit;error?:string}>();
  const revision=useRef(0);
  const [pending,setPending]=useState(false);
  const [failure,setFailure]=useState("");
  const [result,setResult]=useState<Result>();
  const sent=useRef(new Set<string>());
  const [attempted,setAttempted]=useState<ReadonlySet<string>>(new Set());
  useEffect(()=>{
    const ac=new AbortController();
    const ticket=revision.current;
    const url=preset===SCHNELL?path:path+"?preset="+preset;
    scopedFetch(scope,url,{cache:"no-store",signal:ac.signal}).then(async response=>{
      const data=response.ok?await response.json():null;
      if(ticket===revision.current && !ac.signal.aborted && !scope.signal.aborted)
        setAccess(data?.operator===true && data.preset===preset?data:undefined);
    }).catch(()=>{ if(ticket===revision.current && !ac.signal.aborted) setAccess(undefined); });
    return ()=>ac.abort();
  },[scope,preset]);
  if (!access?.operator) return null;
  const klein=preset===KLEIN;
  const checking=access.preset!==preset;
  const quote=!klein && !checking && access.quote?.preset===preset?access.quote:undefined;
  const valid=compatible && prompt.trim().length>0 && prompt.trim().length<=1800;
  const issue=failure || (!checking && access.error!=="klein_disabled"?access.error:"");
  const messages:Record<string,[string,string]>={
    quota_unverified:["Paused until shared quota and maximum usage are verified for a new request.","متوقف حتى التحقق من الحصة المشتركة والحد الأقصى لطلب جديد."],
    quota_exhausted:["Daily Cloudflare quota exhausted. Generation stopped.","نفدت حصة كلاودفلير اليومية. توقف التوليد."],
    rate_limited:["Request limit reached. No automatic retry.","تم بلوغ حد الطلبات. لا إعادة تلقائية."],
    storage_limit:["Check private workspace storage before generating.","تحقق من مساحة التخزين الخاصة قبل التوليد."],
    job_limit:["Workspace generation limit reached.","تم بلوغ حد التوليد لمساحة العمل."],
    generation_disabled:["Operator generation is paused.","توليد المشغّل متوقف."],
    preview:["Preview unavailable. Check your private files.","المعاينة غير متاحة. راجع ملفاتك الخاصة."],
  };
  async function submit() {
    if (!valid || !quote || issue || pending || sent.current.has(quote.id)) return;
    const ticket=revision.current;
    sent.current.add(quote.id);
    setAttempted(new Set(sent.current));
    setPending(true);
    try {
      const response=await scopedFetch(scope,path,{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({prompt:prompt.trim(),permit:quote.id,preset})});
      const data=await response.json();
      if(ticket!==revision.current || scope.signal.aborted) return;
      if (!response.ok || !data.asset) setFailure(data.error||"unavailable");
      else setResult(data);
    } catch { if(ticket===revision.current && !scope.signal.aborted) setFailure("unavailable"); }
    finally { if(ticket===revision.current && !scope.signal.aborted) setPending(false); }
  }
  const url=result?"/api/files/"+result.asset:"";
  return <section className="creative-review" aria-label="Cloudflare Workers AI" aria-busy={pending}>
    <div className="creative-row">
      <strong dir="ltr">{modelTrack["flux-schnell"]} · {klein?"FLUX.2 Klein 4B":models["flux-schnell"].label}</strong>
      <small>{t("Private operator · Cloudflare","مشغّل خاص · كلاودفلير")}</small>
    </div>
    <label>{t("Private experiment","تجربة خاصة")}
      <select dir="ltr" value={preset} onChange={event=>{
        const next=event.target.value;
        if(!isWorkersPreset(next) || next===preset) return;
        revision.current++;
        setAccess({operator:true,preset});
        setPreset(next);
        setResult(undefined);
        setFailure("");
        setPending(false);
      }}>
        <option value={SCHNELL}>FLUX.1 Schnell</option>
        <option value={KLEIN}>FLUX.2 Klein 4B</option>
      </select>
    </label>
    {checking ? <small role="status">{t("Checking permission…","جارٍ التحقق من الإذن…")}</small>
      : klein ? <p role="status">{t("Text to image · 1024 × 1024. Offline contract only. Maximum usage unverified. Execution disabled.",
        "من نص إلى صورة · ١٠٢٤ × ١٠٢٤. الاختبار محلي فقط. الحد الأقصى للاستهلاك غير مؤكّد والتشغيل معطّل.")}</p>
      : result ? <>
      <Image unoptimized src={url} alt={t("Generated FLUX image","صورة مولّدة بنموذج FLUX")} width={1024} height={1024}
        style={{width:"100%",height:"auto",maxHeight:"46vh",objectFit:"contain"}} onError={()=>setFailure("preview")}/>
      <div className="creative-row">
        <span role="status">{t("Generated FLUX image · Saved privately","صورة FLUX مولّدة · محفوظة بشكل خاص")} · {result.elapsedMs} ms
          {result.neurons!==null && " · "+result.neurons.toLocaleString(locale)+" neurons"}</span>
        <a className="button secondary" href={url}><Download size={16}/>{t("Download JPEG","تنزيل JPEG")}</a>
      </div>
      {result.review && <p role="status">{t("Usage review required before another request.","يلزم مراجعة الاستهلاك قبل طلب آخر.")}</p>}
    </> : <>
      <small>{t("One square image · 4 steps · prompt only · no user credits","صورة مربعة واحدة · ٤ خطوات · وصف فقط · دون خصم رصيد")}</small>
      {quote && !issue && attempted.has(quote.id) && !pending &&
        <p role="status">{t("Already attempted. Check private files before review.","سبق إرسال الطلب. راجع الملفات الخاصة قبل المراجعة.")}</p>}
      {quote && !issue && (pending || !attempted.has(quote.id)) && <>
        <p>{t("Single-use permit · only the prompt goes to Cloudflare. Maximum reservation","إذن لمرة واحدة · يُرسل الوصف فقط إلى كلاودفلير. الحد الأقصى للحجز")} · {quote.maximum.toLocaleString(locale)} neurons</p>
        {!valid && <small>{t("Use 1:1, one output, automatic seed, no reference and a prompt of 1–1,800 characters.","اختر ١:١ ونتيجة واحدة وبذرة تلقائية دون مرجع ووصفًا من ١ إلى ١٨٠٠ حرف.")}</small>}
        {pending && <progress aria-label={t("Generating","جارٍ التوليد")}/>}
        <button className="button primary" type="button" disabled={!valid || pending} onClick={submit}>
          <Zap size={16}/>{pending?t("Generating and saving…","جارٍ التوليد والحفظ…"):t("Generate once on Cloudflare","توليد مرة واحدة عبر كلاودفلير")}
        </button>
      </>}
    </>}
    {(issue || result) && <a className="text-link" href={href(locale,"files")}>{t("Private files","الملفات الخاصة")}</a>}
    {issue && <p role="alert">{messages[issue]?t(...messages[issue]):t("No confirmed result. Check private files before requesting review. No automatic retry.","لم تتأكد النتيجة. راجع ملفاتك الخاصة قبل طلب المراجعة. لا إعادة تلقائية.")}</p>}
  </section>;
}
