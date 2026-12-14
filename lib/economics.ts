import { piastres, snapshot } from "./server/fx";
import { plans, creditPacks, paymentFeeFixedUsd, paymentFeeRate, infraPerAccountUsd } from "./pricing";

// Explicit sensitivity assumptions, not tax advice or contracted rates.
export const baseline = { rateE4:Number(snapshot.rateE4), settlement:snapshot.rateE4/10000, fixedEgp:3, fee:paymentFeeRate, fixed:paymentFeeFixedUsd,
  inclusiveTax:0.14, refunds:0.02, infrastructure:infraPerAccountUsd, storage:0.15,
  trialsPerPayer:2, providerFactor:1 };
export const downside = { rateE4:600000, settlement:65, fixedEgp:6, fee:0.05, fixed:0.10, inclusiveTax:0.14, refunds:0.08,
  infrastructure:1, storage:0.5, trialsPerPayer:10, providerFactor:1.3 };
export const trialMaxMicros=100_000;
export const wan480MicrosPerSecond=40_000;
export const targetShare=0.35;
type Product={credits:number;usd:number};
type Currency="EGP"|"USD";
export const currencies:Currency[]=["USD","EGP"];
export const products=[...plans.filter(p=>p.credits>0),...creditPacks];

function netSales(item:Product,currency:Currency,s:typeof baseline) {
  const gross=currency==="USD"?item.usd:piastres(item.usd,s.rateE4)/100/s.settlement;
  // Fees on gross, no refund of fees. Tax removed only from retained sales.
  const net=gross*(1-s.refunds)/(1+s.inclusiveTax)-gross*s.fee-(currency==="USD"?s.fixed:s.fixedEgp/s.settlement);
  return {gross,net};
}

// A common credit must cover the lowest net realization, including converted plans and packs.
export function unitBudget(s:typeof baseline) {
  return Math.floor(Math.min(...products.flatMap(p=>currencies.map(c=>
    netSales(p,c,s).net*targetShare*1e6/(p.credits*s.providerFactor)))));
}
// Keep reviewed model prices unchanged even if the new base allows more spend.
export const microsPerCredit=Math.min(2328,unitBudget(baseline));

export function scenario(item:Product,currency:Currency,s:typeof baseline,unit=microsPerCredit) {
  const {gross,net}=netSales(item,currency,s);
  const inference=item.credits*unit*s.providerFactor/1e6;
  const trials=s.trialsPerPayer*trialMaxMicros/1e6;
  const contribution=net-inference-trials-s.storage-s.infrastructure;
  return {gross,net,inference,share:inference/net,contribution,margin:contribution/net,
    breakEvenTrials:(net-inference-s.storage-s.infrastructure)*1e6/trialMaxMicros};
}
