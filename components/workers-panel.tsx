"use client";

import { scopedFetch, useBrowserScope } from "./browser-scope";
import Image from "next/image";
import { Download, Zap } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { models } from "../lib/generation";
import { modelTrack } from "../lib/selector";
import { href, pick, type Locale } from "../lib/routes";

type Permit={id:string;maximum:number};
type Result={asset:string;neurons:number|null;elapsedMs:number;review:boolean};
const path="/api/generation/workers";

export function WorkersPanel({locale,prompt,compatible}:{
  locale:Locale;prompt:string;compatible:boolean;
}) {
  const scope=useBrowserScope();
  const t=(en:string,ar:string)=>pick(locale,en,ar);
  const [access,setAccess]=useState<{operator:boolean;quote?:Permit;error?:string}>();
  const [pending,setPending]=useState(false);
  const [failure,setFailure]=useState("");
  const [result,setResult]=useState<Result>();
  const sent=useRef(false);
  useEffect(()=>{
    const ac=new AbortController();
    scopedFetch(scope,path,{cache:"no-store",signal:ac.signal}).then(async response=>{
      if (response.ok) setAccess(await response.json());
    }).catch(()=>{ /* Never expose operator controls if authorization is unavailable. */ });
    return ()=>ac.abort();
  },[scope]);
  if (!access?.operator) return null;
  const quote=access.quote;
  const valid=compatible && prompt.trim().length>0 && prompt.trim().length<=1800;
  const issue=failure || access.error;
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
    if (!valid || !quote || sent.current) return;
    sent.current=true;
    setPending(true);
    try {
      const response=await scopedFetch(scope,path,{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({prompt:prompt.trim(),permit:quote.id})});
      const data=await response.json();
      if (!response.ok || !data.asset) setFailure(data.error||"unavailable");
      else setResult(data);
    } catch { setFailure("unavailable"); }
    finally { setPending(false); }
  }
  const url=result?"/api/files/"+result.asset:"";
  return <section className="creative-review" aria-label="Cloudflare Workers AI" aria-busy={pending}>
    <div className="creative-row">
      <strong dir="ltr">{modelTrack["flux-schnell"]} · {models["flux-schnell"].label}</strong>
      <small>{t("Private operator · Cloudflare","مشغّل خاص · كلاودفلير")}</small>
    </div>
    {result ? <>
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
      {quote && !issue && <>
        <p>{t("Only the prompt goes to Cloudflare. Maximum reservation","يُرسل الوصف فقط إلى كلاودفلير. الحد الأقصى للحجز")} · {quote.maximum.toLocaleString(locale)} neurons</p>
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
