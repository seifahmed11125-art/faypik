"use client";

import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import { ArrowLeft, ArrowUpRight, Box, Camera, Clapperboard, Crop, Expand, Fingerprint, Frame, ImagePlus, Layers, Maximize, Move, Pencil, Palette, Paintbrush, ScanLine, Search, Sun, WandSparkles } from "lucide-react";
import { models, type ModelId } from "../lib/generation";
import { modelCredits } from "../lib/pricing";
import { modelTrack } from "../lib/selector";
import { href, pick, type Locale } from "../lib/routes";
import { Generation } from "./generation";
import { ImageTools } from "./image-tools";
import { imageTools,loopback,toolLink,utilities,utility } from "../lib/image-tool-registry";
import "./tool-gallery.css";

const subscribe = () => () => {};


type Copy = [string,string];
const groups={
  image:["Image","صور"],video:["Video","فيديو"],editing:["Editing","تحرير"],
  photo:["Photography","تصوير"],marketing:["Marketing","تسويق"],design:["Design","تصميم"],
} as const;
type Group=keyof typeof groups;
type Tool = { effect?:string; name:Copy; detail:Copy; art:string; groups:Group[]; icon:typeof Crop } & (
  {model:ModelId; draft?:number} | {local:"canvas"|"image-tools"} | {planned:true}
);

const features:Tool[]=[
  {name:["Product photography","تصوير المنتجات"],detail:["Style a fragrance campaign with sculpted light.","صمّم حملة عطر بإضاءة منحوتة."],groups:["photo","marketing","image"],art:"concept-2",icon:Camera,model:"flux-schnell",draft:5},
  {name:["Fashion Studio","استوديو الأزياء"],detail:["Direct a sunlit editorial portrait.","أخرج بورتريه أزياء بضوء الشمس."],groups:["photo","image"],art:"concept-1",icon:Camera,model:"flux-schnell",draft:9},
  {name:["Cinema Studio","استوديو السينما"],detail:["Plan a slow tracking shot through mist.","خطّط للقطة تتبّع بطيئة عبر الضباب."],groups:["video"],art:"concept-5",icon:Clapperboard,model:"wan-22",draft:8},
];
const tools:Tool[]=[
  {name:["AI Commercials","إعلانات بالذكاء الاصطناعي"],detail:["Turn a product brief into a video spot.","حوّل موجز المنتج إلى إعلان فيديو."],groups:["marketing","video"],art:"hero-monolith",icon:Clapperboard,planned:true},
  {effect:"background",name:["Background removal","إزالة الخلفية"],detail:["Separate a subject for compositing.","افصل العنصر الأساسي لدمجه في تصميم."],groups:["editing","image","photo"],art:"concept-0",icon:ScanLine,model:"birefnet"},
  {effect:"image-upscaling",name:["Image upscaling","رفع دقة الصورة"],detail:["AI enhancement is currently unavailable.","التحسين بالذكاء الاصطناعي غير متاح حاليًا."],groups:["editing","image"],art:"concept-3",icon:Maximize,model:"aura-sr"},
  {effect:"motion",name:["Motion Control","التحكم بالحركة"],detail:["Map a motion path onto a scene.","ارسم مسار الحركة داخل المشهد."],groups:["video","editing"],art:"concept-7.svg",icon:Move,planned:true},
  {name:["Image editor","محرّر الصور"],detail:["Restyle a reference with a prompt.","غيّر أسلوب صورة مرجعية بوصف نصي."],groups:["editing","image"],art:"concept-4",icon:Paintbrush,model:"flux-edit"},
  {name:["Creative Canvas","لوحة التصميم"],detail:["Layer images, logos and bilingual type.","رتّب الصور والشعارات والنصوص العربية والإنجليزية."],groups:["design","marketing"],art:"concept-6.svg",icon:Layers,local:"canvas"},
  {name:["Free image tools","أدوات الصور المجانية"],detail:["Crop, resize, compress and convert formats.","قص الصور وغيّر مقاسها واضغطها وحوّل صيغتها."],groups:["design","editing","image"],art:"concept-4.svg",icon:Crop,local:"image-tools"},
  {name:["Image generator","مولّد الصور"],detail:["Sketch a direction from text.","حوّل وصفك إلى فكرة بصرية."],groups:["image","design"],art:"concept-7.svg",icon:ImagePlus,model:"flux-schnell"},
  {name:["Text to video","من نص إلى فيديو"],detail:["Plan a short shot with camera motion.","خطّط للقطات قصيرة بحركة كاميرا."],groups:["video"],art:"hero-pavilion",icon:Clapperboard,model:"wan-22"},
  {effect:"camera",name:["Camera Angles","زوايا الكاميرا"],detail:["Reframe a subject from new viewpoints.","غيّر زاوية رؤية العنصر."],groups:["photo","image"],art:"concept-0",icon:Camera,planned:true},
  {effect:"sketch",name:["Sketch to Render","من رسم إلى تصميم"],detail:["Visualize a building from linework.","حوّل الخطوط المعمارية إلى مشهد."],groups:["design","image"],art:"hero-pavilion",icon:Pencil,planned:true},
  {effect:"generative",name:["Generative fill","الملء التوليدي"],detail:["Replace masked areas with inpainting.","استبدل مناطق محددة بوصف نصي."],groups:["editing","image"],art:"concept-4.svg",icon:WandSparkles,planned:true},
  {effect:"image-expansion",name:["Image expansion","توسيع الصورة"],detail:["Use outpainting to extend a scene.","مدّ المشهد خارج حدود الصورة."],groups:["editing","image"],art:"concept-3",icon:Expand,planned:true},
  {effect:"relight",name:["Relight","إعادة الإضاءة"],detail:["Change the direction and tone of light.","غيّر اتجاه الضوء وحرارته."],groups:["photo","editing"],art:"hero-monolith",icon:Sun,planned:true},
  {name:["AI mockups","نماذج عرض ذكية"],detail:["Place packaging designs on products.","اعرض تصميم العبوة على المنتج."],groups:["marketing","design"],art:"concept-10.svg",icon:Box,planned:true},
  {effect:"character",name:["Character & product consistency","ثبات الشخصية والمنتج"],detail:["Keep visual identity across scenes.","حافظ على الهوية البصرية بين المشاهد."],groups:["marketing","image"],art:"concept-10.svg",icon:Fingerprint,planned:true},
  {effect:"image-to",name:["Image to video","من صورة إلى فيديو"],detail:["Animate a still reference frame.","حرّك صورة مرجعية ثابتة."],groups:["video"],art:"concept-5",icon:Clapperboard,planned:true},
  {effect:"face",name:["Face restoration","ترميم الوجوه"],detail:["Recover detail in old portraits.","استعد تفاصيل الصور الشخصية القديمة."],groups:["photo","editing"],art:"concept-1",icon:Frame,planned:true},
  {name:["Image colorization","تلوين الصور"],detail:["Add color to monochrome photos.","أضف الألوان إلى الصور بالأبيض والأسود."],groups:["editing","image"],art:"concept-5",icon:Palette,planned:true},
];

