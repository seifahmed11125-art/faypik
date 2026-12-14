"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowDown, Layers } from "lucide-react";
import { dualPrice, FxNotice } from "./fx-preview";
import type { Preview } from "../lib/server/fx";
import type { Offer } from "../lib/commerce";
import { BudgetPlanner } from "./budget-planner";
import { plans, creditPacks } from "../lib/pricing";
import { budgetSplit } from "../lib/selector";
import { href, pick, type Locale } from "../lib/routes";
import "./plan-guide.css";

export function PriceGuide({fx,locale,offers,environment,loading}:{
  fx:Preview; locale:Locale; offers:Offer[]; environment:"test"|"live"|null; loading:boolean;
}) {
  const t=(en:string,ar:string)=>pick(locale,en,ar);
  const fmt=(n:number)=>n.toLocaleString(locale);
  const [currency,setCurrency]=useState<"USD"|"EGP">("USD");
  const [planId,setPlanId]=useState("starter");
  function volume(n:number) {
    const {images,clips}=budgetSplit(n);
    return t(`≈ ${fmt(images)} images or ${fmt(clips)} clips`,`≈ ${fmt(images)} صورة أو ${fmt(clips)} مقطع`);
  }
  return <div className="pg">
    <header>
      <div>
        <small>{loading?t("Checking availability…","جارٍ التحقق…"):environment==="test"?t("Payment test mode","وضع اختبار الدفع"):environment?t("Monthly plans","باقات شهرية"):t("Pricing preview · checkout closed","معاينة الأسعار · الدفع مغلق")}</small>
        <h1>{t("Plans & credits","الباقات والأرصدة")}</h1>
      </div>
      <div className="pg-switch" role="group" aria-label={t("Currency","العملة")} dir="ltr">
        {(["USD","EGP"] as const).map(code=><button key={code} aria-pressed={currency===code} onClick={()=>setCurrency(code)}>{code}</button>)}
      </div>
    </header>
    <p><FxNotice fx={fx} locale={locale}/></p>
    <div className="pg-plans">{plans.map(p=>{
      const offer=offers.find(o=>o.currency===currency && o.kind==="subscription" && o.plan===p.id && (currency!=="EGP" || o.amount===fx.amounts[p.id]));
      const n=p.credits || p.welcomeCredits;
      const name=t(...p.name);
      const [price,alt]=dualPrice(fx,p.id,p.usd,currency,locale);
      return <article key={p.id} data-plan={p.id}>
        <div className="pg-orbit" aria-hidden="true"><i/><i/><i/></div>
        <h2>{name}</h2>
        <p>{t(...p.audience)}</p>
        <div className="pg-price"><bdi>{price}</bdi> {p.usd>0 && <span>{t("/ mo","شهريًا")}</span>}<br/><span><bdi>{alt}</bdi></span></div>
        <strong>{fmt(n)} {p.credits?t("credits / month","رصيد شهريًا"):t("welcome credits · paused","رصيد ترحيبي · متوقف")}</strong>
        <p>{p.credits?volume(n):t("Up to 3 images or one 2s clip","حتى ٣ صور أو مقطع لثانيتين")}</p>
        <ul>
          <li>{t(`${p.dailyJobs} jobs/day · ${p.parallel} parallel`,`${p.dailyJobs} طلب يوميًا · ${p.parallel} متزامن`)}</li>
          <li>{Number(p.maxImage)/1024}K {t("images","للصور")}{p.videoAudio && t(" · video audio"," · فيديو بصوت")}</li>
          <li>{p.commercial?t("Commercial use*","استخدام تجاري*"):t("Personal use","استخدام شخصي")}{p.watermark && t(" · watermark"," · علامة مائية")}{p.priority && t(" · priority"," · أولوية")}</li>
        </ul>
        <Link className={offer || p.id==="creator"?"button primary":"button secondary"} href={offer?href(locale,"billing",{offer:offer.id}):href(locale,"account")}>
          {offer?t("Subscribe","اشترك"):p.id==="free"?t("Start free","ابدأ مجانًا"):t("Request early access","اطلب وصولًا مبكرًا")}
        </Link>
        <a className="pg-link" href="#calculator" onClick={()=>setPlanId(p.id)}>{t(`Calculate ${name}`,`احسب باقة ${name}`)} <ArrowDown size={14}/></a>
      </article>;
    })}</div>
    <p>{t("Estimates use FLUX.1 Schnell or Wan 2.2 (~5 seconds). Plan limits vary by model. *Commercial use requires rights to inputs and compliance with provider terms.","التقديرات تستخدم FLUX.1 Schnell أو Wan 2.2 (نحو ٥ ثوانٍ). الحدود تختلف حسب النموذج. *يلزم امتلاك حقوق المدخلات والالتزام بشروط المزوّد.")}</p>
    <BudgetPlanner key={planId==="free"?"trial":"paid"} locale={locale} planId={planId} setPlanId={setPlanId}/>
    <div className="pg-local">
      <Layers size={20}/> <strong>FREE · {t("0 credits in your browser","بلا رصيد في متصفحك")}</strong>
      <Link href={href(locale,"canvas")}>{t("Creative Canvas","لوحة التصميم")}</Link>
      <Link href={href(locale,"image-tools")}>{t("Crop, resize & convert","قص وتغيير الحجم والتحويل")}</Link>
    </div>
    <h2>{t("Credit packs","باقات الرصيد")}</h2>
    <div className="pg-packs">{creditPacks.map(pack=><Link key={pack.credits} href={href(locale,"account")}>
      <strong>{t(pack.name[0],pack.name[1])}<br/>{dualPrice(fx,"pack-"+pack.credits,pack.usd,currency,locale).map((label,i)=><bdi key={label}>{i?" · ":""}{label}</bdi>)}</strong>
      <p>{volume(pack.credits)}</p>
      {environment?t("Buy credits","اشترِ رصيدًا"):t("Available at launch","متاح عند الإطلاق")} ↗
    </Link>)}</div>
    <p>{t("Unused credits stay in the current balance. There is no automatic expiry or monthly reset today. Paid features require an active plan. Launch terms may change.","يبقى الرصيد غير المستخدم دون انتهاء تلقائي أو تصفير شهري حاليًا. المزايا المدفوعة تتطلب اشتراكًا ساريًا. قد تتغير الشروط عند الإطلاق.")}</p>
  </div>;
}
