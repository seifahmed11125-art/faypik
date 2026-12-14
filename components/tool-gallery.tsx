"use client";

import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { ArrowLeft, ArrowUpRight, Box, Camera, Clapperboard, Crop, Expand, Fingerprint, Frame, ImagePlus, Layers, Maximize, Monitor, Palette, Paintbrush, ScanLine, Search, Sun, WandSparkles } from "lucide-react";
import { models, type ModelId } from "../lib/generation";
import { modelCredits } from "../lib/pricing";
import { modelTrack } from "../lib/selector";
import { href, pick, type Locale } from "../lib/routes";
import { Generation } from "./generation";
import "./tool-gallery.css";

type Copy = [string,string];
type Tool = { name:Copy; detail:Copy; art:string; icon:typeof Crop } & (
  {model:ModelId; product?:boolean} | {local:"canvas"|"image-tools"} | {planned:true}
);

const product:Tool={name:["Product photography","تصوير المنتجات"], detail:["Start a perfume campaign with a ready-to-edit lighting and composition prompt.","ابدأ حملة عطر بوصف جاهز لتعديل الإضاءة والتكوين."],art:"concept-2",icon:Camera,model:"flux-schnell",product:true};
const tools:Tool[]=[
  {name:["Image editor","محرّر الصور"],detail:["Restyle a reference with a prompt.","غيّر أسلوب صورة مرجعية بوصف نصي."],art:"concept-1",icon:Paintbrush,model:"flux-edit"},
  {name:["Background removal","إزالة الخلفية"],detail:["Separate a subject for compositing.","افصل العنصر الأساسي لدمجه في تصميم."],art:"concept-0",icon:ScanLine,model:"birefnet"},
  {name:["Image upscaling","رفع دقة الصورة"],detail:["Enlarge fine details up to 4×.","كبّر التفاصيل الدقيقة حتى أربعة أضعاف."],art:"concept-3",icon:Maximize,model:"aura-sr"},
  {name:["Creative Canvas","لوحة التصميم"],detail:["Layer images, logos and bilingual type.","رتّب الصور والشعارات والنصوص العربية والإنجليزية."],art:"hero-pavilion",icon:Layers,local:"canvas"},
  {name:["Free image tools","أدوات الصور المجانية"],detail:["Crop, resize, compress and convert formats.","قص الصور وغيّر مقاسها واضغطها وحوّل صيغتها."],art:"hero-monolith",icon:Crop,local:"image-tools"},
  {name:["Image generator","مولّد الصور"],detail:["Sketch a direction from text.","حوّل وصفك إلى فكرة بصرية."],art:"concept-4",icon:ImagePlus,model:"flux-schnell"},
  {name:["Text to video","من نص إلى فيديو"],detail:["Plan a short shot with camera motion.","خطّط للقطات قصيرة بحركة كاميرا."],art:"concept-5",icon:Clapperboard,model:"wan-22"},
  {name:["Generative fill","الملء التوليدي"],detail:["Replace masked areas with inpainting.","استبدل مناطق محددة بوصف نصي."],art:"hero-monolith",icon:WandSparkles,planned:true},
  {name:["Image expansion","توسيع الصورة"],detail:["Use outpainting to extend a scene.","مدّ المشهد خارج حدود الصورة."],art:"concept-3",icon:Expand,planned:true},
  {name:["Relighting","إعادة الإضاءة"],detail:["Change the direction and tone of light.","غيّر اتجاه الضوء وحرارته."],art:"concept-1",icon:Sun,planned:true},
  {name:["AI mockups","نماذج عرض ذكية"],detail:["Place packaging designs on products.","اعرض تصميم العبوة على المنتج."],art:"concept-2",icon:Box,planned:true},
  {name:["Character & product consistency","ثبات الشخصية والمنتج"],detail:["Keep visual identity across scenes.","حافظ على الهوية البصرية بين المشاهد."],art:"concept-4",icon:Fingerprint,planned:true},
  {name:["Image to video","من صورة إلى فيديو"],detail:["Animate a still reference frame.","حرّك صورة مرجعية ثابتة."],art:"hero-pavilion",icon:Clapperboard,planned:true},
  {name:["Face restoration","ترميم الوجوه"],detail:["Recover detail in old portraits.","استعد تفاصيل الصور الشخصية القديمة."],art:"concept-1",icon:Frame,planned:true},
  {name:["Image colorization","تلوين الصور"],detail:["Add color to monochrome photos.","أضف الألوان إلى الصور بالأبيض والأسود."],art:"concept-5",icon:Palette,planned:true},
];