const filters={all:["All tools","كل الأدوات"],...groups,free:["Free Tools","أدوات مجانية"],cloud:["Sandbox","الاختبار"],unavailable:["Unavailable","غير متاح"],planned:["Planned","مخطط"]} as const;
type Filter=keyof typeof filters;

function category(tool:Tool) {
  if("model" in tool && tool.model==="aura-sr")return imageTools.upscale.status;
  return "local" in tool ? "free" : "model" in tool ? "cloud" : "planned";
}

function destination(locale:Locale,tool:Tool) {
  if ("local" in tool) return href(locale,tool.local);
  if ("planned" in tool) return;
  const model=models[tool.model];
  if (model.reference) return href(locale,"tools",{model:tool.model,...(tool.model==="birefnet"?{mode:"sandbox"}:{})});
  return href(locale,model.kind==="Video"?"video":"image",{
    view:"draft",model:model.label,...(tool.draft?{art:String(tool.draft),ratio:tool.draft===8?"16:9":"4:5"}:{}),
  });
}

function ToolCard({locale,tool,featured=false}:{locale:Locale;tool:Tool;featured?:boolean}) {
  const t=(en:string,ar:string)=>pick(locale,en,ar);
  const url=destination(locale,tool);
  const Icon=tool.icon;
  const Heading=featured?"h2":"h3";
  const src="/art/"+tool.art+(tool.art.endsWith(".svg")?"":".avif");
  const offline=category(tool)==="unavailable";
  const content=<>
    <div className="tg-art" data-effect={tool.effect}>
      <Image fill src={src} alt="" sizes="(max-width:640px) 90vw, (max-width:1100px) 46vw, 30vw" loading={featured?"eager":"lazy"}/>
      {(Icon===Maximize||Icon===Palette||Icon===Frame||Icon===Pencil||Icon===Sun) &&
        <Image fill src={src} alt="" sizes="(max-width:640px) 90vw, 28vw"/>}
      <span><Icon size={15}/>{featured?tool.groups.includes("video")?t("Still · motion study","صورة بحركة توضيحية"):t("Image draft","مسودة صورة"):
        offline?t("Unavailable","غير متاح"):"local" in tool?t("Free · Local","مجاني · محلي"):"planned" in tool?t("Planned","مخطط"):models[tool.model].reference?t("Sandbox","اختبار"):t("Studio draft","مسودة")}</span>
    </div>
    <div className="tg-copy">
      <Heading>{t(...tool.name)} {url && !featured && <ArrowUpRight size={18}/>}</Heading>
      <p>{t(...tool.detail)}</p>
      {featured?<span>{t("Open Studio draft","افتح مسودة الاستوديو")} <ArrowUpRight size={16}/></span>:
        offline?<strong>{t("View availability","عرض الحالة")}</strong>:"model" in tool ? <>
        <strong><bdi>{modelTrack[tool.model]} · {models[tool.model].label}</bdi> · {t("Sandbox","اختبار")} {models[tool.model].sandboxCredits} {t("cr","رصيد")}</strong>
        <small>{t("Paid cloud estimate","تقدير السحابة المدفوعة")} · {modelCredits[tool.model]} {t("credits / output","رصيد لكل نتيجة")}</small>
      </> : "local" in tool && <strong>{t("Local · 0 credits · no upload","محلي · دون رصيد أو رفع")}</strong>}
    </div>
  </>;
  return url?<Link className={featured?"tg-feature":"tg-card"} href={url}>{content}</Link>:<article className="tg-card">{content}</article>;
}

