"use client";

import {useCallback,useEffect,useRef,useState} from "react";
import Image from "next/image";
import Link from "next/link";
import {useRouter,useSearchParams} from "next/navigation";
import {ArrowLeft,ArrowUpRight,Download,ImagePlus,Layers,LoaderCircle,ShieldCheck,X} from "lucide-react";
import {useBrowserScope} from "./browser-scope";
import {forget,recall,remember} from "./image-transfer";
import {portraitMask,stages,type Stage} from "./portrait";
import {ToolViewport} from "./tool-viewport";
import {ToolControls} from "./tool-controls";
import {imageTools,utility,utilities,type LocalTool} from "../lib/image-tool-registry";
import {inspect,initial,render,bytes,type Box,type Output,type Settings,type Source} from "../lib/image-operations";
import {download,encode,importImage,validSize} from "../lib/raster";
import {blank,layer,saveDesigns} from "../lib/design";
import {href,pick,type Locale} from "../lib/routes";
import "./image-tools.css";

export function ImageTools({locale,portrait=false}:{locale:Locale;portrait?:boolean}){
  const params=useSearchParams();
  const tool=portrait?"portrait":utility(params.get("tool"))??"resize";
  const transferred=params.get("via")==="local";
  // A transfer into the same tool still owns a separate set of jobs and object URLs.
  return <Workspace key={tool+":"+transferred} tool={tool} locale={locale} transferred={transferred}/>;
}

async function sample(art:string,portrait:boolean,signal:AbortSignal){
  const res=await fetch("/art/"+art+".webp",{signal,credentials:"omit",redirect:"error"});
  if(!res.ok)throw Error();
  let blob=await res.blob();
  if(portrait){
    signal.throwIfAborted();
    const image=await createImageBitmap(blob);
    const c=document.createElement("canvas");
    c.width=image.width;c.height=image.height;
    try{
      signal.throwIfAborted();
      c.getContext("2d")!.drawImage(image,0,0);
      blob=await encode(c,"png",100);
    }finally{image.close();c.width=c.height=0}
  }
  return new File([blob],"sample."+(portrait?"png":"webp"),{type:portrait?"image/png":"image/webp"});
}

