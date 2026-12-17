"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { ArrowRight, ArrowLeft, Check, Copy, Film, Image as Photo } from "lucide-react";
import { pick, type Locale } from "../lib/routes";
import { BrowserBoundary, useBrowserScope } from "./browser-scope";
import { studioDraft } from "./draft-transfer";

export function Composer({locale}:{locale:Locale}) {
  return <div className="fr-composer">
    <BrowserBoundary locale={locale} route="image" frame={body=>body}>
      <DraftForm locale={locale}/>
    </BrowserBoundary>
  </div>;
}

function DraftForm({locale}:{locale:Locale}) {
  const scope=useBrowserScope();
  const router=useRouter();
  const [kind,setKind]=useState<"image"|"video">("image");
  const prompt=useRef<HTMLTextAreaElement>(null);
  const t=(en:string,ar:string)=>pick(locale,en,ar);
  return <form autoComplete="off" onSubmit={e=>{
    e.preventDefault();
    if(!scope.signal.aborted && prompt.current)
      router.push(studioDraft(scope,locale,kind,prompt.current.value));
  }}>
    <textarea ref={prompt} maxLength={4000} rows={2} dir="auto" aria-label={t("Prompt","الوصف")}
      placeholder={kind==="image"?t("Describe an image…","صِف الصورة التي تتخيّلها…"):t("Describe a scene and its movement…","صِف المشهد وحركته…")}/>
    <div>
      <div role="group" aria-label={t("Studio","الاستوديو")}>
        <button type="button" aria-pressed={kind==="image"} onClick={()=>setKind("image")}><Photo/>{t("Image","صورة")}</button>
        <button type="button" aria-pressed={kind==="video"} onClick={()=>setKind("video")}><Film/>{t("Video","فيديو")}</button>
      </div>
      <button className="fr-submit">{t("Open in Studio","افتح في الاستوديو")}<ArrowRight className="directional"/></button>
    </div>
  </form>;
}

const scenes=[
  {file:"concept-1",title:["Soft focus","ضوء ناعم"],prompt:["An editorial portrait in warm side light, sculptural sunglasses, wind lifting the hair against a sand backdrop.","بورتريه بإضاءة جانبية دافئة، نظارة شمسية منحوتة وخصلات شعر تحرّكها الرياح أمام خلفية رملية."]},
  {file:"hero-pavilion",title:["Blue hour","الساعة الزرقاء"],prompt:["A glass pavilion at dusk. Warm light meets cool stone, mirrored in a still pool. Frame it low and wide.","جناح زجاجي عند الغسق. ينعكس الضوء الدافئ والحجر البارد على مياه ساكنة. لقطة واسعة من زاوية منخفضة."]},
  {file:"concept-4",title:["Liquid light","ضوء سائل"],prompt:["Iridescent glass folds into a single flowing ribbon. Peach and violet reflections, soft studio light.","زجاج متقزّح يلتفّ كشريط انسيابي واحد، بانعكاسات خوخية وبنفسجية وإضاءة استوديو ناعمة."]},
  {file:"concept-5",title:["After the rain","بعد المطر"],prompt:["Layers of mist drift across a pine forest, distant peaks lit by a break in the clouds.","طبقات من الضباب تنساب فوق غابة صنوبر، وقمم بعيدة تضيئها الشمس بين الغيوم."]},
] as const;

export function Showcase({locale}:{locale:Locale}) {
  const t=(en:string,ar:string)=>pick(locale,en,ar);
  const lang=locale==="ar"?1:0;
  const [active,setActive]=useState(0);
  const [copied,setCopied]=useState<number>();
  const sample=scenes[active].prompt[lang];
  async function copy(){
    try {await navigator.clipboard.writeText(sample);setCopied(active);}
    catch {setCopied(-1);}
  }
  function select(index:number) {
    setCopied(undefined);
    setActive((index+scenes.length)%scenes.length);
  }
  return <section className="fr-wrap fr-show">
    <div className="fr-heading"><h2>{t("Creative directions","رؤى إبداعية")}</h2>
      <div><button aria-label={t("Previous scene","المشهد السابق")} onClick={()=>select(active-1)}><ArrowLeft className="directional"/></button>
      <button aria-label={t("Next scene","المشهد التالي")} onClick={()=>select(active+1)}><ArrowRight className="directional"/></button></div>
    </div>
    <div className="fr-scenes">{scenes.map(({file,title},index)=>
      <button key={file} type="button" aria-pressed={active===index} aria-label={title[lang]} onClick={()=>select(index)}>
        <Image src={"/art/"+file+".avif"} alt="" fill unoptimized/>
        <span dir="ltr">0{index+1}</span>
        <strong>{title[lang]}</strong>
      </button>)}</div>
    <div className="fr-sample">
      <div aria-live="polite"><small>{t("Sample prompt","مثال للوصف")}</small><p key={active}>{sample}</p></div>
      <button onClick={copy}>{copied===active?<Check/>:<Copy/>}
        {copied===active?t("Copied","تم النسخ"):copied===-1?t("Select text to copy","حدّد النص لنسخه"):t("Copy prompt","نسخ الوصف")}</button>
    </div>
  </section>;
}