const candidates=[
  ["MODNet","Portrait cutouts","عزل الأشخاص","6.63 MB","Apache-2.0"],
  ["Swin2SR","2× enlargement","تكبير مرتين","21.5 MB","Apache-2.0"],
  ["BiRefNet Lite","Subject cutouts","عزل العناصر","115 MB","MIT"],
] as const;
const filters={all:["All tools","كل الأدوات"],cloud:["Sandbox","الاختبار"],free:["FREE · Local","FREE · محلي"],planned:["Planned","مخطط"]} as const;
type Filter=keyof typeof filters;

function category(tool:Tool) {
  return "local" in tool ? "free" : "model" in tool ? "cloud" : "planned";
}

function destination(locale:Locale,tool:Tool) {
  if ("local" in tool) return href(locale,tool.local);
  if ("planned" in tool) return;
  const model=models[tool.model];
  if (model.reference) return href(locale,"tools",{model:tool.model});
  return href(locale,model.kind==="Video"?"video":"image",{
    view:"draft",model:model.label,...(tool.product?{art:"5",ratio:"4:5"}:{}),
  });
}

function ToolCard({locale,tool,featured=false}:{locale:Locale;tool:Tool;featured?:boolean}) {
  const t=(en:string,ar:string)=>pick(locale,en,ar);
  const url=destination(locale,tool);
  const Icon=tool.icon;
  const Heading=featured?"h2":"h3";
  const content=<>
    <div className="tg-art">
      <Image fill src={`/art/${tool.art}.avif`} alt="" sizes={featured?"(max-width:900px) 96vw, 60vw":"(max-width:620px) 95vw, 30vw"} loading={featured?"eager":"lazy"}/>
      <span><Icon size={16}/>{"local" in tool?"FREE":"planned" in tool?"PREMIUM":modelTrack[tool.model]}</span>
    </div>
    <div className="tg-copy">
      <Heading>{t(...tool.name)} {url && !featured && <ArrowUpRight size={19}/>}</Heading>
      <p>{t(...tool.detail)}</p>
      {"model" in tool ? <>
        <strong><bdi>{models[tool.model].label}</bdi> · {t("Sandbox","اختبار")} {models[tool.model].sandboxCredits} {t("cr","رصيد")}</strong>
        <small>{t("Paid cloud estimate","تقدير السحابة المدفوعة")} · {modelCredits[tool.model]} {t("credits / output","رصيد لكل نتيجة")}</small>
      </> : "local" in tool ? <strong>{t("Local · 0 credits · no upload","محلي · دون رصيد أو رفع")}</strong> :
        <small>{t("Planned · pricing pending","مخطط · السعر قيد التحقق")}</small>}
      {featured && <span className="button primary">{t("Open Studio draft","افتح مسودة الاستوديو")} <ArrowUpRight size={16}/></span>}
    </div>
  </>;
  return url?<Link className={featured?"tg-feature":"tg-card"} href={url}>{content}</Link>:<article className="tg-card">{content}</article>;
}

