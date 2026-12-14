"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowDown, Calculator, Layers, ArrowUpRight } from "lucide-react";
import { money, type Offer } from "../lib/commerce";
import { models, type ModelId } from "../lib/generation";
import { plans, creditPacks, modelCredits } from "../lib/pricing";
import { budgetSplit, estimate, modelTrack } from "../lib/selector";
import { href, pick, type Locale } from "../lib/routes";
import "./plan-guide.css";

const presets:Record<ModelId,string> = {
  "flux-schnell":"≤ 1 MP", "flux-edit":"≤ 1 MP", "wan-22":"480p · 81 frames / 16 fps ≈ 5 s",
  birefnet:"1024 × 1024", "aura-sr":"4×",
};
const ids = Object.keys(models) as ModelId[];

export function PriceGuide({locale,offers,environment,loading}:{
  locale:Locale; offers:Offer[]; environment:"test"|"live"|null; loading:boolean;
}) {
  const t=(en:string,ar:string)=>pick(locale,en,ar);
  const fmt=(n:number)=>n.toLocaleString(locale);
  const [currency,setCurrency]=useState<"USD"|"EGP">("USD");
  const [planId,setPlanId]=useState("starter");
  const [model,setModel]=useState<ModelId>("flux-schnell");
  const [custom,setCustom]=useState("100");
  const [outputs,setOutputs]=useState("10");
  const plan=plans.find(p=>p.id===planId);
  const credits=plan ? plan.credits || plan.welcomeCredits : custom==="" ? NaN : Number(custom);
  const cost=estimate(model,credits,Number(outputs));
  const amount=(usd:number,egp:number)=>money((currency==="USD"?usd:egp)*100,currency,locale);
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
    <div className="pg-plans">{plans.map(p=>{
      const offer=offers.find(o=>o.currency===currency && o.kind==="subscription" && o.plan===p.id);
      const n=p.credits || p.welcomeCredits;
      const name=t(...p.name);
      return <article key={p.id} data-plan={p.id}>
        <div className="pg-orbit" aria-hidden="true"><i/><i/><i/></div>
        <h2>{name}</h2>
        <p>{t(...p.audience)}</p>
        <div className="pg-price"><bdi>{amount(p.usd,p.egp)}</bdi> {p.usd>0 && <span>{t("/ mo","شهريًا")}</span>}</div>
        <strong>{fmt(n)} {p.credits?t("credits / month","رصيد شهريًا"):t("welcome credits · paused","رصيد ترحيبي · متوقف")}</strong>
        <p>{volume(n)}</p>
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
    <section id="calculator" className="pg-calc" aria-labelledby="calc-title" tabIndex={-1}>
      <div>
        <h2 id="calc-title"><Calculator size={22}/>{t("Credit calculator","حاسبة الرصيد")}</h2>
        <div className="pg-fields">
          <label>{t("Credit source","مصدر الرصيد")}
            <select value={planId} onChange={e=>setPlanId(e.target.value)}>
              {plans.map(p=><option key={p.id} value={p.id}>{t(...p.name)} · {fmt(p.credits||p.welcomeCredits)}</option>)}
              <option value="custom">{t("Custom balance","رصيد مخصص")}</option>
            </select>
          </label>
          {!plan && <label>{t("Available credits","الرصيد المتاح")}<input type="number" min="0" value={custom} onChange={e=>setCustom(e.target.value)}/></label>}
          <label>{t("Cloud model","النموذج السحابي")}
            <select dir="ltr" value={model} onChange={e=>setModel(e.target.value as ModelId)}>
              {ids.map(id=><option key={id} value={id}>{models[id].label} · {modelCredits[id]}</option>)}
            </select>
          </label>
          <label>{t("Total outputs","عدد النتائج")}<input type="number" min="1" value={outputs} onChange={e=>setOutputs(e.target.value)}/></label>
        </div>
        <p><bdi>{modelTrack[model]} · {model==="wan-22" && locale==="ar"?"480p · 81 إطارًا ≈ 5 ثوانٍ":presets[model]}</bdi> · {models[model].reference?t("1 reference","مرجع واحد"):t("Text only","نص فقط")}</p>
        <p>{t("Illustrative balances only. Welcome grants are paused. One job per output. Sandbox uses separate rates. The server confirms the final cloud quote.","أرصدة توضيحية فقط. المنح متوقفة. طلب لكل نتيجة. للاختبار تسعير مستقل. يؤكد الخادم سعر السحابة النهائي.")}</p>
      </div>
      <div className="pg-total" aria-live="polite">
        {cost ? <>
          <small>{t("Estimated spend","الاستهلاك التقديري")} · <bdi>{fmt(cost.unit)} × {fmt(Number(outputs))}</bdi></small>
          <h3>{fmt(cost.total)} <span>{t("credits","رصيد")}</span></h3>
          <progress value={Math.min(cost.total,credits)} max={credits||1} aria-label={t("Budget used","الرصيد المستخدم")}/>
          <strong className={cost.remaining<0?"pg-gap":""}>{cost.remaining<0?t(`Short by ${fmt(-cost.remaining)} credits`,`ينقصك ${fmt(-cost.remaining)} رصيد`):t(`${fmt(cost.remaining)} credits left`,`المتبقي ${fmt(cost.remaining)} رصيد`)}</strong>
          <p>{t(`Up to ${fmt(cost.capacity)} outputs on this balance`,`حتى ${fmt(cost.capacity)} نتيجة بهذا الرصيد`)}{plan && t(` · ${plan.dailyJobs} jobs/day`,` · ${plan.dailyJobs} طلب يوميًا`)}</p>
        </>:<p role="alert">{t("Use whole numbers. Enter at least one output and zero or more credits.","أدخل أعدادًا صحيحة، نتيجة واحدة على الأقل ورصيدًا لا يقل عن صفر.")}</p>}
        <Link className="pg-link" href={href(locale,"models")}>{t("Smart model selector","اختيار النموذج الذكي")} <ArrowUpRight size={15}/></Link>
      </div>
    </section>
    <div className="pg-local">
      <Layers size={20}/> <strong>FREE · {t("0 credits in your browser","بلا رصيد في متصفحك")}</strong>
      <Link href={href(locale,"canvas")}>{t("Creative Canvas","لوحة التصميم")}</Link>
      <Link href={href(locale,"image-tools")}>{t("Crop, resize & convert","قص وتغيير الحجم والتحويل")}</Link>
    </div>
    <h2>{t("Credit packs","باقات الرصيد")}</h2>
    <div className="pg-packs">{creditPacks.map(pack=><Link key={pack.credits} href={href(locale,"account")}>
      <strong>{t(pack.name[0],pack.name[1])} · <bdi>{amount(pack.usd,pack.egp)}</bdi></strong>
      <p>{volume(pack.credits)}</p>
      {environment?t("Buy credits","اشترِ رصيدًا"):t("Available at launch","متاح عند الإطلاق")} ↗
    </Link>)}</div>
    <p>{t("Unused credits stay in the current balance. There is no automatic expiry or monthly reset today. Paid features require an active plan. Launch terms may change.","يبقى الرصيد غير المستخدم دون انتهاء تلقائي أو تصفير شهري حاليًا. المزايا المدفوعة تتطلب اشتراكًا ساريًا. قد تتغير الشروط عند الإطلاق.")}</p>
  </div>;
}
