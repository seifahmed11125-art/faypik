import type { Preview } from "../lib/server/fx";
import { pick, type Locale } from "../lib/routes";

export function dualPrice(fx:Preview,id:string,usd:number,primary:"USD"|"EGP",locale:Locale) {
  const cents=usd===0?0:fx.amounts[id];
  const dollars=usd?"$"+usd:"$0.00";
  const pounds=Number.isSafeInteger(cents)
    ? (cents/100).toLocaleString(locale,{minimumFractionDigits:usd?2:0,maximumFractionDigits:2})+pick(locale," EGP"," ج.م")
    : pick(locale,"EGP unavailable","الجنيه غير متاح");
  return primary==="USD"?[dollars,pounds]:[pounds,dollars];
}

export function FxNotice({fx,locale}:{fx:Preview;locale:Locale}) {
  const date=new Intl.DateTimeFormat(locale,{dateStyle:"medium",timeZone:"UTC"}).format(new Date(fx.day));
  return <>{pick(locale,"USD base · Historical CBE sell rate","الأساس بالدولار · سعر البيع التاريخي للبنك المركزي المصري")}{" "}
    <bdi dir="ltr">1 USD = {fx.rate} EGP</bdi> · {date}.{" "}
    {pick(locale,"Simulation only. Includes an assumed 14% tax and no added fees. Checkout closed.",
      "محاكاة فقط. تشمل ضريبة افتراضية ١٤٪ دون رسوم إضافية. الدفع مغلق.")}</>;
}
