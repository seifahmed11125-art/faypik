import {Link2,Link2Off,RotateCcw} from "lucide-react";
import {clamp} from "../lib/design";
import {formats,type Format} from "../lib/raster";
import type {LocalTool} from "../lib/image-tool-registry";
import type {Box,Settings,Source} from "../lib/image-operations";
import {pick,type Locale} from "../lib/routes";

export function ToolControls({locale,tool,source,settings,onChange,crop}:{
 locale:Locale;tool:LocalTool;source:Source;settings:Settings;
 onChange:(s:Partial<Settings>)=>void;crop:(b:Box)=>void;
}){
 const t=(en:string,ar:string)=>pick(locale,en,ar);
 const {w,h}=source,{box,size,linked,fit,format,quality}=settings;
 const ratio=(r:number)=>{
   const width=clamp(Math.round(h*r),1,w),height=clamp(Math.round(w/r),1,h);
   crop({x:Math.floor((w-width)/2),y:Math.floor((h-height)/2),w:width,h:height});
 };
 return <>
   {tool==="crop" && <>
     <div className="iw-row"><strong>{t("Selection","التحديد")}</strong>
       <button className="iw-text" onClick={()=>crop({x:0,y:0,w,h})}><RotateCcw size={14}/>{t("Reset","إعادة ضبط")}</button></div>
     <div className="iw-ratios">{[[1,1],[4,5],[16,9],[9,16]].map(([x,y])=>
       <button key={x+"-"+y} dir="ltr" aria-pressed={Math.abs(box.w-box.h*x/y)<1} onClick={()=>ratio(x/y)}>
         <i style={{aspectRatio:x/y,width:Math.min(22,22*x/y)}}/>{x}:{y}
       </button>)}</div>
     <details className="iw-info"><summary>{t("Exact crop coordinates","مقاسات القص وموضعه")}</summary>
     <div className="iw-pair">{(["x","y","w","h"] as const).map((key,i)=>
       <label key={key}>{t(["Left","Top","Crop width","Crop height"][i],["اليسار","الأعلى","عرض القص","ارتفاع القص"][i])}
         <input dir="ltr" type="number" min={i<2?0:1} max={[w-1,h-1,w,h][i]} value={box[key]} onChange={e=>{
           const next={...box,[key]:clamp(Math.round(+e.target.value),i<2?0:1,[w-1,h-1,w,h][i])};
           next.w=Math.min(next.w,w-next.x);next.h=Math.min(next.h,h-next.y);crop(next);
         }}/>
       </label>)}</div></details>
   </>}
   {tool==="resize" && <>
     <div className="iw-pair">{(["w","h"] as const).map(key=>
       <label key={key}>{key==="w"?t("Output width","عرض الناتج"):t("Output height","ارتفاع الناتج")}
         <input dir="ltr" type="number" min={1} max={4096} value={size[key]||""} onChange={e=>{
           const value=+e.target.value,other=key==="w"?"h":"w";
           onChange({size:{...size,[key]:value,...(linked&&{[other]:Math.max(1,Math.round(value*source[other]/source[key]))})}});
         }}/>
       </label>)}</div>
     <button className="iw-lock" aria-pressed={linked} onClick={()=>onChange({linked:!linked,...(!linked&&{size:{...size,h:Math.max(1,Math.round(size.w*h/w))}})})}>
       {linked?<Link2 size={16}/>:<Link2Off size={16}/>}{t("Lock aspect ratio","تثبيت النسبة")}</button>
     {!linked && <>
       <div className="iw-switch"><button aria-pressed={fit} onClick={()=>onChange({fit:true})}>{t("Fit","احتواء")}</button>
         <button aria-pressed={!fit} onClick={()=>onChange({fit:false})}>{t("Fill","ملء")}</button></div>
       <small>{fit?t("Pad to keep the entire image.","إضافة هوامش للحفاظ على الصورة كاملة."):t("Trim edges to fill the frame.","قص الحواف لملء الإطار.")}</small>
     </>}
   </>}
   {tool!=="portrait" && <>
     <label>{t("Output format","صيغة التصدير")}
       <select value={format} onChange={e=>onChange({format:e.target.value as Format})}>
         {formats.filter(f=>tool!=="compress"||f!=="png").map(f=><option key={f} value={f}>{f.toUpperCase()}</option>)}
       </select>
     </label>
     {format!=="png" && <label>{t("Quality","الجودة")} · {quality}%
       <input type="range" min={1} max={100} value={quality} onChange={e=>onChange({quality:+e.target.value})}/>
     </label>}
     <small>{format==="jpeg"?t("JPEG replaces transparency with white.","تُستبدل الشفافية بالأبيض في JPEG."):
       format==="png"?t("Lossless PNG · preserves transparency","PNG بلا فقدان للجودة مع حفظ الشفافية"):t("WebP preserves transparency.","تحافظ WebP على الشفافية.")}</small>
   </>}
 </>;
}