export function ToolGallery({locale}:{locale:Locale}) {
  const t=(en:string,ar:string)=>pick(locale,en,ar);
  const query=useSearchParams();
  const [search,setSearch]=useState("");
  const section=query.get("section");
  const filter:Filter=section==="cloud"||section==="planned"||section==="free"?section:"all";
  const active=tools.find(tool=>"model" in tool && models[tool.model].reference && tool.model===query.get("model"));
  if (active) return <>
    <Link className="tg-back" href={href(locale,"tools")}><ArrowLeft size={16}/>{t("All tools","كل الأدوات")}</Link>
    <h1>{t(...active.name)}</h1>
    <p className="notice">{t("Sandbox uses test samples. Check the workspace mode and quote before submitting.","يستخدم الاختبار عينات توضيحية. راجع وضع مساحة العمل والسعر قبل الإرسال.")}</p>
    <Generation locale={locale} editor/>
  </>;

  const term=search.trim().toLowerCase();
  const featured=filter==="all"&&!term;
  const matches=candidates.filter(row=>row.join(" ").toLowerCase().includes(term));
  const results=(featured?tools:[product,...tools]).filter(tool=>
    (filter==="all"||category(tool)===filter) &&
    [...tool.name,...tool.detail,"model" in tool?models[tool.model].label:"", "local" in tool?"free local":""].join(" ").toLowerCase().includes(term));
  const free=filter==="free";
  return <div className="tg">
    <div className="tg-head">
      <h1>{free?t("FREE AI models & tools","نماذج وأدوات مجانية"):t("AI Tools","أدوات الذكاء الاصطناعي")}</h1>
      <Link href={href(locale,"models")}>{t("Smart model selector","اختيار النموذج الذكي")} <ArrowUpRight size={16}/></Link>
    </div>
    {featured && <div className="tg-stage">
      <ToolCard tool={product} locale={locale} featured/>
      <Link className="tg-promo" href={href(locale,"tools",{section:"free"})}>
        <Monitor size={24}/><small>FREE · {t("In your browser","داخل المتصفح")}</small>
        <h2>{t("Free AI models & tools","نماذج وأدوات مجانية")}</h2>
        <p>{t("Edit locally with Canvas and image tools. Preview the roadmap for on-device AI.","حرّر محليًا بلوحة التصميم وأدوات الصور. استكشف خطة الذكاء الاصطناعي على جهازك.")}</p>
        <strong>{t("Explore free tools","استكشف الأدوات المجانية")} <ArrowUpRight size={17}/></strong>
      </Link>
    </div>}
    <div className="tg-bar">
      <nav aria-label={t("Tool categories","فئات الأدوات")}>
        {Object.entries(filters).map(([key,copy])=><Link key={key} aria-current={filter===key?"page":undefined} scroll={false}
          onClick={()=>setSearch("")} href={href(locale,"tools",key==="all"?undefined:{section:key})}>{t(copy[0],copy[1])}</Link>)}
      </nav>
      <div className="searchbar"><Search size={17}/><input type="search" aria-label={t("Search tools","البحث في الأدوات")}
        value={search} placeholder={t("Search tools or models","ابحث عن أداة أو نموذج")} onChange={e=>setSearch(e.target.value)}/></div>
    </div>
    <h2 className="tg-heading">{free?t("Local tools","أدوات محلية"):t("Tool library","مكتبة الأدوات")} · {results.length}</h2>
    <p className="tg-caption">{free?t("No upload, credits or model download needed.","دون رفع أو رصيد أو تنزيل نماذج."):t("Illustrative artwork. Sandbox uses samples. Paid generation requires live access and a server quote.","صور توضيحية. الاختبار يستخدم عينات. التوليد المدفوع يتطلب تفعيلًا وسعرًا من الخادم.")}</p>
    <div className="tg-grid">{results.map(tool=><ToolCard key={tool.name[0]} tool={tool} locale={locale}/>)}</div>
    {!results.length && !(free && matches.length) && <p role="status" className="empty">{t("No tools match this search.","لا توجد أدوات مطابقة.")} <button className="button secondary" onClick={()=>setSearch("")}>{t("Clear search","مسح البحث")}</button></p>}
    {free && matches.length>0 && <section className="tg-road">
      <h2>{t("On-device AI · planned","ذكاء اصطناعي على الجهاز · مخطط")}</h2>
      <p>{t("No models installed by Filuma. These candidates would need a one-time download and a device check. Sizes exclude runtime memory. No cloud fallback.","لم تثبّت فيلوما أي نماذج. تتطلب هذه الخيارات تنزيلًا أوليًا وفحص توافق الجهاز. الأحجام لا تشمل ذاكرة التشغيل. لا يوجد تحويل تلقائي للسحابة.")}</p>
      {matches.map(([name,en,ar,size,license])=><div key={name}><strong>{name}</strong><span>{t(en,ar)}</span><bdi>≈ {size}</bdi><small>{license}</small></div>)}
    </section>}
  </div>;
}
