"use client";

import { useBrowserScope } from "./browser-scope";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { AlignCenterHorizontal, AlignCenterVertical, Crop, Maximize, Minus, ArrowDown, ArrowUp, Circle, Download, ImagePlus, Layers, Plus, Redo2, RotateCw, Save, Square, Trash2, Type, Undo2 } from "lucide-react";
import { emptyBrandKit } from "../lib/brand-kit";
import { templates, templateDesign, templateHeights, type Template } from "../lib/canvas-templates";
import { blank, clamp, deleteDesign, designNames, layer, loadDesign, saveDesigns, type Design, type Layer } from "../lib/design";
import { decode, download, encode, formats, importImage, paint, readyFonts, validSize, type Format } from "../lib/raster";
import { href, pick, type Locale } from "../lib/routes";
import { useBrandKit } from "./brand-store";
import "./canvas.css";

const presets = [[1080,1080],[1080,1350],[1080,1920],[1920,1080]] as const;
type Gesture = { start:Design; layer:Layer; x:number; y:number; mode:string };

function TemplatePreview({family,ratio,locale}:{family:Template;ratio:keyof typeof templateHeights;locale:Locale}) {
  const ref=useRef<HTMLCanvasElement>(null);
  useEffect(()=>{
    let canceled=false;
    const sample=templateDesign(family,ratio,locale,emptyBrandKit,undefined,family==="F6"?(locale==="ar"?"٪":"%"):"—",locale==="ar"?"المؤشر":"Metric");
    const src=sample.layers[0].src!;
    void Promise.all([decode(src),readyFonts(sample)]).then(([photo])=>{
      if(!canceled && ref.current) paint(ref.current,sample,new Map([[src,photo]]),.4);
    }).catch(()=>{/* Text labels remain usable when a preview fails. */});
    return ()=>{canceled=true;};
  },[family,ratio,locale]);
  return <canvas ref={ref} aria-hidden="true" style={{aspectRatio:1080/templateHeights[ratio]}}/>;
}

