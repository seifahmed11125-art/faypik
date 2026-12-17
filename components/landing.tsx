import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Globe2, Plus } from "lucide-react";
import { href, home, label, pick, type Locale } from "../lib/routes";
import { Composer, Showcase } from "./landing-interactive";
import "./landing.css";

export function Landing({locale}:{locale:Locale}) {
  const t=(en:string,ar:string)=>pick(locale,en,ar);
  const other=locale==="en"?"ar":"en";
  const tools=[
    ["menu-plate.webp",t("Creative Canvas","لوحة التصميم"),href(locale,"canvas")],
    ["concept-3.avif",t("Crop image","قصّ الصور"),href(locale,"image-tools",{tool:"crop"})],
    ["concept-2.avif",t("Campaign designer","تصميم الحملات"),href(locale,"campaign")],
    ["concept-0.avif",t("Resize image","تغيير المقاس"),href(locale,"image-tools",{tool:"resize"})],
  ];
  const mark=<Link className="wordmark" dir="ltr" href={home(locale)} aria-label="filuma">
    <Image className="brand-symbol" src="/brand/icon-color.png" alt="" width={32} height={32} unoptimized/>
    <span className="brand-wordmark">filuma</span>
  </Link>;
  return <div className="front">
    <header><nav className="fr-wrap" aria-label={t("Main","الرئيسية")}>
      {mark}
      <Link href={home(other)} lang={other} hrefLang={other} className="fr-language"><Globe2 size={16}/>{t("العربية","English")}</Link>
      <Link href={href(locale,"pricing")}>{label(locale,"pricing")}</Link>
      <Link href={href(locale,"explore")} className="fr-enter">{t("Workspace","مساحة العمل")}<ArrowUpRight className="directional" size={17}/></Link>
    </nav></header>
    <main id="main">
      <section className="fr-hero">
        <Image className="fr-art" src="/art/hero-monolith.avif" alt="" width={1440} height={810} unoptimized preload/>
        <div className="fr-wrap">
          <div className="fr-intro">
            <p className="fr-kicker">{t("Image & video studio","استوديو الصور والفيديو")}</p>
            <h1>{t("Imagine it.","تخيّلها.")}<br/><em>{t("Shape it.","صمّمها.")}</em></h1>
            <p>{t("Start with a few words. Make the frame yours.","ابدأ ببضع كلمات، واصنع مشهدك الخاص.")}</p>
            <Composer locale={locale}/>
          </div>
        </div>
      </section>
      <Showcase locale={locale}/>
      <section className="fr-wrap fr-tools">
        <div className="fr-heading">
          <h2>{t("Popular tools","أدوات شائعة")}</h2>
          <Link href={href(locale,"tools")}>{t("All tools","كل الأدوات")}<ArrowUpRight size={18} className="directional"/></Link>
        </div>
        <div className="fr-grid">{tools.map(([file,name,url])=>
          <Link href={url} key={file}>
            <div><Image src={"/art/"+file} alt="" width={508} height={508} unoptimized={file.endsWith("avif")} sizes="(max-width:700px) 45vw, 24vw"/></div>
            {name}<ArrowUpRight size={17} className="directional"/>
          </Link>
        )}</div>
      </section>
      <section className="fr-wrap fr-help" id="faq">
        <h2>{t("Help & FAQ","المساعدة والأسئلة الشائعة")}</h2>
        <div>{[
          [t("What happens to my prompt?","ماذا يحدث لوصفي؟"),t("Studio opens an editable draft in this tab. Nothing is generated or charged when you open it. Save your draft in Studio before you leave.","يفتح الاستوديو مسودة قابلة للتعديل في علامة التبويب نفسها، دون توليد أو خصم رصيد. احفظ مسودتك في الاستوديو قبل المغادرة.")],
          [t("Which tools can I use for free?","ما الأدوات المجانية؟"),t("Crop, resize, convert and design in your browser without credits. Cloud generation is restricted. Review availability and the credit estimate in Studio before submitting.","قصّ الصور وغيّر مقاسها وصيغتها وصمّم في متصفحك دون رصيد. التوليد السحابي محدود. راجع الإتاحة والتكلفة التقديرية في الاستوديو قبل الإرسال.")],
          [t("Need account support?","تحتاج إلى مساعدة في حسابك؟"),t("Open your account for sign-in and recovery options. For payment questions, review billing and the refund policy.","افتح حسابك لتسجيل الدخول أو استعادة الوصول. لاستفسارات الدفع، راجع الفواتير وسياسة الاسترداد.")],
        ].map(([q,a],index)=><details key={q}><summary>{q}<Plus size={18}/></summary><p>{a}</p>
          {index===1 && <Link href={href(locale,"tools",{section:"free"})}>{t("Explore free tools","تصفّح الأدوات المجانية")}</Link>}
          {index===2 && <div>{(["account","billing","refunds"] as const).map(r=><Link key={r} href={href(locale,r)}>{label(locale,r)}</Link>)}</div>}
        </details>)}</div>
      </section>
    </main>
    <footer className="fr-wrap">{mark}<small>{t("Private beta","نسخة تجريبية خاصة")}</small>
      <nav aria-label={t("Footer","تذييل")}>
        {(["models","pricing"] as const).map(r=><Link key={r} href={href(locale,r)}>{label(locale,r)}</Link>)}
        <a href="#faq">{t("Help & FAQ","المساعدة")}</a>
        {(["privacy","terms","refunds"] as const).map(r=><Link key={r} href={href(locale,r)}>{label(locale,r)}</Link>)}
      </nav>
    </footer>
  </div>;
}
