import type { BrowserScope } from "../components/browser-scope";
import type { BrandKit } from "./brand-kit";
import type { Locale } from "./routes";

export type Layer = {
  id: string; kind: "text" | "image" | "rectangle" | "ellipse";
  x: number; y: number; w: number; h: number; rotation: number; opacity: number; color: string;
  crop?: { scale:number; x:number; y:number };
  src?: string; fit?: boolean; arch?: boolean; shade?: boolean; feather?: "left" | "right" | "vertical";
  text?: string; font?: string; size?: number; align?: "left" | "center" | "right";
  bold?: boolean; background?: string;
};
export type Design = { id: string; name: string; width: number; height: number; background: string; layers: Layer[] };
export const clamp = (value:number,min:number,max:number) => Math.min(max,Math.max(min,value));

export function layer(kind: Layer["kind"], x:number, y:number, w:number, h:number, extra:Partial<Layer> = {}): Layer {
  return { id:crypto.randomUUID(), kind,x,y,w,h,rotation:0,opacity:1,color:"#b7a7ff", ...extra };
}

export function blank(width=1080,height=1080): Design {
  return {id:crypto.randomUUID(), name:"", width,height,background:"#181a29",layers:[]};
}

// Coordinates describe the center of each layer in output pixels.
export function campaignDesign(kit:BrandKit, logo:string|undefined, locale:Locale, src:string, item:{
  draftId:string; size:string; headline:string; layout:number; title:string; name:readonly [string,string];
}):Design {
  const [w,h] = item.size.split("×").map(Number);
  const rtl = locale === "ar";
  const wide = w > h;
  const split = item.layout === 1;
  const centered = item.layout === 2;
  const start = (v:number) => (rtl ? 1-v : v)*w;
  const align = centered ? "center" : rtl ? "right" : "left";
  const palette = kit.colors;
  const logoSize = (wide ? .059 : .09)*w;
  const mark = centered ? .31*w : .06*w + logoSize/2;
  const top = .06*h + logoSize/2;
  const ctaW = w * clamp((kit.cta.length+4)*(wide ? .014 : .021),.16,split ? .41 : .82);
  const ctaH = w*(wide ? .055 : .09);
  const headlineW = w*(split ? .41 : wide ? .76 : .88);
  const headlineH = h*(wide ? .37 : .42);
  const font = kit.fonts.heading;
  const light = parseInt(palette.primary.slice(1),16);
  const contrast = ((light>>16)*299 + ((light>>8)&255)*587 + (light&255)*114 > 145000) ? "#090a10" : "#ffffff";
  return {
    id:item.draftId, width:w,height:h,background:palette.accent,name:kit.name+" · "+item.name[rtl ? 1 : 0]+" · "+item.title,
    layers:[
      layer("image",split ? start(.745) : w/2,centered ? .45*h : h/2,w*(split ? .51 : centered ? .8 : 1),h*(centered ? .64 : 1),{src,arch:centered,shade:true}),
      logo ? layer("image",rtl ? w-mark : mark,top,logoSize,logoSize,{src:logo,fit:true})
        : layer("text",rtl ? w-mark : mark,top,logoSize,logoSize,{text:Array.from(kit.name)[0]?.toUpperCase(),font,size:logoSize*.55,align:"center",color:contrast,background:palette.primary,bold:true}),
      layer("text",centered ? .55*w : start(.49),top,(centered ? .36 : .65)*w,logoSize,{text:kit.name,font,size:logoSize*.48,align:rtl?"right":"left",color:"#ffffff",bold:true}),
      layer("text",centered ? w/2 : start(.06+headlineW/w/2),.93*h-ctaH-w*(wide ? .025:.05)-headlineH/2,headlineW,headlineH,
        {text:item.headline || kit.tagline,font,size:w*(split ? wide ? .047:.07 : wide ? .056:.09),align,color:split?palette.secondary:"#ffffff",bold:true}),
      layer("text",centered ? w/2 : start(.06+ctaW/w/2),.93*h-ctaH/2,ctaW,ctaH,
        {text:kit.cta,font:kit.fonts.body,size:w*(wide ? .022:.035),align:"center",color:contrast,background:palette.primary,bold:true}),
    ],
  };
}

type Entry = { id:string; name:string };
function database(scope:BrowserScope) {
  return new Promise<IDBDatabase>((resolve,reject) => {
    scope.signal.throwIfAborted();
    const request = indexedDB.open("filuma-canvas:v2:"+scope.owner,1);
    request.onupgradeneeded = () => {
      for (const name of ["designs","names"]) request.result.createObjectStore(name,{keyPath:"id"});
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function saveDesigns(scope:BrowserScope,items: Design[]) {
  return writeDesigns(scope,items);
}

export function deleteDesign(scope:BrowserScope,id:string) {
  return writeDesigns(scope,[],id);
}

async function writeDesigns(scope:BrowserScope,items:Design[], remove?:string) {
  const db = await database(scope);
  try {
    await new Promise<void>((resolve,reject) => {
      scope.signal.throwIfAborted();
      const tx = db.transaction(["designs","names"],"readwrite");
      const cancel=()=>{try{tx.abort();}catch{/* already committed to original owner */}};
      scope.signal.addEventListener("abort",cancel,{once:true});
      tx.oncomplete = () => {
        scope.signal.removeEventListener("abort",cancel);
        if(scope.signal.aborted) reject(scope.signal.reason); else resolve();
      };
      tx.onabort = () => {scope.signal.removeEventListener("abort",cancel);reject(tx.error);};
      if (remove) {
        tx.objectStore("designs").delete(remove);
        tx.objectStore("names").delete(remove);
      }
      for (const item of items) {
        tx.objectStore("designs").put(item);
        tx.objectStore("names").put({id:item.id,name:item.name});
      }
    });
  } finally { db.close(); }
}

async function read<T>(scope:BrowserScope,store:string, query:(s:IDBObjectStore)=>IDBRequest<T>) {
  const db = await database(scope);
  try {
    return await new Promise<T>((resolve,reject) => {
      scope.signal.throwIfAborted();
      const request = query(db.transaction(store).objectStore(store));
      request.onsuccess = () => scope.signal.aborted?reject(scope.signal.reason):resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  } finally { db.close(); }
}

export const designNames = (scope:BrowserScope) => read<Entry[]>(scope,"names",store=>store.getAll());
export const loadDesign = (scope:BrowserScope,id:string) => read<Design | undefined>(scope,"designs",store=>store.get(id));
