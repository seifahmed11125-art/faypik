"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowDown, Layers, Check, CircleDollarSign, Plus, LockKeyhole } from "lucide-react";
import { dualPrice, FxNotice } from "./fx-preview";
import type { Preview } from "../lib/server/fx";
import type { Offer } from "../lib/commerce";
import { BudgetPlanner } from "./budget-planner";
import { plans, creditPacks, type Plan } from "../lib/pricing";
import { budgetSplit } from "../lib/selector";
import { href, pick, type Locale } from "../lib/routes";
import "./plan-guide.css";

const paid=plans.filter(p=>p.usd>0);
const free=plans.find(p=>p.id==="free")!;

// Display rows only. Entitlements and authorization remain server-owned.
type Comparison={label:string; value:(plan:Plan)=>string};

function Emblem({index}:{index:number}) {
  return <svg className="pg-emblem" viewBox="0 0 110 90" aria-hidden="true" fill="none" stroke="currentColor">
    {Array.from({length:15},(_,i)=><rect key={i} x="23" y="25" width="64" height="40"
      rx={[20,10,19,5][index]} opacity={.28+i*.05}
      transform={`rotate(${-38+i*(index+1)*2} 55 45) translate(0 ${(i-7)*1.85})`}/>)}
  </svg>;
}

