"use client";

import Script from "next/script";
import { useEffect, useRef, useState } from "react";
import { pick, type Locale } from "../lib/routes";

type Widget = {
  render(node:HTMLElement, options:{sitekey:string;language:string;size:string}):string;
  remove(id:string):void;
};

export function Turnstile({locale,busy}:{locale:Locale;busy:boolean}) {
  const node=useRef<HTMLDivElement>(null);
  const [ready,setReady]=useState(false);
  const [failed,setFailed]=useState(false);
  const sitekey=process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  useEffect(()=>{
    const api=(window as Window & {turnstile?:Widget}).turnstile;
    if (!ready || !api || !node.current || !sitekey || busy) return;
    const id=api.render(node.current,{sitekey,language:locale,size:"flexible"});
    return ()=>api.remove(id);
  },[ready,busy,sitekey,locale]);
  if (!sitekey || failed) return <p role="alert">{pick(locale,"Verification unavailable. Please try again later.","التحقق غير متاح. حاول لاحقًا.")}</p>;
  return <>
    <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
      onReady={()=>setReady(true)} onError={()=>setFailed(true)}/>
    <div ref={node}/>
  </>;
}
