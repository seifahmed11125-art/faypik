import {loopback} from "../lib/image-tool-registry";
import type {Source} from "../lib/image-operations";

export const stages={
  read:["Checking image…","جارٍ فحص الصورة…"],
  load:["Loading and verifying MODNet…","جارٍ تحميل النموذج والتحقق منه…"],
  prepare:["Preparing local runtime…","جارٍ تجهيز بيئة التشغيل…"],
  infer:["Separating portrait…","جارٍ عزل الشخص…"],
  export:["Encoding image…","جارٍ تجهيز الصورة…"],
  save:["Saving in this workspace…","جارٍ الحفظ في مساحة العمل…"],
} as const;
export type Stage=keyof typeof stages;

export function portraitMask(source:Source,signal:AbortSignal,progress:(stage:Stage)=>void){
  return new Promise<Blob>((resolve,reject)=>{
    signal.throwIfAborted();
    if(!loopback() || !window.isSecureContext || !window.Worker || !window.OffscreenCanvas || !window.createImageBitmap ||
      !window.WebAssembly?.validate(new Uint8Array([0,97,115,109,1,0,0,0,1,5,1,96,0,1,123,3,2,1,0,10,10,1,8,0,65,0,253,15,253,98,11])))throw Error("unsupported");
    const worker=new Worker("/portrait-worker.js",{type:"module"});
    const timer=setTimeout(()=>fail("timeout"),90000);
    function stop(){
      clearTimeout(timer);worker.terminate();signal.removeEventListener("abort",abort);
    }
    function fail(reason:string){stop();reject(Error(reason))}
    function abort(){fail("cancelled")}
    signal.addEventListener("abort",abort,{once:true});
    worker.onerror=worker.onmessageerror=()=>fail("load");
    worker.onmessage=({data})=>{
      if(signal.aborted)return;
      if(data.stage){progress(data.stage);return}
      if(data.error || data.width!==source.w || data.height!==source.h || data.png?.type!=="image/png")return fail(data.error||"infer");
      stop();resolve(data.png);
    };
    try{worker.postMessage({file:source.file})}catch{fail("infer")}
  });
}