export function CanvasEditor({locale}:{locale:Locale}) {
  const t=(en:string,ar:string)=>pick(locale,en,ar);
  const {kit,media}=useBrandKit();
  const query=useSearchParams();
  const scope=useBrowserScope();
  const requested=query.get("design");
  const [doc,setDoc]=useState<Design>({id:"",name:"",width:1080,height:1080,background:"#181a29",layers:[]});
  const [names,setNames]=useState<{id:string;name:string}[]>([]);
  const [selected,select]=useState("");
  const [notice,tell]=useState("");
  const [format,setFormat]=useState<Format>("png");
  const [zoom,setZoom]=useState(100);
  const [quality,setQuality]=useState(94);
  const [guides,setGuides]=useState({x:false,y:false});
  const [ready,setReady]=useState(false);
  const [past,setPast]=useState<Design[]>([]);
  const [future,setFuture]=useState<Design[]>([]);
  const [width,setWidth]=useState("1080");
  const [height,setHeight]=useState("1080");
  const [previewing,setPreviewing]=useState(false);
  const replacement=useRef<AbortController|null>(null);
  useEffect(()=>()=>replacement.current?.abort(),[doc,selected]);
  const picker=useRef<HTMLDialogElement>(null);
  const [family,setFamily]=useState<Template>("F1");
  const [ratio,setRatio]=useState<keyof typeof templateHeights>("1:1");
  const surface=useRef<HTMLCanvasElement>(null);
  const images=useRef(new Map<string,HTMLImageElement>());
  const drag=useRef<Gesture | null>(null);
  const active=doc.layers.find(l=>l.id===selected);
  const storageError=t("Local storage unavailable or full.","مساحة التخزين المحلية ممتلئة أو غير متاحة.");
  const badImage=t("Use PNG, JPEG or WebP up to 20 MB and 40 MP.","استخدم PNG أو JPEG أو WebP حتى ٢٠ ميجابايت و٤٠ ميجابكسل.");
  const title=t("Untitled","بدون عنوان");
  const types={image:t("Image","صورة"),text:t("Text","نص"),rectangle:t("Rectangle","مستطيل"),ellipse:t("Ellipse","بيضاوي")};

  const replace=useCallback((next:Design)=>{
    setDoc(next); setWidth(String(next.width)); setHeight(String(next.height));
  },[]);
  const open=useCallback((next:Design)=>{
    replace(next); setZoom(100); select(""); setPast([]); setFuture([]); tell("");
  },[replace]);
  useEffect(()=>{
    let canceled=false;
    designNames(scope).then(rows=>{if(!canceled)setNames(rows);}).catch(()=>tell(storageError));
    if(requested) loadDesign(scope,requested).then(item=>{
      if(canceled) return;
      if(item) open(item); else tell(storageError);
    }).catch(()=>tell(storageError));
    return ()=>{canceled=true;};
  },[requested,storageError,open,scope]);

  useEffect(()=>{
    let canceled=false;
    const cache=images.current;
    const sources=new Set(doc.layers.flatMap(l=>l.src ? [l.src] : []));
    for(const key of cache.keys()) if(!sources.has(key)) cache.delete(key);
    async function render() {
      const missing=[...sources].filter(src=>!cache.has(src));
      setReady(false);
      await Promise.all(missing.map(async src=>{
        const img=await decode(src);
        if(!canceled) cache.set(src,img);
      }));
      if(canceled) return;
      try { await readyFonts(doc); }
      catch {
        if(!canceled) tell(locale==="ar"?"تعذر تحميل الخط. اختر خطًا آخر.":"Font unavailable. Choose another font.");
        return;
      }
      if(!canceled && surface.current) {
        paint(surface.current,doc,cache,Math.min(1,1440*zoom/100/Math.max(doc.width,doc.height)));
        setReady(true);
      }
    }
    void render().catch(()=>{if(!canceled){tell(badImage);setReady(false);}});
    return ()=>{canceled=true;};
  },[doc,badImage,zoom,locale]);

  function remember(previous:Design) {
    setPast(stack=>[...stack.slice(-39),previous]); setFuture([]); tell("");
  }
  function commit(next:Design) { remember(doc);setDoc(next); }
  function step(redo:boolean) {
    const stack=redo ? future : past;
    const next=stack.at(-1);
    if(!next) return;
    (redo ? setFuture : setPast)(stack.slice(0,-1));
    (redo ? setPast : setFuture)(old=>[...old,doc]);
    replace({...next,id:doc.id,name:doc.name});tell("");
  }
  function change(patch:Partial<Layer>) {
    commit({...doc,layers:doc.layers.map(l=>l===active ? {...l,...patch} : l)});
  }
  function add(item:Layer) {
    commit({...doc,layers:[...doc.layers,item]}); select(item.id);
  }
  async function insert(src:string) {
    const img=await decode(src);
    const scale=Math.min(doc.width*.88/img.width,doc.height*.88/img.height);
    images.current.set(src,img);
    add(layer("image",doc.width/2,doc.height/2,
      doc.layers.length ? img.width*scale : doc.width,
      doc.layers.length ? img.height*scale : doc.height,{src,fit:true}));
  }
  async function replacePhoto(file:File) {
    replacement.current?.abort();
    const job=new AbortController();
    replacement.current=job;
    try {
      const {src,image}=await importImage(file);
      if(job.signal.aborted || scope.signal.aborted) return;
      images.current.set(src,image);
      change({src});
    } catch {
      if(!job.signal.aborted && !scope.signal.aborted) tell(badImage);
    }
  }
  function arrange(delta:number) {
    if(!active) return;
    const layers=doc.layers.filter(l=>l!==active);
    if(delta) layers.splice(clamp(doc.layers.indexOf(active)+delta,0,layers.length),0,active);
    commit({...doc,layers});
  }
  function resize(w:number,h:number) {
    if(!validSize(w)||!validSize(h)) return;
    const sx=w/doc.width,sy=h/doc.height;
    commit({...doc,width:w,height:h,layers:doc.layers.map(l=>({...l,x:l.x*sx,y:l.y*sy,w:l.w*sx,h:l.h*sy,size:l.size && l.size*Math.min(sx,sy)}))});
    setWidth(String(w));setHeight(String(h));
  }
  async function save() {
    const item={...doc,id:doc.id||crypto.randomUUID(),name:doc.name.trim()||title};
    try {
      await saveDesigns(scope,[item]);
      setDoc(current=>({...current,id:item.id,name:item.name}));setNames(await designNames(scope));
      tell(t("Saved in this browser.","تم الحفظ في هذا المتصفح."));
    } catch {tell(storageError);}
  }
  async function forget() {
    if(!doc.id || !window.confirm(t("Delete this saved copy from the browser? The canvas stays open.","حذف النسخة المحفوظة من المتصفح؟ ستبقى اللوحة مفتوحة."))) return;
    try {
      await deleteDesign(scope,doc.id);
      setNames(await designNames(scope));
      setDoc(current=>({...current,id:""}));
      tell(t("Local copy removed.","حُذفت النسخة المحلية."));
    } catch { tell(storageError); }
  }
  async function exportFile() {
    try {
      await readyFonts(doc);
      if(scope.signal.aborted) return;
      const output=document.createElement("canvas");
      paint(output,doc,images.current);
      download(scope.signal,await encode(output,format,quality),(doc.name.trim()||"filuma")+"."+format);
    } catch {tell(t("Export failed. Try a smaller size or PNG.","تعذر التصدير. جرّب حجمًا أصغر أو PNG."));}
  }

  function coords(e:PointerEvent) {
    const rect=surface.current!.getBoundingClientRect();
    return {x:(e.clientX-rect.left)*doc.width/rect.width,y:(e.clientY-rect.top)*doc.height/rect.height};
  }
  function begin(e:PointerEvent<HTMLDivElement>) {
    if(!e.isPrimary || e.button!==0) return;
    const {x,y}=coords(e);
    const mode=(e.target as HTMLElement).dataset.handle;
    const hit=mode ? active : [...doc.layers].reverse().find(l=>{
      const r=l.rotation*Math.PI/180,dx=x-l.x,dy=y-l.y;
      return Math.abs(dx*Math.cos(r)+dy*Math.sin(r))<=l.w/2 && Math.abs(dy*Math.cos(r)-dx*Math.sin(r))<=l.h/2;
    });
    select(hit?.id ?? "");
    e.currentTarget.focus({preventScroll:true});
    if(!hit) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current={start:doc,layer:hit,x,y,mode:mode||"move"};
  }
  function move(e:PointerEvent) {
    const g=drag.current;
    if(!g||!e.isPrimary) return;
    const {x,y}=coords(e), l=g.layer;
    const angle=(a:number,b:number)=>Math.atan2(b-l.y,a-l.x);
    const scale=Math.max(.03,Math.hypot(x-l.x,y-l.y)/Math.max(1,Math.hypot(g.x-l.x,g.y-l.y)));
    const threshold=e.altKey ? 0 : 6*doc.width/surface.current!.getBoundingClientRect().width;
    const snapX=Math.abs(l.x+x-g.x-doc.width/2)<threshold;
    const snapY=Math.abs(l.y+y-g.y-doc.height/2)<threshold;
    if(g.mode==="move") setGuides({x:snapX,y:snapY});
    const patch=g.mode==="rotate" ? {rotation:Math.round(l.rotation+(angle(x,y)-angle(g.x,g.y))*180/Math.PI)}
      : g.mode==="size" ? {w:l.w*scale,h:l.h*scale,size:l.size && l.size*scale}
      : {x:snapX ? doc.width/2 : l.x+x-g.x,y:snapY ? doc.height/2 : l.y+y-g.y};
    setDoc({...g.start,layers:g.start.layers.map(item=>item===l ? {...item,...patch} : item)});
  }
  function keys(e:KeyboardEvent) {
    if((e.target as HTMLElement).closest("input,textarea,select")) return;
    if((e.ctrlKey||e.metaKey) && e.key.toLowerCase()==="z") {e.preventDefault();step(e.shiftKey);return;}
    if(!active) return;
    const n=e.shiftKey?10:1;
    if(e.key==="Delete"||e.key==="Backspace"){e.preventDefault();arrange(0);}
    if(e.key.startsWith("Arrow")){
      e.preventDefault();
      change({x:active.x+(e.key==="ArrowRight"?n:e.key==="ArrowLeft"?-n:0),y:active.y+(e.key==="ArrowDown"?n:e.key==="ArrowUp"?-n:0)});
    }
  }
  const small=Math.min(doc.width,doc.height);
  const colors=Object.values(kit.colors);
  return <div className="artdesk" onKeyDown={keys}>
    <header className="ad-row">
      <h1>{t("Creative Canvas","لوحة التصميم")}</h1>
      <Link href={href(locale,"image-tools")} className="text-link">{t("Free image tools","أدوات الصور المجانية")}</Link>
      <button aria-haspopup="dialog" onClick={()=>{setPreviewing(true);picker.current?.showModal();}}><Layers/>{t("Templates","القوالب")}</button>
      <button className="button secondary" onClick={()=>open(blank())}><Plus/>{t("New","جديد")}</button>
      <select aria-label={t("Local designs","تصاميم محلية")} value={doc.id} onChange={async e=>{
        try {const item=await loadDesign(scope,e.target.value);if(item)open(item);} catch {tell(storageError);}
      }}>
        <option value="" disabled>{t("Open local design","فتح تصميم محلي")}</option>
        {names.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}
      </select>
      {names.some(item=>item.id===doc.id) && <button aria-label={t("Delete local copy","حذف النسخة المحلية")} title={t("Delete local copy","حذف النسخة المحلية")} onClick={forget}><Trash2/></button>}
    </header>
    <dialog className="ad-templates" ref={picker} onClose={()=>setPreviewing(false)} aria-labelledby="template-title" onKeyDown={e=>e.stopPropagation()}>
      <form onSubmit={e=>{
        e.preventDefault();
        const data=new FormData(e.currentTarget);
        const value=data.get("amount"),label=data.get("metric");
        if(family==="F5" && (typeof label!=="string" || !label.trim())) return;
        if(typeof value!=="string" || !value.trim() || scope.signal.aborted) return;
        if(doc.layers.length && !window.confirm(t("Replace the canvas? Save any edits first.","استبدال التصميم؟ احفظ تعديلاتك أولًا."))) return;
        open(templateDesign(family,ratio,locale,kit,media.logo,value,typeof label==="string"?label:""));
        picker.current?.close();
      }}>
        <h2 id="template-title">{t("Start from a template","ابدأ من قالب")}</h2>
        <div className="ad-choices" role="group" aria-label={t("Template","القالب")}>
          {(Object.keys(templates) as Template[]).map(id=>
            <button type="button" key={id} aria-pressed={family===id} onClick={()=>setFamily(id)}>
              {previewing && <TemplatePreview family={id} ratio={ratio} locale={locale}/>}
              {templates[id][locale==="ar"?1:0]}
            </button>)}
        </div>
        <label>{t("Aspect ratio","نسبة الأبعاد")}
          <select dir="ltr" value={ratio} onChange={e=>setRatio(e.target.value as keyof typeof templateHeights)}>
            {Object.entries(templateHeights).map(([key,h])=><option value={key} key={key}>{key} · 1080 × {h}</option>)}
          </select>
        </label>
        <label>{family==="F2"?t("Edition line","عنوان العدد"):family==="F5"?t("Metric value","قيمة المؤشر"):
          family==="F6"?t("Discount with symbol","الخصم مع الرمز"):t("Price with currency","السعر بالعملة")}
          <input key={family} name="amount" required pattern="(?=.*\S).{1,32}" title={t("Enter 1–32 characters","أدخل من ١ إلى ٣٢ حرفًا")} dir="auto"/>
        </label>
        {family==="F5" && <label>{t("Metric label","اسم المؤشر")}
          <input name="metric" required pattern="(?=.*\S).{1,40}" dir="auto"/>
        </label>}
        <div className="ad-row">
          <button type="button" onClick={()=>picker.current?.close()}>{t("Cancel","إلغاء")}</button>
          <button className="button primary">{t("Create design","أنشئ التصميم")}</button>
        </div>
      </form>
    </dialog>
    <div className="ad-row ad-toolbar">
      <label className="ad-import"><ImagePlus/>{t("Import image","استيراد صورة")}
        <input type="file" accept="image/png,image/jpeg,image/webp" onChange={async e=>{
          const file=e.target.files?.[0]; e.target.value="";
          if(file) try {await insert((await importImage(file)).src);} catch {tell(badImage);}
        }}/>
      </label>
      <button onClick={()=>add(layer("text",doc.width/2,doc.height/2,doc.width*.8,small*.19,{text:t("Your text","نصك هنا"),color:"#ffffff",font:kit.fonts.heading,size:small*.105,align:"center",bold:true}))}><Type/>{types.text}</button>
      <button aria-label={types.rectangle} title={types.rectangle} onClick={()=>add(layer("rectangle",doc.width/2,doc.height/2,small*.42,small*.27,{color:colors[0]}))}><Square/></button>
      <button aria-label={types.ellipse} title={types.ellipse} onClick={()=>add(layer("ellipse",doc.width/2,doc.height/2,small*.3,small*.3,{color:colors[1]}))}><Circle/></button>
      <button title={t("Undo","تراجع")} aria-label={t("Undo","تراجع")} disabled={!past.length} onClick={()=>step(false)}><Undo2/></button>
      <button title={t("Redo","إعادة")} aria-label={t("Redo","إعادة")} disabled={!future.length} onClick={()=>step(true)}><Redo2/></button>
      <button className="ad-save" onClick={save}><Save/>{t("Save locally","حفظ محلي")}</button>
      <FormatPicker locale={locale} format={format} setFormat={setFormat}/>
      {format!=="png" && <label className="ad-quality">{t("Quality","الجودة")} {quality}%
        <input type="range" min="1" max="100" value={quality} onChange={e=>setQuality(+e.target.value)}/>
      </label>}
      <button className="button primary" disabled={!ready} onClick={exportFile}><Download/>{t("Export","تصدير")}</button>
    </div>
    {notice && <p role="status">{notice}</p>}
    <div className="ad-layout">
      <div className="ad-workspace">
        <div className="ad-row ad-view">
          <bdi>{doc.width} × {doc.height} px · {format.toUpperCase()}</bdi>
          <div className="ad-row">
            <button aria-label={t("Zoom out","تصغير")} disabled={zoom<=50} onClick={()=>setZoom(zoom-25)}><Minus/></button>
            <bdi>{zoom}%</bdi>
            <button aria-label={t("Zoom in","تكبير")} disabled={zoom>=250} onClick={()=>setZoom(zoom+25)}><Plus/></button>
            <button aria-label={t("Fit view","ملاءمة العرض")} title={t("Fit view","ملاءمة العرض")} onClick={()=>setZoom(100)}><Maximize/></button>
          </div>
        </div>
        <div className="ad-stage ad-scroll" dir="ltr">
          <div className="ad-paper" dir="ltr" role="group" tabIndex={0} aria-label={t("Canvas · arrow keys move selection","لوحة التصميم · حرّك العنصر بالأسهم")}
            style={{width:"min("+zoom+"cqw, "+(zoom*doc.width/doc.height)+"cqh)",aspectRatio:doc.width/doc.height}}
            onPointerDown={begin} onPointerMove={move} onLostPointerCapture={()=>{
              if(drag.current && drag.current.start!==doc) remember(drag.current.start);
              setGuides({x:false,y:false});
              drag.current=null;
            }}>
            <canvas ref={surface}/>
            {guides.x && <i className="ad-guide vertical"/>}
            {guides.y && <i className="ad-guide horizontal"/>}
            {!doc.layers.length && <div className="ad-empty"><Layers/>{t("Import a photo or add a layer","استورد صورة أو أضف طبقة")}</div>}
            {active && <div className="ad-selection" style={{
              left:(active.x-active.w/2)*100/doc.width+"%",top:(active.y-active.h/2)*100/doc.height+"%",
              width:active.w*100/doc.width+"%",height:active.h*100/doc.height+"%",transform:"rotate("+active.rotation+"deg)"}}>
              <i data-handle="size"/><i data-handle="rotate"><RotateCw/></i>
            </div>}
          </div>
        </div>
        <div className="ad-row ad-caption"><small>{t("Saved designs are visible in this browser · Arrow keys move · Shift for 10 px","التصاميم المحفوظة مرئية في هذا المتصفح · للتحريك استخدم الأسهم أو Shift مع الأسهم لعشر بكسلات")}</small></div>
      </div>
      <aside className="ad-panel">
        <label>{t("Design name","اسم التصميم")}<input value={doc.name} placeholder={title} maxLength={120} onChange={e=>setDoc({...doc,name:e.target.value})}/></label>
        <div className="ad-presets">{presets.map(([w,h],i)=><button key={i} aria-pressed={w===doc.width && h===doc.height} onClick={()=>resize(w,h)}>
          <i style={{aspectRatio:w/h}}/><bdi>{["1:1","4:5","9:16","16:9"][i]}</bdi>
        </button>)}</div>
        <div className="ad-dims">
          <label>{t("Width","العرض")}<input type="number" min="1" max="4096" value={width} onChange={e=>setWidth(e.target.value)}/></label>
          <label>{t("Height","الارتفاع")}<input type="number" min="1" max="4096" value={height} onChange={e=>setHeight(e.target.value)}/></label>
          <button disabled={!validSize(+width)||!validSize(+height)} onClick={()=>resize(+width,+height)}>{t("Apply","تطبيق")}</button>
        </div>
        <label className="ad-color">{t("Background","الخلفية")}<input type="color" value={doc.background} onChange={e=>commit({...doc,background:e.target.value})}/></label>
        <div className="ad-row">
          <Link href={href(locale,"brand")} className="text-link">{t("Brand kit","هوية العلامة")}</Link>
          {colors.map((color,i)=><button key={i} style={{background:color}} aria-label={t("Apply ","تطبيق ")+color}
            onClick={()=>active && active.kind!=="image" ? change({color}) : commit({...doc,background:color})}/>)}
          {media.logo && <button onClick={()=>void insert(media.logo!).catch(()=>tell(badImage))}>{t("Add logo","أضف الشعار")}</button>}
          {media.references.map((src,i)=><button key={i} aria-label={t("Add reference ","أضف مرجعًا ")+(i+1)} onClick={()=>void insert(src).catch(()=>tell(badImage))}>{i+1} +</button>)}
        </div>
        <h2>{t("Layers","الطبقات")} <small>({doc.layers.length})</small></h2>
        {!doc.layers.length && <small>{t("Images, text and shapes appear here.","تظهر الصور والنصوص والأشكال هنا.")}</small>}
        <div className="ad-layers">{doc.layers.slice().reverse().map((l,i)=>
          <button key={l.id} aria-pressed={selected===l.id} onClick={()=>select(l.id)}>
            {l.kind==="image" ? <ImagePlus/> : l.kind==="text" ? <Type/> : l.kind==="ellipse" ? <Circle/> : <Square/>}
            <small>{doc.layers.length-i}</small><bdi>{l.text || types[l.kind]}</bdi>
          </button>)}</div>
        {active && <>
          <div className="ad-row">
            <button title={t("Move up","رفع")} aria-label={t("Move up","رفع")} disabled={doc.layers.at(-1)===active} onClick={()=>arrange(1)}><ArrowUp/></button>
            <button title={t("Move down","خفض")} aria-label={t("Move down","خفض")} disabled={doc.layers[0]===active} onClick={()=>arrange(-1)}><ArrowDown/></button>
            <button aria-label={t("Center horizontally","توسيط أفقي")} title={t("Center horizontally","توسيط أفقي")} onClick={()=>change({x:doc.width/2})}><AlignCenterHorizontal/></button>
            <button aria-label={t("Center vertically","توسيط رأسي")} title={t("Center vertically","توسيط رأسي")} onClick={()=>change({y:doc.height/2})}><AlignCenterVertical/></button>
            <button aria-label={t("Delete","حذف")} title={t("Delete","حذف")} onClick={()=>arrange(0)}><Trash2/></button>
          </div>
          {active.kind==="text" && <>
            <label>{t("Text content","محتوى النص")}<textarea dir="auto" rows={3} maxLength={1000} value={active.text} onChange={e=>change({text:e.target.value})}/></label>
            <div className="ad-pair">
              <label>{t("Font","الخط")}<select value={active.font} onChange={e=>change({font:e.target.value})}>
                {[...new Set([active.font,kit.fonts.heading,kit.fonts.body,"Arial","Tahoma","Segoe UI","Traditional Arabic","Georgia","Verdana","Courier New"])].map(font=><option key={font}>{font}</option>)}
              </select></label>
              <label>{t("Font size","حجم الخط")}<input type="number" min={1} max={1000} value={Math.round(active.size!)} onChange={e=>change({size:clamp(+e.target.value,1,1000)})}/></label>
            </div>
            <div className="ad-row">
              <button aria-label={t("Bold","عريض")} aria-pressed={!!active.bold} onClick={()=>change({bold:!active.bold})}><b>B</b></button>
              {(["left","center","right"] as const).map((align,i)=><button key={align} aria-pressed={active.align===align} onClick={()=>change({align})}>{t(["Left","Center","Right"][i],["يسار","وسط","يمين"][i])}</button>)}
            </div>
            {active.background && <label className="ad-color">{t("Fill","التعبئة")}<input type="color" value={active.background} onChange={e=>change({background:e.target.value})}/></label>}
          </>}
          {active.kind!=="image" ? <label className="ad-color">{t("Color","اللون")}<input type="color" value={active.color} onChange={e=>change({color:e.target.value})}/></label>
            : <>
              <label className="ad-import"><ImagePlus/>{t("Replace image","استبدال الصورة")}
                <input type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>{
                  const file=e.target.files?.[0];e.target.value="";
                  if(file) void replacePhoto(file);
                }}/>
              </label>
              <div className="ad-row ad-modes">
                <button aria-pressed={!!active.fit} onClick={()=>change({fit:true,crop:undefined})}>{t("Fit","احتواء")}</button>
                <button aria-pressed={!active.fit && !active.crop} onClick={()=>change({fit:false,crop:undefined})}>{t("Fill","ملء")}</button>
                <button aria-pressed={!!active.crop} onClick={()=>change({fit:false,crop:active.crop ?? {scale:1.2,x:50,y:50}})}><Crop/>{t("Crop","قص")}</button>
              </div>
              {active.crop && (["scale","x","y"] as const).map((key,i)=>{
                const crop=active.crop!;
                const value=Math.round(crop[key]*(i===0 ? 100 : 1));
                return <label key={key}>{[t("Crop zoom","تكبير القص"),t("Horizontal focus","البؤرة الأفقية"),t("Vertical focus","البؤرة الرأسية")][i]} · {value}%
                  <input type="range" dir="ltr" min={i===0?100:0} max={i===0?300:100} value={value}
                    onChange={e=>change({crop:{...crop,[key]:+e.target.value/(i===0?100:1)}})}/>
                </label>;
              })}
              <button aria-pressed={!!active.shade} onClick={()=>change({shade:!active.shade})}>{t("Shade","تظليل")}</button>
            </>}
          <div className="ad-pair">
            {(["x","y","w","h","rotation"] as const).map((key,i)=><label key={key}>{t(["X","Y","Layer width","Layer height","Rotation"][i],["X","Y","عرض الطبقة","ارتفاع الطبقة","دوران"][i])}
              <input type="number" value={Math.round(active[key])} onChange={e=>change({[key]:clamp(+e.target.value,i===2||i===3?1:-16000,16000)})}/></label>)}
            <label>{t("Opacity","الشفافية")}<input type="range" min={0} max={100} value={active.opacity*100} onChange={e=>change({opacity:+e.target.value/100})}/></label>
          </div>
        </>}
      </aside>
    </div>
  </div>;
}

export function FormatPicker({locale,format,setFormat}:{locale:Locale;format:Format;setFormat:(value:Format)=>void}) {
  return <select aria-label={pick(locale,"Output format","صيغة التصدير")} value={format} onChange={e=>setFormat(e.target.value as Format)}>
    {formats.map(f=><option key={f} value={f}>{f.toUpperCase()}</option>)}
  </select>;
}
