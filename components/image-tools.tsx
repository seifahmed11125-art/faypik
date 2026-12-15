"use client";

import { useBrowserScope } from "./browser-scope";
import Link from "next/link";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { Crop, Download, ImagePlus, RefreshCcw } from "lucide-react";
import { clamp } from "../lib/design";
import { download, encode, importImage, validSize, type Format } from "../lib/raster";
import { href, pick, type Locale } from "../lib/routes";
import { FormatPicker } from "./canvas-editor";

type Box={x:number;y:number;w:number;h:number};
const bytes=(value:number)=>value>=1048576 ? (value/1048576).toFixed(2)+" MB" : (value/1024).toFixed(1)+" KB";

export function ImageTools({locale}:{locale:Locale}) {
  const scope=useBrowserScope();
  const t=(en:string,ar:string)=>pick(locale,en,ar);
  const [source,setSource]=useState<{file:File;image:HTMLImageElement}>();
  const [box,setBox]=useState<Box>({x:0,y:0,w:1,h:1});
  const [size,setSize]=useState({w:1,h:1});
  const [linked,link]=useState(true);
  const [fit,setFit]=useState(true);
  const [showOutput,show]=useState(false);
  const outputPreview=useRef<HTMLCanvasElement>(null);
  const [format,setFormat]=useState<Format>("webp");
  const [quality,setQuality]=useState(82);
  const [result,setResult]=useState<Blob>();
  const [error,setError]=useState(false);
  const [busy,setBusy]=useState(false);
  const preview=useRef<HTMLCanvasElement>(null);
  const start=useRef<{x:number;y:number}|null>(null);
  const w=source?.image.naturalWidth ?? 1,h=source?.image.naturalHeight ?? 1;

  useEffect(()=>{
    if(!source||!preview.current) return;
    const canvas=preview.current;
    const factor=Math.min(1,1400/Math.max(w,h));
    canvas.width=Math.round(w*factor);canvas.height=Math.round(h*factor);
    const ctx=canvas.getContext("2d")!;
    ctx.drawImage(source.image,0,0,canvas.width,canvas.height);
  },[source,w,h]);

  useEffect(()=>{
    if(!result || !showOutput) return;
    let stale=false;
    createImageBitmap(result).then(bitmap=>{
      const canvas=outputPreview.current;
      if(canvas && !stale) {
        const scale=Math.min(1,1600/Math.max(bitmap.width,bitmap.height));
        canvas.width=Math.max(1,Math.round(bitmap.width*scale));
        canvas.height=Math.max(1,Math.round(bitmap.height*scale));
        canvas.getContext("2d")?.drawImage(bitmap,0,0,canvas.width,canvas.height);
      }
      bitmap.close();
    }).catch(()=>{if(!stale)setError(true);});
    return ()=>{stale=true;};
  },[result,showOutput]);

  function crop(next:Box) {
    setResult(undefined);
    setBox(next);
    const ratio=Math.min(1,4096/Math.max(next.w,next.h));
    setSize({w:Math.max(1,Math.round(next.w*ratio)),h:Math.max(1,Math.round(next.h*ratio))});
  }

  function point(e:PointerEvent<HTMLDivElement>) {
    const rect=e.currentTarget.getBoundingClientRect();
    return {x:clamp(Math.round((e.clientX-rect.left)*w/rect.width),0,w),y:clamp(Math.round((e.clientY-rect.top)*h/rect.height),0,h)};
  }
  async function process() {
    if(!source) return;
    setBusy(true);setError(false);
    try {
      const output=document.createElement("canvas");
      output.width=size.w;output.height=size.h;
      const ctx=output.getContext("2d")!;
      if(format==="jpeg"){ctx.fillStyle="#ffffff";ctx.fillRect(0,0,size.w,size.h);}
      ctx.imageSmoothingQuality="high";
      const scale=(fit ? Math.min : Math.max)(size.w/box.w,size.h/box.h);
      const dw=box.w*scale,dh=box.h*scale;
      ctx.drawImage(source.image,box.x,box.y,box.w,box.h,(size.w-dw)/2,(size.h-dh)/2,dw,dh);
      setResult(await encode(output,format,quality)); show(true);
    } catch {setError(true);} finally {setBusy(false);}
  }

  return <div className="artdesk">
    <header className="ad-row"><h1>{t("Free image tools","أدوات الصور المجانية")}</h1>
      <Link className="text-link" href={href(locale,"canvas")}>{t("Creative Canvas","لوحة التصميم")}</Link>
    </header>
    <p>{t("Crop, resize, compress and convert in this browser. No uploads or credits.","قص وتغيير حجم وضغط وتحويل داخل المتصفح. بدون رفع ملفات أو خصم رصيد.")}</p>
    <div className="ad-row ad-toolbar">
      <label className="ad-import"><ImagePlus/>{t("Choose image","اختر صورة")}
        <input type="file" accept="image/png,image/jpeg,image/webp" disabled={busy} onChange={async e=>{
          const file=e.target.files?.[0];e.target.value="";
          if(!file)return;
          setBusy(true);setError(false);setResult(undefined);
          try {
            const {image}=await importImage(file);
            setSource({image,file});crop({x:0,y:0,w:image.naturalWidth,h:image.naturalHeight});
          } catch {setError(true);} finally {setBusy(false);}
        }}/>
      </label>
      {source && <span>{t("Original","الأصل")} · <bdi>{w} × {h} · {bytes(source.file.size)}</bdi></span>}
    </div>
    {error && <p role="alert">{t("Processing failed. Try a PNG, JPEG or WebP under 20 MB and 40 MP.","تعذرت المعالجة. جرّب PNG أو JPEG أو WebP أقل من ٢٠ ميجابايت و٤٠ ميجابكسل.")}</p>}
    <div className="ad-layout">
      <div className="ad-workspace">
        <div className="ad-row ad-view">
          <strong>{result && showOutput ? t("Output preview","معاينة الناتج") : t("Crop preview","معاينة القص")}</strong>
          {result && <button onClick={()=>show(!showOutput)}>{showOutput ? t("Edit crop","تعديل القص") : t("View output","عرض الناتج")}</button>}
        </div>
        <div className="ad-stage">
          {result && showOutput && <div className="ad-output" style={{width:"min(100cqw, "+100*size.w/size.h+"cqh)",aspectRatio:size.w/size.h}}>
            <canvas ref={outputPreview}/>
          </div>}
          {source ? <div hidden={!!result && showOutput} className="ad-crop" dir="ltr" style={{width:"min(100cqw, "+100*w/h+"cqh)",aspectRatio:w/h}}
            onPointerDown={e=>{if(!busy && e.isPrimary){start.current=point(e);e.currentTarget.setPointerCapture(e.pointerId);}}}
            onLostPointerCapture={()=>{start.current=null;}}
            onPointerMove={e=>{
              if(!start.current||!e.isPrimary||busy)return;
              const {x,y}=point(e),p=start.current;
              if(x!==p.x && y!==p.y)crop({x:Math.min(p.x,x),y:Math.min(p.y,y),w:Math.abs(p.x-x),h:Math.abs(p.y-y)});
            }}>
            <canvas ref={preview}/>
            <i style={{left:box.x/w*100+"%",top:box.y/h*100+"%",width:box.w/w*100+"%",height:box.h/h*100+"%"}}/>
          </div> : <div className="ad-empty"><Crop/>{t("Select a PNG, JPEG or WebP","اختر PNG أو JPEG أو WebP")}</div>}
        </div>
        <small hidden={!!result && showOutput}>{t("Drag on the image to crop or enter pixel values.","اسحب على الصورة للقص أو أدخل القيم بالبكسل.")}</small>
      </div>
      <fieldset className="ad-panel" disabled={!source||busy}>
        <div className="ad-row"><h2>{t("Crop","قص")}</h2>
          <button onClick={()=>crop({x:0,y:0,w,h})}><RefreshCcw/>{t("Reset","إعادة ضبط")}</button></div>
        <div className="ad-pair">{(["x","y","w","h"] as const).map((key,i)=>
          <label key={key}>{t(["Left","Top","Crop width","Crop height"][i],["اليسار","الأعلى","عرض القص","ارتفاع القص"][i])}
            <input type="number" value={box[key]} onChange={e=>{
              const next={...box,[key]:clamp(Math.round(+e.target.value),i<2?0:1,[w-1,h-1,w,h][i])};
              next.w=Math.min(next.w,w-next.x);next.h=Math.min(next.h,h-next.y);
              crop(next);
            }}/>
          </label>)}</div>
        <h2>{t("Resize · up to 4096 px","الحجم · حتى ٤٠٩٦ بكسل")}</h2>
        <div className="ad-pair">{(["w","h"] as const).map(key=>
          <label key={key}>{key==="w"?t("Output width","عرض الناتج"):t("Output height","ارتفاع الناتج")}
            <input type="number" min={1} max={4096} value={size[key]||""} onChange={e=>{
              setResult(undefined);
              const value=+e.target.value, other=key==="w"?"h":"w";
              setSize({...size,[key]:value,...(linked && {[other]:Math.max(1,Math.round(value*box[other]/box[key]))})});
            }}/>
          </label>)}</div>
        <button aria-pressed={linked} onClick={()=>{
          if(!linked){setSize({...size,h:Math.max(1,Math.round(size.w*box.h/box.w))});setResult(undefined);}
          link(!linked);
        }}>{t("Lock aspect ratio","تثبيت النسبة")}</button>
        {!linked && <>
          <div className="ad-row ad-modes">
            <button aria-pressed={fit} onClick={()=>{setFit(true);setResult(undefined);}}>{t("Fit","احتواء")}</button>
            <button aria-pressed={!fit} onClick={()=>{setFit(false);setResult(undefined);}}>{t("Fill","ملء")}</button>
          </div>
          <small>{fit ? t("Keep the full crop. Extra space is white for JPEG and transparent otherwise.","احتفظ بالقص كاملًا. المساحة الإضافية بيضاء في JPEG وشفافة في غيره.") : t("Trim edges to fill the output.","قص الأطراف لملء المقاس.")}</small>
        </>}
        <FormatPicker locale={locale} format={format} setFormat={value=>{setFormat(value);setResult(undefined);}}/>
        {format!=="png" ? <label>{t("Quality","الجودة")} · {quality}%
          <input type="range" min={1} max={100} value={quality} onChange={e=>{setQuality(+e.target.value);setResult(undefined);}}/>
        </label> : <small>{t("Lossless PNG","PNG بدون فقد")}</small>}
        <button className="button primary" disabled={!validSize(size.w)||!validSize(size.h)} onClick={process}>{busy ? t("Processing…","جارٍ المعالجة…") : t("Process image","معالجة الصورة")}</button>
        {result && <>
          <p role="status">{t("Processed","الناتج")} · <bdi>{size.w} × {size.h} · {bytes(result.size)}</bdi></p>
          <button onClick={()=>download(scope.signal,result,"filuma."+format)}><Download/>{t("Download","تنزيل")}</button>
        </>}
      </fieldset>
    </div>
  </div>;
}
