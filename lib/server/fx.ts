import { plans, creditPacks } from "../pricing";

// Historical CBE average market USD sell, 10 Dec 2026. The source publishes a date,
// so midnight Cairo is a conservative validity boundary, not an observed tick time.
export const snapshot = Object.freeze({
  day:"2026-12-10", asOf:Date.parse("2026-12-10T00:00:00+02:00"), rateE4:542996
});
export const catalogue = [
  ...plans.filter(p=>p.usd>0),
  ...creditPacks.map(p=>({...p,id:"pack-"+p.credits})),
];

// Whole USD prices × ten-thousandths of EGP, ceil once to whole EGP, then encode in piastres.
export function piastres(usd:number,rateE4:number) {
  if (![usd,rateE4,usd*rateE4].every(Number.isSafeInteger) || usd<0 || rateE4<=0)
    throw new Error("invalid_conversion");
  return Math.ceil(usd*rateE4/10_000)*100;
}

export function historicalPreview() {
  return {day:snapshot.day,rate:snapshot.rateE4/10000,
    amounts:Object.fromEntries(catalogue.map(p=>[p.id,piastres(p.usd,snapshot.rateE4)])) as Record<string,number>};
}
export type Preview = ReturnType<typeof historicalPreview>;

// Offline replay only. No HTTP entry point or authority to create an order.
// Product id is the only shopper input. Clock and source belong to the simulator.
export function simulateLock(id:string,now:number,source:{day:string;asOf:number;rateE4:number}|null=snapshot) {
  const item=catalogue.find(p=>p.id===id);
  const cutoff=snapshot.asOf+86400000;
  if (!item || source!==snapshot || !Number.isSafeInteger(now) || now<snapshot.asOf || now>=cutoff)
    throw new Error("quote_unavailable");
  const total=piastres(item.usd,source.rateE4);
  const expires=Math.min(now+600000,cutoff);
  let used=false;
  return Object.freeze({id,usd:item.usd,total,expires,currency:"EGP",customerFee:0,
    includedTax:Math.round(total*14/114),
    // Simulate matching an already authenticated event. Never grants benefits.
    matchOnce(at:number,product:string,currency:string,amount:number) {
      if (used || !Number.isSafeInteger(at) || at<now || at>=expires || product!==id ||
          currency!=="EGP" || amount!==total) return false;
      used=true;
      return true;
    }
  });
}

// Each manual renewal needs its own fresh quote and consent, never a rounded prior total.
export function simulateRenewal(id:string,now:number,source:Parameters<typeof simulateLock>[2]=snapshot) {
  if (!plans.some(p=>p.id===id && p.usd>0)) throw new Error("quote_unavailable");
  return simulateLock(id,now,source);
}
