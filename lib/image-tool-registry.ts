import {Crop,Scaling,FileDown,FileType2,ScanLine,ScanSearch} from "lucide-react";
import {href,type Locale} from "./routes";

export const utilities=["crop","resize","compress","convert"] as const;
export type Utility=typeof utilities[number];
export type LocalTool=Utility|"portrait";
export const imageTools={
  crop:{name:["Crop","قص"],detail:["Frame a detail or choose a ratio.","حدّد جزءًا من الصورة أو اختر نسبة أبعاد."],action:["Apply crop","تطبيق القص"],icon:Crop,art:"concept-0",status:"local"},
  resize:{name:["Resize","تغيير الحجم"],detail:["Set pixel dimensions. Conventional resizing, no AI.","حدّد المقاس بالبكسل دون ذكاء اصطناعي."],action:["Resize image","تغيير الحجم"],icon:Scaling,art:"hero-pavilion",status:"local"},
  compress:{name:["Compress","ضغط"],detail:["Balance file size and image quality.","وازن بين حجم الملف وجودة الصورة."],action:["Compress image","ضغط الصورة"],icon:FileDown,art:"concept-2",status:"local"},
  convert:{name:["Convert format","تحويل الصيغة"],detail:["Switch between PNG, JPEG and WebP.","حوّل بين PNG وJPEG وWebP."],action:["Convert image","تحويل الصورة"],icon:FileType2,art:"concept-3",status:"local"},
  portrait:{name:["Portrait background removal","إزالة خلفية الصور الشخصية"],detail:["Isolate people with MODNet. Fine hair and clothing edges may soften.","اعزل الأشخاص باستخدام MODNet. قد تقل دقة خصل الشعر وحواف الملابس."],action:["Remove background","إزالة الخلفية"],icon:ScanLine,art:"concept-1",status:"experiment"},
  upscale:{name:["AI Image Upscaler","رفع دقة الصور بالذكاء الاصطناعي"],detail:["No AI upscaler is approved yet. Resizing changes pixel dimensions without restoring detail.","لا يتوفر نموذج معتمد لرفع الدقة حاليًا. تغيير الحجم يغيّر عدد البكسلات دون استعادة التفاصيل."],icon:ScanSearch,art:"concept-3",status:"unavailable"}
} as const;
export const loopback=()=>["localhost","127.0.0.1","[::1]"].includes(location.hostname);
export function utility(value:string|null){return utilities.find(id=>id===value)}
export function toolLink(locale:Locale,id:keyof typeof imageTools){
  return id==="portrait" || id==="upscale" ? href(locale,"tools",{model:id==="portrait"?"modnet":"aura-sr"}) : href(locale,"image-tools",{tool:id});
}