export function ToolGallery({locale}:{locale:Locale}) {
  const t=(en:string,ar:string)=>pick(locale,en,ar);
  const query=useSearchParams();
  const [search,setSearch]=useState("");
  const local=useSyncExternalStore(subscribe,loopback,()=>false);
  const model=query.get("model");
  if(utility(query.get("tool"))) return <ImageTools locale={locale}/>;
  if((model==="modnet" || (model==="birefnet" && query.get("mode")!=="sandbox")) && local) return <ImageTools locale={locale} portrait/>;
  if(model==="modnet" || model==="aura-sr"){
    const up=model==="aura-sr";
    const info=up?imageTools.upscale:imageTools.portrait;
    return <section className="tg">
      <Link className="tg-back" href={href(locale,"tools")}><ArrowLeft size={16}/>{t("All tools","كل الأدوات")}</Link>
      <div className="tg-paused">
        <Image src={"/art/"+info.art+".avif"} alt="" width={560} height={560}/>
        <div><strong>{t("Unavailable","غير متاح")}</strong>
          <h1>{t(info.name[0],info.name[1])}</h1>
          <p>{up?t(...imageTools.upscale.detail):t("This experiment is available only in the local preview.","هذه التجربة متاحة في المعاينة المحلية فقط.")}</p>
          {up && <Link className="button primary" href={toolLink(locale,"resize")}>{t("Open Resize · no AI","تغيير الحجم دون ذكاء اصطناعي")}<ArrowUpRight size={16}/></Link>}
          <small>{t("Illustrative artwork","صورة توضيحية")}</small>
        </div>
      </div>
    </section>;
  }
  const section=query.get("section");
  const filter:Filter=section && Object.hasOwn(filters,section)?section as Filter:"all";
  const active=tools.find(tool=>"model" in tool && models[tool.model].reference && tool.model===query.get("model"));
  if (active) return <>
    <Link className="tg-back" href={href(locale,"tools")}><ArrowLeft size={16}/>{t("All tools","كل الأدوات")}</Link>
    <h1>{t(...active.name)}</h1>
    <p className="notice">{t("Sandbox uses test samples. Check the workspace mode and quote before submitting.","يستخدم الاختبار عينات توضيحية. راجع وضع مساحة العمل والسعر قبل الإرسال.")}</p>
    {model==="birefnet" && local && <Link className="tg-back" href={toolLink(locale,"portrait")}>{t("Use local portrait removal · no upload","عزل الأشخاص محليًا دون رفع")} <ArrowUpRight size={16}/></Link>}
    <Generation locale={locale} editor/>
  </>;

  const term=search.trim().toLowerCase();
  const featured=filter==="all"&&!term;
  const free=filter==="free";
  const showLocal=free||["all","editing","image","photo"].includes(filter);
  const ids=showLocal?[...(local?["portrait" as const]:[]),...(free||term?utilities:[])].filter(id=>{
    const item=imageTools[id];
    return [...item.name,...item.detail,id==="portrait"?"MODNet":"",id,"local free"].join(" ").toLowerCase().includes(term);
  }):[];
  const results=(featured?tools:[...features,...tools]).filter(tool=>
    !(showLocal && (free||term) && "local" in tool && tool.local==="image-tools") && (filter==="all"||category(tool)===filter||tool.groups.some(group=>group===filter)) &&
    [...tool.name,...tool.detail,"model" in tool?models[tool.model].label:"", "local" in tool?"free local":""].join(" ").toLowerCase().includes(term));
  const total=results.length+ids.length;
  return <div className="tg">
    <div className="tg-head">
      <h1>{free?t("Free tools","أدوات مجانية"):t("Creative tools","أدوات الإبداع")}</h1>
      <div className="searchbar"><Search size={17}/><input type="search" aria-label={t("Search tools","البحث في الأدوات")}
        value={search} placeholder={t("Search tools or models","ابحث عن أداة أو نموذج")} onChange={e=>setSearch(e.target.value)}/></div>
      <Link href={href(locale,"models")}>{t("Smart model selector","اختيار النموذج الذكي")} <ArrowUpRight size={16}/></Link>
    </div>
    {featured && <section className="tg-stage" aria-label={t("Featured drafts","مسودات مميزة")}>
      {features.map(tool=><ToolCard key={tool.art} tool={tool} locale={locale} featured/>)}
    </section>}
    <nav className="tg-bar" aria-label={t("Tool categories","فئات الأدوات")}>
      {Object.entries(filters).map(([key,copy])=><Link key={key} aria-current={filter===key?"page":undefined}
        aria-label={key==="free"?t("Explore free tools","استكشف الأدوات المجانية"):undefined}
        onClick={()=>setSearch("")} href={href(locale,"tools",key==="all"?undefined:{section:key})}>{t(copy[0],copy[1])}</Link>)}
    </nav>
    <h2 className="tg-heading">{free?t("Local tools","أدوات محلية"):t("Tool library","مكتبة الأدوات")} · {total}</h2>
    <p className="tg-caption">{free?t("Processed on your device. No uploads or credits.","معالجة على جهازك دون رفع الصور أو استهلاك الرصيد."):t("Illustrative artwork. Sandbox uses samples. Paid generation requires live access and a server quote.","صور توضيحية. الاختبار يستخدم عينات. التوليد المدفوع يتطلب تفعيلًا وسعرًا من الخادم.")}</p>
    <div className={free?"tg-local tg-free":"tg-local"}>{ids.map(id=>{
      const item=imageTools[id],Glyph=item.icon;
      return <Link key={id} href={toolLink(locale,id)} data-tool={id} className={id==="portrait"?"tg-local-card portrait-link":"tg-local-card"}>
        <Image src={"/art/"+item.art+".avif"} alt="" fill sizes="(max-width:700px) 90vw, 32vw"/>
        <span><Glyph size={17}/>{id==="portrait"?t("Experimental · MODNet","تجريبي · MODNet"):t("Local","محلي")}</span>
        {free && id==="crop" && <i className="tg-frame" aria-hidden="true"/>}
        <h3>{t(item.name[0],item.name[1])} <ArrowUpRight size={18}/></h3>
        <p>{id==="portrait"?t("People only · transparent PNG · 37 MB first run","للأشخاص فقط · PNG شفافة · ٣٧ ميغابايت أول مرة"):
          id==="compress"?t("Sample at 60% quality · 19.0 → 10.3 KiB","مثال بجودة ٦٠٪ · من ١٩ إلى ١٠٫٣ كيلوبايت"):
          id==="resize"?t("Fit or fill a pixel size · no AI","احتواء أو ملء الأبعاد دون ذكاء اصطناعي"):
          id==="crop"?t("Drag to frame · 1:1, 4:5, 16:9 or 9:16","حدّد الإطار بالسحب أو اختر نسبة جاهزة"):
          t(item.detail[0],item.detail[1])}</p>
      </Link>;
    })}{free && results.map(tool=><ToolCard key={tool.name[0]} tool={tool} locale={locale}/>)}</div>
    <div className="tg-grid">{!free && results.map(tool=><ToolCard key={tool.name[0]} tool={tool} locale={locale}/>)}</div>
    {!total && <p role="status" className="empty">{t("No tools match this search.","لا توجد أدوات مطابقة.")} <button className="button secondary" onClick={()=>setSearch("")}>{t("Clear search","مسح البحث")}</button></p>}

  </div>;
}
