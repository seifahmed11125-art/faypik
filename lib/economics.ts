import { plans, creditPacks, paymentFeeFixedUsd, paymentFeeRate, planningEgpPerUsd, infraPerAccountUsd } from "./pricing";

// Explicit sensitivity assumptions, not tax advice or contracted rates.
export const baseline = { fx:planningEgpPerUsd, fee:paymentFeeRate, fixed:paymentFeeFixedUsd,
  inclusiveTax:0.14, refunds:0.02, infrastructure:infraPerAccountUsd, storage:0.15,
  trialsPerPayer:2, providerFactor:1 };
export const downside = { fx:65, fee:0.05, fixed:0.10, inclusiveTax:0.14, refunds:0.08,
  infrastructure:1, storage:0.5, trialsPerPayer:10, providerFactor:1.3 };
export const trialMaxMicros=100_000;
export const wan480MicrosPerSecond=40_000;
export const targetShare=0.35;
type Product={credits:number;usd:number;egp:number};
type Currency="EGP"|"USD";
export const currencies:Currency[]=["USD","EGP"];
export const products=[...plans.filter(p=>p.credits>0),...creditPacks];

function netSales(item:Product,currency:Currency,s:typeof baseline) {
  const gross=currency==="USD"?item.usd:item.egp/s.fx;
  // Fees on gross, no refund of fees. Tax removed only from retained sales.
  const net=gross*(1-s.refunds)/(1+s.inclusiveTax)-gross*s.fee-s.fixed;
  return {gross,net};
}

// A common credit must cover the lowest net realization, including regional plans and packs.
export function unitBudget(s:typeof baseline) {
  return Math.floor(Math.min(...products.flatMap(p=>currencies.map(c=>
    netSales(p,c,s).net*targetShare*1e6/(p.credits*s.providerFactor)))));
}
export const microsPerCredit=unitBudget(baseline);

export function scenario(item:Product,currency:Currency,s:typeof baseline,unit=microsPerCredit) {
  const {gross,net}=netSales(item,currency,s);
  const inference=item.credits*unit*s.providerFactor/1e6;
  const trials=s.trialsPerPayer*trialMaxMicros/1e6;
  const contribution=net-inference-trials-s.storage-s.infrastructure;
  return {gross,net,inference,share:inference/net,contribution,margin:contribution/net,
    breakEvenTrials:(net-inference-s.storage-s.infrastructure)*1e6/trialMaxMicros};
}
