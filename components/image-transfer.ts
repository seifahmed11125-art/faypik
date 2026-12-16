import type {BrowserScope} from "./browser-scope";
import type {LocalTool} from "../lib/image-tool-registry";

// Same tab and verified scope only. History stores a lookup key, never image bytes.
// The URL describes navigation only. A reload cannot rehydrate a private image.
type Entry={file:File;target:LocalTool;until:number;timer:number};
const stores=new WeakMap<AbortSignal,Map<string,Entry>>();
function store(scope:BrowserScope){
  const {signal}=scope;
  signal.throwIfAborted();
  let items=stores.get(signal);
  if(!items){
    const entries=new Map<string,Entry>();
    signal.addEventListener("abort",()=>{
      entries.forEach(e=>clearTimeout(e.timer));entries.clear();stores.delete(signal);
    },{once:true});
    stores.set(signal,entries);items=entries;
  }
  return items;
}

export function remember(scope:BrowserScope,target:LocalTool,file:File){
  const items=store(scope),key=crypto.randomUUID();
  if(items.size>=4){
    const oldest=items.keys().next().value!;
    clearTimeout(items.get(oldest)?.timer);items.delete(oldest);
  }
  const ttl=5*60*1000;
  items.set(key,{target,file,until:Date.now()+ttl,timer:window.setTimeout(()=>items.delete(key),ttl)});
  return {filumaImage:key};
}

export function recall(scope:BrowserScope,target:LocalTool){
  const entry=stores.get(scope.signal)?.get(history.state?.filumaImage);
  if(!scope.signal.aborted && entry?.target===target && entry.until>Date.now())return entry.file;
}

export function forget(scope:BrowserScope){
  const key=history.state?.filumaImage,items=stores.get(scope.signal);
  clearTimeout(items?.get(key)?.timer);items?.delete(key);
}