export function PriceGuide({fx,locale,offers,environment,loading}:{
  fx:Preview; locale:Locale; offers:Offer[]; environment:"test"|"live"|null; loading:boolean;
}) {
  const t=(en:string,ar:string)=>pick(locale,en,ar);
  const fmt=(n:number)=>n.toLocaleString(locale);
  const [currency,setCurrency]=useState<"USD"|"EGP">("USD");
  const [planId,setPlanId]=useState("starter");
  function volume(n:number) {
    const {images,clips}=budgetSplit(n);
    return t(`≈ ${fmt(images)} images or ${fmt(clips)} clips`,`نحو ${fmt(images)} صورة أو ${fmt(clips)} ${clips<=10?"مقاطع":"مقطعًا"}`);
  }
  const basis=<>{t("Illustrative volumes for the full balance using","تقديرات لاستخدام الرصيد كاملًا مع")} <bdi>FLUX.1 Schnell (1 MP)</bdi> {t("or","أو")} <bdi>Wan 2.2 (480p · 81 {t("frames","إطارًا")} · 5s)</bdi>. {t("Actual output varies by settings and daily limits.","يختلف عدد النتائج حسب الإعدادات وطلبات التوليد يوميًا.")}</>;
  const rows:Comparison[]=[
    {label:t("Monthly credits","الرصيد الشهري"),value:p=>fmt(p.credits)},
    {label:t("Daily job limit","الحد اليومي للطلبات"),value:p=>fmt(p.dailyJobs)},
    {label:t("Concurrent jobs","الطلبات المتزامنة"),value:p=>fmt(p.parallel)},
    {label:t("Approved models","النماذج المعتمدة"),value:()=>t("All","جميعها")},
    {label:t("Quality & resolution","الجودة والدقة"),value:()=>t("By model","حسب النموذج")},
    {label:t("Credit cost per operation","التكلفة لكل عملية"),value:()=>t("Same rates","سعر موحّد")},
    {label:t("Commercial use*","الاستخدام التجاري*"),value:p=>p.commercial?t("Yes","نعم"):"—"},
  ];
  const faq=[
    [t("Can I pay today?","هل يمكنني الدفع الآن؟"),t("Checkout is closed. No payment method or automatic renewal is active here. EGP figures use a historical rate rounded up to whole pounds. Payment requires a fresh, verified server quote with fees and taxes.","الدفع غير متاح حاليًا ولا توجد وسيلة دفع أو عملية تجديد تلقائي مفعّلة هنا. المبالغ بالجنيه مبنية على سعر تاريخي ومقرّبة لأعلى لأقرب جنيه. يتطلب الدفع عرضًا حديثًا موثّقًا من الخادم يشمل الرسوم والضرائب.")],
    [t("Do unused credits expire?","هل تنتهي صلاحية الرصيد؟"),t("Balances currently carry forward without automatic expiry or a monthly reset. Paid features require an active subscription. Launch terms may change.","ينتقل الرصيد حاليًا دون انتهاء تلقائي أو تصفير شهري. تتطلب المزايا المدفوعة اشتراكًا ساريًا وقد تتغير الشروط عند الإطلاق.")],
    [t("How do welcome credits work?","كيف يعمل الرصيد الترحيبي؟"),t("Grants and redemption are paused. The one-time offer requires verification and separate approval. Only eligible presets qualify for up to three images or one silent two-second clip, within the balance and spending limits.","المنح والاستخدام متوقفان. يتطلب العرض لمرة واحدة التحقق وموافقة مستقلة. يقتصر على إعدادات مؤهلة لثلاث صور كحد أقصى أو مقطع صامت لثانيتين ضمن الرصيد وحدود الإنفاق.")],
    [t("Does a higher plan change output quality?","هل تزيد الجودة مع الباقة الأعلى؟"),t("All paid plans share approved models, settings and credit rates. Choose by volume and how many jobs you need to run together.","تتساوى الباقات المدفوعة في النماذج المعتمدة والإعدادات وأسعار العمليات. اختر حسب حجم العمل وعدد الطلبات المتزامنة.")],
  ];
  return <div className="pg">
    <header>
      <small><LockKeyhole size={14}/>{loading?t("Checking availability…","جارٍ التحقق…"):environment==="test"?t("Payment test mode","وضع اختبار الدفع"):environment && offers.length?t("Monthly plans","باقات شهرية"):t("Pricing preview · checkout closed","معاينة الأسعار · الدفع مغلق")}</small>
      <h1>{t("Plans & credits","الباقات والأرصدة")}</h1>
      <p>{t("Choose your monthly volume. Every paid plan shares the same approved models, quality and credit rates.","اختر الباقة التي تناسب استخدامك الشهري. تتساوى الباقات المدفوعة في النماذج المعتمدة وجودة النتائج وتكلفة كل عملية.")}</p>
    </header>
    <div className="pg-bar">
      <nav><a href="#calculator">{t("Credit calculator","حاسبة الرصيد")} ↓</a><a href="#compare">{t("Compare plans","مقارنة الباقات")} ↓</a><a href="#packs">{t("Credit packs","باقات الرصيد")} ↓</a></nav>
      <div className="pg-switch" role="group" aria-label={t("Currency","العملة")} dir="ltr">
        {(["USD","EGP"] as const).map(code=><button key={code} aria-pressed={currency===code} onClick={()=>setCurrency(code)}>{code}</button>)}
      </div>
    </div>
    <p className="pg-fx"><FxNotice fx={fx} locale={locale}/></p>
    <div className="pg-plans">{paid.map((p,index)=>{
      const [price,alt]=dualPrice(fx,p.id,p.usd,currency,locale);
      const offer=environment && currency==="USD" && offers.find(o=>o.currency===currency && o.kind==="subscription" && o.plan===p.id && o.amount===100*p.usd && o.credits===p.credits);
      const name=t(...p.name);
      return <article key={p.id} data-plan={p.id}>
        <Emblem index={index}/>
        <h2>{name}</h2>
        <p>{t(...p.audience)}</p>
        <div className="pg-price"><bdi>{price}</bdi> <span>{t("/ mo","شهريًا")}</span>
          <small><bdi>{alt}</bdi> · {currency==="USD"?t("Illustrative estimate","تقدير استرشادي"):t("EGP is illustrative","السعر بالجنيه استرشادي")}</small>
        </div>
        <strong>{fmt(p.credits)} {t("credits / month","رصيد شهريًا")}</strong>
        <p>{volume(p.credits)}</p>
        <ul>
          <li><Check/>{t(`${fmt(p.dailyJobs)} jobs per day`,`الحد اليومي: ${fmt(p.dailyJobs)} طلبًا`)}</li>
          <li><Check/>{t(p.parallel===1?"One job at a time":`${p.parallel} concurrent jobs`,p.parallel===1?"طلب واحد في كل مرة":p.parallel===2?"طلبان متزامنان":`${fmt(p.parallel)} طلبات متزامنة`)}</li>
          <li><Check/>{t("Commercial use*","استخدام تجاري*")}</li>
        </ul>
        <a className="pg-action" aria-label={t(`Estimate your usage · ${name}`,`احسب استهلاكك · ${name}`)} href="#planner" onClick={()=>setPlanId(p.id)}>{t("Estimate your usage","احسب استهلاكك")} <ArrowDown size={16}/></a>
        {offer && <Link href={href(locale,"billing",{offer:offer.id})}>{t("Review subscription","راجع الاشتراك")}</Link>}
      </article>;
    })}</div>
    <p className="pg-note">{basis}<br/>{t("*Commercial use requires input rights and compliance with provider terms.","*يتطلب الاستخدام التجاري امتلاك حقوق المدخلات والالتزام بشروط المزوّد.")}</p>
    <section className="pg-local">
      <div>
        <h2><Layers/>{t(...free.name)}</h2>
        <strong>{t("Browser tools · 0 credits","أدوات مجانية تعمل داخل المتصفح")}</strong>
        <div className="pg-links">
          <Link href={href(locale,"canvas")}>{t("Creative Canvas","لوحة التصميم")} ↗</Link>
          <Link href={href(locale,"image-tools")}>{t("Image tools","أدوات الصور")} ↗</Link>
        </div>
      </div>
      <div>
        <strong>{fmt(free.welcomeCredits)} {t("one-time welcome credits · paused","رصيدًا ترحيبيًا لمرة واحدة · العرض متوقف")}</strong>
        <p>{t("Grants and free cloud generation are unavailable.","لا يتوفر حاليًا رصيد ترحيبي أو توليد سحابي مجاني.")}</p>
        <a href="#planner" onClick={()=>setPlanId("free")}>{t("Simulate welcome credits","احسب استهلاك الرصيد الترحيبي")} ↓</a>
      </div>
    </section>
    <div id="planner"><BudgetPlanner key={planId==="free"?"trial":"paid"} locale={locale} planId={planId} setPlanId={setPlanId}/></div>
    <section id="compare" className="pg-section">
      <h2 id="compare-title">{t("Compare plans","مقارنة الباقات")}</h2>
      <p className="pg-scroll-tip">{t("Scroll sideways to compare all four plans.","مرّر الجدول أفقيًا لمقارنة الباقات الأربع.")}</p>
      <div className="pg-scroll" role="region" tabIndex={0} aria-labelledby="compare-title">
      <table><thead><tr><th scope="col">{t("Monthly USD","شهريًا بالدولار")}</th>{paid.map(p=><th scope="col" key={p.id}>{t(...p.name)}<small dir="ltr">${p.usd}</small></th>)}</tr></thead>
        <tbody>{rows.map(row=><tr key={row.label}><th scope="row">{row.label}</th>{paid.map(p=><td key={p.id}>{row.value(p)}</td>)}</tr>)}</tbody>
      </table></div>
      <p className="pg-note">{t("*Provider terms and rights to your inputs apply.","*تسري شروط المزوّد وحقوق استخدام المدخلات.")}</p>
    </section>
    <section className="pg-section" id="packs">
      <h2><CircleDollarSign/>{t("Credit packs","باقات الرصيد")}</h2>
      <p>{t("One-time top-ups · Preview only. Purchases are closed.","شحن لمرة واحدة · للمعاينة فقط. الشراء مغلق.")}</p>
      <div className="pg-packs">{creditPacks.map(pack=><article key={pack.credits}>
        <h3>{t(pack.name[0],`${fmt(pack.credits)} رصيد`)}</h3>
        <strong>{dualPrice(fx,"pack-"+pack.credits,pack.usd,currency,locale).map((label,i)=><bdi key={label}>{i?" · ":""}{label}</bdi>)}</strong>
        <p>{volume(pack.credits)}</p>
      </article>)}</div>
      <p className="pg-note">{basis}<br/><FxNotice fx={fx} locale={locale}/></p>
    </section>
    <section className="pg-section pg-faq">
      <h2>{t("Frequently asked questions","أسئلة شائعة")}</h2>
      {faq.map(([q,a])=><details key={q}><summary>{q}<Plus size={18}/></summary><p>{a}</p></details>)}
      <Link href={href(locale,"terms")}>{t("Terms","الشروط")} ↗</Link> · <Link href={href(locale,"refunds")}>{t("Refund policy","سياسة الاسترداد")} ↗</Link>
    </section>
  </div>;
}
