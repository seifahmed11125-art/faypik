"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { pick, type Locale, type Route } from "../lib/routes";
import { clearTransfer } from "./draft-transfer";

export type BrowserScope = { owner:string; signal:AbortSignal };
const Context=createContext<BrowserScope|null>(null);
const reset="filuma:identity";
const denied="filuma:lock";

export function useBrowserScope() {
  const scope=useContext(Context);
  if(!scope) throw new Error("unverified_workspace");
  return scope;
}

export function storageKey(scope:BrowserScope,name:string) {
  return "filuma:v2:"+scope.owner+":"+name;
}

// Other tabs receive only a request to reverify, never an identity or session.
export function identityChanged() {
  clearTransfer();
  window.dispatchEvent(new Event(reset));
  if(typeof BroadcastChannel!=="undefined"){
    const channel=new BroadcastChannel(reset);
    channel.postMessage(null);
    channel.close();
  } else {
    try { localStorage.setItem(reset,crypto.randomUUID()); } catch { /* focus check remains */ }
  }
}

export async function scopedFetch(scope:BrowserScope,path:string,init:RequestInit={}) {
  const headers=new Headers(init.headers);
  headers.set("x-filuma-owner",scope.owner);
  const signal=init.signal?AbortSignal.any([scope.signal,init.signal]):scope.signal;
  signal.throwIfAborted();
  // Notify only this verified workspace. No balances or job details leave the request.
  const refresh=init.method==="POST" && (path==="/api/generation" || path==="/api/billing");
  const response=await fetch(path,{...init,headers,signal,cache:"no-store"}).finally(()=>{
    if(refresh && !scope.signal.aborted) scope.signal.dispatchEvent(new Event("credits-changed"));
  });
  signal.throwIfAborted();
  const code=[403,409].includes(response.status)?(await response.clone().json().catch(()=>null))?.error:null;
  if((response.status===401 && scope.owner!=="guest") || code==="workspace_changed" || code==="mfa_required"){
    if(!signal.aborted) window.dispatchEvent(new Event(denied));
    throw new Error("workspace_changed");
  }
  return response;
}

export function BrowserBoundary({route,locale,children,frame}:{route:Route;locale:Locale;children:ReactNode;
  frame:(content:ReactNode,scope?:BrowserScope)=>ReactNode}) {
  // The account screen must remain reachable for sign-in, recovery and MFA.
  const account=route==="account";
  const [scope,setScope]=useState<BrowserScope|null>();
  const [epoch,bump]=useState(0);
  const pane=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    let active:AbortController|undefined, pending:AbortController|undefined;
    let owner:string|undefined;
    const hide=()=>{ if(pane.current) pane.current.style.display="none"; };
    function discard(){
      hide();
      pending?.abort();
      active?.abort();
      owner=undefined;
      clearTransfer();
      bump(n=>n+1);
    }
    function lock(){
      discard();
      setScope(null);
    }
    async function verify(){
      pending?.abort();
      const check=pending=new AbortController();
      const timeout=setTimeout(()=>check.abort("timeout"),10000);
      try {
        const response=await fetch("/api/browser-scope",{cache:"no-store",signal:check.signal,redirect:"error"});
        if(!response.ok) throw new Error();
        const next=(await response.json()).owner;
        if(typeof next!=="string" || !/^(guest|[a-f0-9]{64})$/.test(next)) throw new Error();
        if(check.signal.aborted) return;
        if(owner!==next){
          if(owner) discard();
          active=new AbortController();
          owner=next;
          setScope({owner,signal:active.signal});
        }
        if(pane.current && !document.hidden && !check.signal.aborted) pane.current.style.display="contents";
      } catch {
        if(pending===check && (!check.signal.aborted || check.signal.reason==="timeout")) lock();
      } finally { clearTimeout(timeout); }
    }
    function changed(){
      discard();
      if(account) return;
      setScope(undefined);
      void verify();
    }
    function resume(){
      if(document.hidden) { hide();return; }
      if(account) { bump(n=>n+1);return; }
      hide();
      void verify();
    }
    function restore(e:PageTransitionEvent){if(e.persisted) changed();}
    function storage(e:StorageEvent){if(e.key===reset) changed();}
    const channel=typeof BroadcastChannel==="undefined"?null:new BroadcastChannel(reset);
    channel?.addEventListener("message",changed);
    window.addEventListener("storage",storage);
    window.addEventListener(reset,changed);
    window.addEventListener(denied,lock);
    window.addEventListener("pagehide",hide);
    window.addEventListener("pageshow",restore);
    if(!account) window.addEventListener("focus",resume);
    document.addEventListener("visibilitychange",resume);
    const params=new URLSearchParams(location.search);
    if(params.get("confirmation")==="ok" || params.get("recovery")==="ok") identityChanged();
    else if(!account) void verify();
    const timer=window.setInterval(()=>{if(owner && !document.hidden) void verify();},30000);
    return ()=>{
      active?.abort();pending?.abort();channel?.close();clearInterval(timer);
      window.removeEventListener("storage",storage);
      window.removeEventListener(reset,changed);
      window.removeEventListener(denied,lock);
      window.removeEventListener("pagehide",hide);
      window.removeEventListener("pageshow",restore);
      window.removeEventListener("focus",resume);
      document.removeEventListener("visibilitychange",resume);
    };
  },[account]);
  // The navigation trigger must survive the initial verification for dialog focus return.
  const body=account ? children : scope
    ? <Context.Provider value={scope}>{children}</Context.Provider>
    : scope===null
      ? <p role="alert">{pick(locale,"Workspace verification failed.","تعذّر التحقق من مساحة العمل.")} <button className="button secondary" onClick={()=>location.reload()}>{pick(locale,"Retry","إعادة المحاولة")}</button></p>
      : <p role="status">{pick(locale,"Loading workspace…","جارٍ تحميل مساحة العمل…")}</p>;
  return <div ref={pane} key={epoch} style={{display:"contents"}}>{frame(body,scope??undefined)}</div>;
}
