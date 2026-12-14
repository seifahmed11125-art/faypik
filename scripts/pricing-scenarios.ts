import { baseline, currencies, downside, microsPerCredit, products, scenario, unitBudget } from "../lib/economics";
import { simulate } from "../lib/server/rate-card";

for (const [name,assumptions] of Object.entries({baseline,downside})) {
  console.log(name,"target micro-USD per credit",unitBudget(assumptions),"held at",microsPerCredit);
  console.log("plan / currency / net USD / inference USD / share % / contribution USD / contribution % / break-even trials");
  for (const p of products) for (const currency of currencies) {
    const r=scenario(p,currency,assumptions);
    console.log(p.name[0],currency,...[r.net,r.inference,r.share*100,r.contribution,r.margin*100,r.breakEvenTrials].map(v=>v.toFixed(2)));
  }
}
console.log("model / unit micro-USD / credits");
for (const [id,resolution,seconds,references] of [
  ["flux-schnell","1 MP",0,0],["klein","1K",0,0],["seedream","1K",0,1],
  ["nano-pro","1K",0,1],["wan-preset","480p",5,0],["wan3","720p",5,0],
  ["kling","1080p",5,1],["veo","720p",4,0],
] as const) {
  const q=simulate({id,resolution,seconds,references,audio:false,count:1,quality:"standard"});
  console.log(id,q.micros,q.credits);
}