function Workspace({locale,tool,transferred}:{locale:Locale;tool:LocalTool;transferred:boolean}){
  const scope=useBrowserScope(),router=useRouter(),input=useRef<HTMLInputElement>(null);
  const t=(en:string,ar:string)=>pick(locale,en,ar);
  const meta=imageTools[tool],portrait=tool==="portrait",Icon=meta.icon;
  const [source,setSource]=useState<Source>(),[settings,setSettings]=useState<Settings>();
  const [result,setResult]=useState<Output>(),[stage,setStage]=useState<Stage>();
  const [error,setError]=useState(""),[notice,setNotice]=useState("");
  const [over,setOver]=useState(false);
  const sourceLife=useRef<AbortController|null>(null);
  const resultLife=useRef<AbortController|null>(null);
  const pending=useRef<AbortController|null>(null);
  const limits=portrait?t("JPEG or PNG · 12 MiB · 6 MP · up to 4096 px · 4:1 max","JPEG أو PNG · ١٢ ميبيبايت · ٦ ميغابكسل · حتى ٤٠٩٦ بكسل ونسبة ٤:١"):
    t("JPEG, PNG or WebP · 20 MiB · 40 MP","JPEG أو PNG أو WebP · ٢٠ ميبيبايت · ٤٠ ميغابكسل");
  const size=settings?.size;
  const valid=size && validSize(size.w)&&validSize(size.h);
  const compatible=result && result.blob.size<=20*1024**2;

  function begin(phase:Stage){
    const job=new AbortController();
    pending.current=job;setStage(phase);setError("");setNotice("");
    return job;
  }
  function finish(job:AbortController){
    if(pending.current===job){pending.current=null;setStage(undefined)}
  }
  function cancel(){
    pending.current?.abort();pending.current=null;setStage(undefined);setOver(false);
    setNotice(t("Cancelled","تم الإلغاء"));
  }
  const edit=useCallback((changes:Partial<Settings>={})=>{
    resultLife.current?.abort();resultLife.current=null;setResult(undefined);setError("");setNotice("");
    setSettings(prev=>prev?{...prev,...changes}:prev);
  },[]);
  const openPicker=useCallback(()=>input.current?.click(),[]);
  function clear(){
    cancel();sourceLife.current?.abort();sourceLife.current=null;forget(scope);edit();setSource(undefined);setSettings(undefined);
  }
  const crop=useCallback((box:Box)=>edit({box,size:{w:box.w,h:box.h}}),[edit]);
  async function choose(file:File|"sample",restore=false){
    if(scope.signal.aborted||stage==="save")return;
    pending.current?.abort();
    const job=begin("read");
    try{
      const f=file==="sample"?await sample(meta.art,portrait,job.signal):file;
      const next=await inspect(f,portrait,job.signal);
      job.signal.throwIfAborted();
      if(!restore)forget(scope);
      sourceLife.current?.abort();resultLife.current?.abort();resultLife.current=null;sourceLife.current=job;
      setSource(next);setSettings(initial(tool,next));setResult(undefined);
    }catch{
      if(!job.signal.aborted){
        job.abort();setError(t("Could not open this image. Check the format and limits.","تعذّر فتح الصورة. تحقق من الصيغة والحجم.")+" "+limits);
      }
    }finally{finish(job)}
  }

  useEffect(()=>{
    let live=true;
    const release=()=>{
      live=false;pending.current?.abort();sourceLife.current?.abort();resultLife.current?.abort();
    };
    scope.signal.addEventListener("abort",release,{once:true});
    queueMicrotask(()=>{
      if(!live||scope.signal.aborted)return;
      const file=recall(scope,tool);
      if(file)void choose(file,true);
      else if(transferred)setError(t("This transfer expired. Choose the file again or reopen it from the previous tool.","انتهت صلاحية النقل. اختر الملف مجددًا أو أعد إرساله من الأداة السابقة."));
    });
    return ()=>{release();scope.signal.removeEventListener("abort",release)};
    // This effect runs only when entering a tool in a verified scope.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[scope,tool,transferred]);

  async function process(){
    if(!source||!settings||!valid||pending.current||scope.signal.aborted)return;
    const job=begin(portrait?"load":"export"),start=performance.now();
    try{
      const blob=portrait?await portraitMask(source,job.signal,s=>{if(!job.signal.aborted)setStage(s)}):await render(source,settings);
      job.signal.throwIfAborted();
      const url=URL.createObjectURL(blob);
      job.signal.addEventListener("abort",()=>URL.revokeObjectURL(url),{once:true});
      resultLife.current=job;
      setResult({...settings.size,blob,url,ms:performance.now()-start,format:settings.format});
    }catch(e){
      if(job.signal.aborted)return;
      const code=e instanceof Error?e.message:"";
      setError(code==="integrity"?t("Model integrity check failed. Replace local weights.","فشل التحقق من سلامة النموذج. أعد تثبيت ملفاته."):
        code==="unsupported"?t("Use a browser with WASM SIMD and OffscreenCanvas.","استخدم متصفحًا يدعم WASM SIMD وOffscreenCanvas."):
        code==="load"?t("Local engine unavailable. Check the MODNet installation.","المحرك المحلي غير متاح. تحقق من تثبيت MODNet."):
        t("Could not process this image. Try a smaller file or another format.","تعذّرت المعالجة. جرّب ملفًا أصغر أو صيغة أخرى."));
    }finally{finish(job)}
  }
  async function save(){
    if(!result||pending.current||scope.signal.aborted)return;
    const job=begin("save");
    try{
      const {src}=await importImage(result.blob);
      job.signal.throwIfAborted();
      const {w,h}=result,doc=blank(w,h);
      doc.name=portrait?t("Portrait cutout","صورة شخصية معزولة"):t(meta.name[0],meta.name[1]);
      doc.layers.push(layer("image",w/2,h/2,w,h,{src,fit:true}));
      await saveDesigns(scope,[doc]);job.signal.throwIfAborted();
      router.push(href(locale,"canvas",{design:doc.id}));
    }catch{
      if(!job.signal.aborted)setError(t("Cannot save locally. Download instead.","تعذّر الحفظ محليًا. نزّل الملف."));
    }finally{finish(job)}
  }
  function navigate(target:LocalTool){
    if(scope.signal.aborted||pending.current||target===tool)return;
    const file=result?new File([result.blob],"filuma."+result.format,{type:result.blob.type}):source?.file;
    if(!file){history.pushState(null,"","?tool="+target);return}
    if(source && !recall(scope,tool))history.replaceState(remember(scope,tool,source.file),"",location.href);
    history.pushState(remember(scope,target,file),"","?tool="+target+"&via=local");
  }
  const saving=result && source ? 100*(1-result.blob.size/source.file.size):0;
  return <section className={"iw"+(portrait?" portrait":"")}>
    <header className="iw-head">
      <Link className="iw-back" href={href(locale,"tools",{section:"free"})} aria-label={t("Free tools","أدوات مجانية")}><ArrowLeft size={18}/></Link>
      <h1>{t(meta.name[0],meta.name[1])}</h1>
      <span className="iw-tag"><ShieldCheck size={15}/>{portrait?t("Local experiment","تجربة محلية"):t("On device","على جهازك")}</span>
      {!portrait && <nav aria-label={t("Image tools","أدوات الصور")}>{utilities.map(id=>{
        const item=imageTools[id],Glyph=item.icon;
        return <button key={id} disabled={!!stage||!!result&&!compatible} aria-current={tool===id?"page":undefined} onClick={()=>navigate(id)}><Glyph size={16}/>{t(item.name[0],item.name[1])}</button>
      })}</nav>}
    </header>
    <div className="iw-body" data-over={over}
      onDragOver={e=>{e.preventDefault();setOver(true)}} onDragLeave={e=>{if(!(e.relatedTarget instanceof Node)||!e.currentTarget.contains(e.relatedTarget))setOver(false)}}
      onDrop={e=>{e.preventDefault();setOver(false);const f=e.dataTransfer.files[0];if(f)void choose(f)}}>
      <ToolViewport key={result?.url||source?.url||"empty"} locale={locale} source={source} result={result}
        portrait={portrait} crop={tool==="crop"?settings?.box:undefined} change={crop} busy={!!stage} choose={openPicker}/>
      <aside className="iw-panel">
        <div className="iw-row">
          <strong><Icon size={18}/>{portrait?"MODNet · FP32":t(meta.name[0],meta.name[1])}</strong>
          {source && <button className="iw-text" disabled={!!stage} onClick={clear}><X size={16}/>{t("Clear","مسح")}</button>}
        </div>
        {(!source||!result&&(portrait||tool==="resize")) && <p>{t(meta.detail[0],meta.detail[1])}</p>}
        <input ref={input} hidden type="file" accept={portrait?"image/jpeg,image/png":"image/jpeg,image/png,image/webp"}
          onChange={e=>{const f=e.target.files?.[0];e.target.value="";if(f)void choose(f)}}/>
        {!result && <button className={"button "+(source?"secondary":"primary")} disabled={!!stage} onClick={openPicker}>
          <ImagePlus size={17}/>{source?t("Replace image","استبدال الصورة"):portrait?t("Choose photo","اختر صورة"):t("Choose image","اختر صورة")}</button>}
        {!source && <>
          <small>{limits}</small>
          <button className="iw-sample" disabled={!!stage} onClick={()=>choose("sample")}>
            <Image src={"/art/"+meta.art+".webp"} alt="" width={62} height={54}/>
            {t("Try a sample","جرّب صورة جاهزة")}<ArrowUpRight size={17}/>
          </button>
        </>}
        {portrait && !result && <details className="iw-info" open={!source}><summary>{t("First use on this device","التشغيل الأول على هذا الجهاز")}</summary><small>{t("First run · 26 MB model + 11.3 MB runtime","أول تشغيل · ٢٦ ميغابايت للنموذج و١١٫٣ للتشغيل")}</small></details>}
        {source && settings && !result && <fieldset disabled={!!stage}>
          <div className="iw-row"><small>{t("Original","الأصل")}</small><bdi>{source.w} × {source.h} · {bytes(source.file.size)}</bdi></div>
          <ToolControls {...{locale,tool,source,settings,crop}} onChange={edit}/>
          {!valid && <p role="alert">{t("Each side must be 1–4096 px. Crop or resize first.","يجب أن يتراوح كل ضلع بين ١ و٤٠٩٦ بكسل. قصّ الصورة أو غيّر حجمها أولًا.")}</p>}
          {valid && !portrait && <div className="iw-row"><small>{t("Output","الناتج")}</small><bdi>{size.w} × {size.h} px</bdi></div>}
        </fieldset>}
        {result && source && <div className="iw-row"><bdi>{bytes(source.file.size)} → {bytes(result.blob.size)}</bdi><bdi>{result.format.toUpperCase()}</bdi></div>}
        {result && tool==="compress" && <p>{Math.abs(saving).toFixed(1)}% {saving>=0?t("smaller","أصغر"):t("larger · try lower quality","أكبر · خفّض الجودة")}</p>}
        {error && <p role="alert">{error}</p>}
        {(source||stage) && <div className="iw-action" data-result={!!result}>
          <div role="status" className="iw-status">{stage?<><LoaderCircle size={17}/>{t(stages[stage][0],stages[stage][1])}</>:notice || (result && <>
          {t("Ready","جاهز")} · <bdi>{result.w} × {result.h} · {(result.ms/1000).toFixed(2)} s</bdi></>)}</div>
          {stage && stage!=="save"?<button className="button secondary" onClick={cancel}>{t("Cancel","إلغاء")}</button>:
          result?<button className="button primary" disabled={!!stage} onClick={()=>download(scope.signal,result.blob,(portrait?"portrait":"filuma")+"."+result.format)}>
              <Download size={17}/>{t("Download","تنزيل")} {result.format.toUpperCase()}</button>:
            <button className="button primary" disabled={!valid} onClick={process}>{t(meta.action[0],meta.action[1])}</button>}
        </div>}
        {result && <><div className="iw-revise">
            <button title={t("Return to the source and adjust settings","العودة إلى الأصل لضبط الإعدادات")} disabled={!!stage} onClick={()=>edit()}>{t("Edit original","تعديل الأصل")}</button>
            <button disabled={!!stage} onClick={openPicker}>{t("Replace image","استبدال الصورة")}</button></div>
            {compatible?<><strong className="iw-continue">{t("Continue with result","متابعة تعديل النتيجة")}</strong>
              <button className="button secondary" disabled={!!stage} onClick={save}><Layers size={17}/>{t("Save to Creative Canvas","حفظ في لوحة التصميم")}</button>
              <div className="iw-next">{utilities.filter(id=>id!==tool).map(id=>
                <button key={id} disabled={!!stage} onClick={()=>navigate(id)}>{t(imageTools[id].name[0],imageTools[id].name[1])}<ArrowUpRight size={14}/></button>)}</div>
            </>:<small>{t("Over 20 MiB. Download or reduce the size to continue.","يتجاوز الملف ٢٠ ميبيبايت. نزّله أو قلّل حجمه للمتابعة.")}</small>}
          </>}
        <small className="iw-private"><ShieldCheck size={15}/>{t("No upload · 0 credits","دون رفع · بلا رصيد")}</small>
      </aside>
    </div>
  </section>;
}
