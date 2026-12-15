"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Download, ImagePlus, Layers, ScanLine } from "lucide-react";
import { type Locale, href, pick } from "../lib/routes";
import { blank, layer, saveDesigns } from "../lib/design";
import { download, importImage } from "../lib/raster";
import { useBrowserScope } from "./browser-scope";
import "./portrait.css";

type Photo = {file:File; url:string; width:number; height:number};
type Result = {png:Blob; url:string; total:number};

// Bound the raster before allocating a decoder. Reject unknown or unusually long headers.
async function check(file:File) {
  if (file.size>12*1024**2) throw Error();
  const v=new DataView(await file.slice(0,524288).arrayBuffer());
  let w=0,h=0;
  if(file.type==="image/png" && v.getUint32(0)===0x89504e47 && v.getUint32(4)===0x0d0a1a0a && v.getUint32(12)===0x49484452){
    w=v.getUint32(16);h=v.getUint32(20);
  } else if(file.type==="image/jpeg" && v.getUint16(0)===0xffd8){
    for(let p=2;p+9<v.byteLength && v.getUint8(p)===255;){
      const marker=v.getUint8(p+1);
      if(marker===255){p++;continue;}
      if([192,193,194].includes(marker)){h=v.getUint16(p+5);w=v.getUint16(p+7);break;}
      if(marker===218 || marker===217) break;
      p+=2+v.getUint16(p+2);
    }
  }
  if(!w || !h || Math.max(w,h)>4096 || w*h>6000000 || Math.max(w,h)>4*Math.min(w,h)) throw Error();
  const image=await createImageBitmap(file);
  const {width,height}=image;
  image.close();
  if(width*height!==w*h) throw Error();
  return {width,height};
}

