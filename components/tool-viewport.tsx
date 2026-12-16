import Image from "next/image";
import {memo,useRef,useState,type PointerEvent} from "react";
import {ChevronsLeftRight,Hand,Maximize2,Minus,Plus,UploadCloud} from "lucide-react";
import type {Box,Output,Source} from "../lib/image-operations";
import {clamp} from "../lib/design";
import {pick,type Locale} from "../lib/routes";

type Props={
  locale:Locale; source?:Source; result?:Output; portrait:boolean;
  crop?:Box; change:(box:Box)=>void; choose:()=>void; busy:boolean;
};
export const ToolViewport=memo(function ToolViewport({locale,source,result,portrait,crop,change,choose,busy}:Props){
  const t=(en:string,ar:string)=>pick(locale,en,ar);
  const pane=useRef<HTMLDivElement>(null);
  const drag=useRef<{x:number;y:number;left:number;top:number}|null>(null);
  const [zoom,setZoom]=useState(0);
  const [pan,setPan]=useState(false);
  const [split,setSplit]=useState(45);
  const [bg,setBg]=useState("grid");
  const target=result||source;
  const w=target?.w||1,h=target?.h||1;
  const compare=result && source && !crop && w*source.h===h*source.w;
  const selecting=!!crop&&!result;
  const drawing=selecting&&!pan;
  function scale(by:number){
    const view=pane.current!;
    const current=zoom||Math.min(view.clientWidth/w,view.clientHeight/h);
    setZoom(clamp(current*by,.05,8));
  }
  function move(e:PointerEvent<HTMLDivElement>){
    if(!drag.current||!e.isPrimary||busy)return;
    const p=drag.current;
    if(drawing){
      const rect=e.currentTarget.getBoundingClientRect();
      const x=clamp(Math.round((e.clientX-rect.left)*w/rect.width),0,w);
      const y=clamp(Math.round((e.clientY-rect.top)*h/rect.height),0,h);
      if(x!==p.x && y!==p.y)change({x:Math.min(x,p.x),y:Math.min(y,p.y),w:Math.abs(x-p.x),h:Math.abs(y-p.y)});
    }else if(pane.current){
      pane.current.scrollLeft=p.left-e.clientX+p.x;pane.current.scrollTop=p.top-e.clientY+p.y;
    }
  }
  return <div className="iw-view">
    {target && <div className="iw-tray">
      <div className="iw-switch">
        {(["grid","white","dark"] as const).map((v,i)=>{
          const title=[t("Checkerboard","شبكة الشفافية"),t("White background","خلفية بيضاء"),t("Dark background","خلفية داكنة")][i];
          return <button key={v} title={title} aria-label={title} aria-pressed={bg===v} onClick={()=>setBg(v)}><i data-bg={v}/></button>;
        })}
      </div>
      <span className="iw-label">{compare && split>0?split===100?t("Original","الأصل"):t("Compare","مقارنة"):result?t("Result","النتيجة"):t("Original","الأصل")}</span>
      <div className="iw-switch" dir="ltr">
        <button aria-label={t("Fit to view","احتواء في العرض")} title={t("Fit","احتواء")} aria-pressed={!zoom} onClick={()=>{setPan(false);setZoom(0)}}><Maximize2/></button>
        <button aria-label={t("Zoom out","تصغير")} onClick={()=>scale(.8)} disabled={zoom===.05}><Minus/></button>
        <button title={t("Actual size","الحجم الفعلي")} aria-label={t("Actual size","الحجم الفعلي")} aria-pressed={zoom===1} onClick={()=>setZoom(1)}>{zoom?Math.round(zoom*100)+"%":"1:1"}</button>
        <button aria-label={t("Zoom in","تكبير")} onClick={()=>scale(1.25)} disabled={zoom===8}><Plus/></button>
      </div>
    </div>}
    <div className={"iw-stage"+(portrait?" portrait-stage":"")} ref={pane} dir="ltr" tabIndex={target?0:-1} aria-label={t("Image preview","معاينة الصورة")}>
      {source?<div className="iw-space"><div className={"iw-frame"+(portrait?" portrait-frame":"")+(selecting?pan?" iw-pan":" iw-draw":"")} data-bg={bg}
        style={{width:zoom?w*zoom:"min(100cqw, "+(100*w/h)+"cqh)",aspectRatio:w/h}}
        onPointerDown={e=>{
          if(busy||!e.isPrimary||e.button!==0||e.target instanceof HTMLInputElement)return;
          const rect=e.currentTarget.getBoundingClientRect(),view=pane.current!;
          drag.current={x:drawing?Math.round((e.clientX-rect.left)*w/rect.width):e.clientX,y:drawing?Math.round((e.clientY-rect.top)*h/rect.height):e.clientY,left:view.scrollLeft,top:view.scrollTop};
          e.currentTarget.setPointerCapture(e.pointerId);
        }} onPointerMove={move} onLostPointerCapture={()=>{drag.current=null}}>
        {result && <Image unoptimized fill draggable={false} src={result.url}
          style={{clipPath:compare?"inset(0 0 0 "+split+"%)":undefined}} alt={portrait?t("Transparent cutout","صورة معزولة"):t("Output preview","معاينة الناتج")}/>}
        {(!result || compare) && <Image unoptimized fill draggable={false} src={source.url}
          alt={portrait?t("Original portrait","الصورة الأصلية"):t("Original image","الصورة الأصلية")}
          style={{clipPath:result?"inset(0 "+(100-split)+"% 0 0)":undefined}}/>}
        {selecting && <i className="iw-crop" style={{left:crop.x/w*100+"%",top:crop.y/h*100+"%",width:crop.w/w*100+"%",height:crop.h/h*100+"%"}}/>}
        {compare && <>
          {split>24 && split<76 && <div aria-hidden="true" className="iw-sides"><span>{t("Before","قبل")}</span><span>{t("After","بعد")}</span></div>}
          <i className="iw-line" data-end={split===0||split===100} style={{left:split+"%"}}><ChevronsLeftRight/></i>
          <input className="iw-wipe" aria-label={t("Compare original","مقارنة بالأصل")} type="range" min="0" max="100" value={split} aria-valuetext={t(`${split}% original`,`${split}٪ من الأصل`)}
            onChange={e=>setSplit(+e.target.value)} style={{left:"calc("+split+"% - 22px)"}}
            onPointerDown={e=>{e.currentTarget.focus({preventScroll:true});e.currentTarget.setPointerCapture(e.pointerId);e.preventDefault()}}
            onPointerMove={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId)){
              const rect=e.currentTarget.parentElement!.getBoundingClientRect();
              setSplit(clamp(Math.round(100*(e.clientX-rect.left)/rect.width),0,100));
            }}}/>
        </>}
      </div></div>:<button className="iw-drop" disabled={busy} dir={locale==="ar"?"rtl":"ltr"} onClick={choose}>
        <UploadCloud size={34}/><strong>{t("Drop an image here","أفلت صورة هنا")}</strong>
        <span>{t("or browse your device","أو اختر من جهازك")}</span>
      </button>}
    </div>
    {target && <div className="iw-foot">
      <bdi>{w} × {h} px</bdi>
      {compare?<div className="iw-switch">
        <button aria-pressed={split===100} onClick={()=>setSplit(100)}>{t("Before","قبل")}</button>
        <button aria-pressed={split>0&&split<100} onClick={()=>setSplit(50)}>{t("Compare","مقارنة")}</button>
        <button aria-pressed={split===0} onClick={()=>setSplit(0)}>{t("After","بعد")}</button>
      </div>:selecting && zoom>0?<button className="iw-pan-toggle" aria-pressed={pan} onClick={()=>setPan(!pan)}>
        <Hand size={16}/>{t("Pan image","تحريك الصورة")}
      </button>:<small>{drawing?t("Drag to crop","اسحب للقص"):t("Preview","معاينة")}</small>}
    </div>}
  </div>;
});