export function Portrait({locale}:{locale:Locale}) {
  const t=(en:string,ar:string)=>pick(locale,en,ar);
  const scope=useBrowserScope(), router=useRouter();
  const [photo,setPhoto]=useState<Photo>();
  const [result,setResult]=useState<Result>();
  const [split,setSplit]=useState(0);
  const [solid,setSolid]=useState(false);
  const [error,setError]=useState("");
  const phases={
    read:t("Checking photo…","جارٍ فحص الصورة…"),
    load:t("Loading and verifying MODNet…","جارٍ تحميل النموذج والتحقق منه…"),
    prepare:t("Preparing local runtime…","جارٍ تجهيز بيئة التشغيل…"),
    infer:t("Separating portrait…","جارٍ عزل الشخص…"),
    export:t("Creating transparent PNG…","جارٍ تجهيز الصورة الشفافة…"),
    save:t("Saving in this workspace…","جارٍ الحفظ في مساحة العمل…"),
  };
  const [phase,setPhase]=useState<keyof typeof phases>();
  const current=useRef<AbortController|null>(null);
  useEffect(()=>{
    const clear=()=>current.current?.abort();
    scope.signal.addEventListener("abort",clear);
    return ()=>{clear();scope.signal.removeEventListener("abort",clear);};
  },[scope]);

  function reset(){
    current.current?.abort();
    setPhoto(undefined);setResult(undefined);setError("");setPhase(undefined);setSplit(0);setSolid(false);
  }

  async function choose(file?:File) {
    if(!file || scope.signal.aborted || phase==="save") return;
    reset();
    const job=new AbortController();
    current.current=job;
    setPhase("read");
    try {
      const size=await check(file);
      if(job.signal.aborted) return;
      const url=URL.createObjectURL(file);
      job.signal.addEventListener("abort",()=>URL.revokeObjectURL(url));
      setPhoto({file,url,...size});
    } catch {
      if(!job.signal.aborted) setError(t("Choose a valid portrait within the limits below.","اختر صورة شخصية صالحة ضمن الحدود أدناه."));
    } finally {
      if(!job.signal.aborted) setPhase(undefined);
    }
  }

  function start(){
    const job=current.current;
    if(!photo || !job || job.signal.aborted || phase || result) return;
    setError("");setPhase("load");
    const fail=(reason?:string)=>{
      if(job.signal.aborted) return;
      setPhase(undefined);
      setError(reason==="integrity"?t("Model integrity check failed. Replace the local weights.","فشل التحقق من سلامة النموذج. أعد تثبيت ملفاته."):
        reason==="load"?t("Missing local assets. Run the MODNet setup first.","ملفات النموذج غير متاحة. شغّل إعداد MODNet أولًا."):
        t("Local processing failed. Try a smaller photo in a browser with WASM SIMD support.","تعذّرت المعالجة المحلية. جرّب صورة أصغر في متصفح يدعم WASM SIMD."));
    };
    try {
      const worker=new Worker("/portrait-worker.js",{type:"module"});
      const timer=setTimeout(()=>{stop();fail();},90000);
      function stop(){
        worker.terminate();clearTimeout(timer);job?.signal.removeEventListener("abort",stop);
      }
      job.signal.addEventListener("abort",stop);
      worker.onerror=()=>{stop();fail();};
      worker.onmessage=({data})=>{
        if(job.signal.aborted) return;
        if(data.stage){setPhase(data.stage);return;}
        stop();
        if(!data.png || data.width!==photo.width || data.height!==photo.height) return fail(data.error);
        const url=URL.createObjectURL(data.png);
        job.signal.addEventListener("abort",()=>URL.revokeObjectURL(url));
        setResult({png:data.png,url,total:data.total});setPhase(undefined);
      };
      worker.postMessage({file:photo.file});
    } catch {fail();}
  }

  async function send(){
    const job=current.current;
    if(!result || !photo || !job || job.signal.aborted || phase) return;
    setPhase("save");setError("");
    try {
      const {src}=await importImage(result.png);
      job.signal.throwIfAborted();
      const {width:w,height:h}=photo;
      const doc=blank(w,h);
      doc.name=t("Portrait cutout","صورة شخصية معزولة");
      doc.layers.push(layer("image",w/2,h/2,w,h,{src,fit:true}));
      await saveDesigns(scope,[doc]);
      job.signal.throwIfAborted();
      router.push(href(locale,"canvas",{design:doc.id}));
    } catch {
      if(!job.signal.aborted) setError(t("Cannot save locally. Download the PNG instead.","تعذّر الحفظ محليًا. نزّل ملف PNG."));
    } finally {
      if(!job.signal.aborted) setPhase(undefined);
    }
  }

  const limits=t("JPEG or PNG · 12 MiB · 6 MP · max 4096 px per side · up to 4:1","JPEG أو PNG · حتى ١٢ ميبيبايت و٦ ميغابكسل · أقصى ضلع ٤٠٩٦ بكسل ونسبة ٤:١");
  return <section className="portrait">
    <Link className="tg-back" href={href(locale,"tools",{section:"free"})}><ArrowLeft size={16}/>{t("Free tools","أدوات مجانية")}</Link>
    <h1>{t("Portrait background removal","إزالة خلفية الصور الشخصية")}</h1>
    <div className="portrait-space" onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();void choose(e.dataTransfer.files[0]);}}>
      <div className="portrait-stage">
        {photo?<div className="portrait-frame" style={{aspectRatio:photo.width/photo.height,width:"min(100%, "+(55*photo.width/photo.height)+"vh)",background:solid?"#748990":undefined}}>
          {result && <Image unoptimized fill src={result.url} alt={t("Transparent cutout","صورة معزولة")}/>}
          <Image unoptimized fill src={photo.url} alt={t("Original portrait","الصورة الأصلية")} style={{clipPath:result?"inset(0 "+(100-split)+"% 0 0)":undefined}}/>
        </div>:<><ImagePlus size={44}/><strong>{t("Drop a portrait here","أفلت صورة شخصية هنا")}</strong></>}
        {result && <label className="portrait-slider">{t("Cutout","المعزولة")}<input dir="ltr" type="range" value={split} onChange={e=>setSplit(+e.target.value)} aria-label={t("Compare original","مقارنة بالأصل")}/>{t("Original","الأصل")}</label>}
      </div>
      <div className="portrait-panel">
        <strong>MODNet · {t("Local experiment","تجربة محلية")}</strong>
        <p>{t("For people, not products. Fine strands and props may disappear. Your photo stays on this device.","للأشخاص فقط. قد تختفي خصل الشعر الرفيعة وبعض الملحقات. تبقى صورتك على جهازك.")}</p>
        <small>{t("0 credits · First run loads 26 MB of weights and 11.3 MB of runtime.","بلا رصيد · يُحمّل أول تشغيل ٢٦ ميغابايت للنموذج و١١٫٣ ميغابايت للتشغيل.")}</small>
        <label className="button secondary">{t("Choose photo","اختر صورة")}<input type="file" disabled={!!phase} accept="image/jpeg,image/png" onChange={e=>{void choose(e.target.files?.[0]);e.target.value="";}}/></label>
        <small>{limits}</small>
        <div role="status">{phase?phases[phase]:photo && <bdi>{photo.width} × {photo.height} px {result && " · "+(result.total/1000).toFixed(2)+" s"}</bdi>}</div>
        {error && <p role="alert">{error}</p>}
        {phase && phase!=="save"?<button className="button secondary" onClick={reset}>{t("Cancel and clear","إلغاء ومسح")}</button>:result?<>
          <button className="button secondary" aria-pressed={solid} onClick={()=>setSolid(!solid)}>{t("Solid preview","معاينة بخلفية سادة")}</button>
          <button className="button primary" onClick={()=>download(scope.signal,result.png,"portrait.png")}><Download size={17}/>{t("Download PNG","تنزيل PNG")}</button>
          <button className="button secondary" disabled={!!phase} onClick={send}><Layers size={17}/>{t("Save to Creative Canvas","حفظ في لوحة التصميم")}</button>
        </>:<button className="button primary" disabled={!photo} onClick={start}><ScanLine size={18}/>{t("Remove background","إزالة الخلفية")}</button>}
        {photo && !phase && <button className="button secondary" onClick={reset}>{t("Clear photo","مسح الصورة")}</button>}
      </div>
    </div>
  </section>;
}
