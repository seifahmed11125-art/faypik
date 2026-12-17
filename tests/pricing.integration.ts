import assert from "node:assert/strict";
import { baseline, currencies, downside, microsPerCredit, products, scenario, targetShare, unitBudget } from "../lib/economics";
import { fixedRequest, meteredImage, simulate, trialSimulation, validateRevision } from "../lib/server/rate-card";
import { modelCredits, plans } from "../lib/pricing";
import { POST } from "../app/api/estimates/route";

import { money } from "../lib/commerce";
import { historicalPreview, piastres, simulateLock, simulateRenewal, snapshot } from "../lib/server/fx";
assert.deepEqual(plans.map(p=>[p.usd,p.credits]),[[0,0],[9,900],[19,1900],[39,3900],[99,9900]]);
assert.deepEqual(plans.map(p=>[p.dailyJobs,p.parallel]),[[10,1],[15,1],[30,1],[60,2],[120,3]]);
assert.deepEqual(plans[0].capabilities,{access:"restricted",maxImage:"1024",videoAudio:false});
assert.equal(plans[0].welcomeCredits,40);
for(const plan of plans.slice(1)){
  assert.deepEqual(plan.capabilities,{access:"approved",maxImage:"model",videoAudio:"model",duration:"model",quality:"model",rates:"shared"});
  assert.equal(plan.welcomeCredits,0);
}
const start=snapshot.asOf;
const preview=historicalPreview();
assert.deepEqual(Object.values(preview.amounts),[48900,103200,211800,537600,65200,298700,814500]);
assert.equal(piastres(1,500001),5100);
assert.equal(piastres(1,499999),5000);
assert.equal(piastres(0,542996),0);
for (const [id,total] of Object.entries(preview.amounts)) {
  assert.equal(simulateLock(id,start).total,total);
  if (!id.startsWith("pack-")) assert.equal(simulateRenewal(id,start+600001).total,total);
  for (const locale of ["en","ar"])
    assert.equal(money(total,"EGP",locale),new Intl.NumberFormat(locale,{style:"currency",currency:"EGP",minimumFractionDigits:0,maximumFractionDigits:0}).format(total/100));
}
assert.throws(()=>simulateRenewal("pack-1000",start));
assert.throws(()=>simulateRenewal("lite",start+86400000));
assert.equal(money(900,"USD","en"),"$9.00");
assert.equal(piastres(9,600000),54000);
for(const bad of [0,-1,0.1,NaN,Infinity,Number.MAX_SAFE_INTEGER]) assert.throws(()=>piastres(9,bad));
assert.throws(()=>simulateLock("lite",start,null));
assert.throws(()=>simulateLock("lite",start-1));
assert.throws(()=>simulateLock("lite",start+86400000));
assert.throws(()=>simulateLock("free",start));
assert.throws(()=>simulateLock("lite",start,{...snapshot,rateE4:1}));
const lock=simulateLock("lite",start);
assert.equal(lock.expires,start+600000);
assert.equal(lock.total,preview.amounts.lite);
assert.equal(simulateLock("pack-1000",start+86399900).expires,start+86400000);
assert.equal(lock.matchOnce(start,"lite","EGP",lock.total-1),false);
assert.equal(lock.matchOnce(start,"lite","USD",lock.total),false);
assert.equal(lock.matchOnce(start,"starter","EGP",lock.total),false);
assert.equal(simulateLock("lite",start).matchOnce(lock.expires,"lite","EGP",lock.total),false);
assert.equal(lock.matchOnce(start,"lite","EGP",lock.total),true);
assert.equal(lock.matchOnce(start,"lite","EGP",lock.total),false);

const image={id:"flux-schnell",resolution:"1 MP",references:0,quality:"standard",seconds:0,audio:false,count:1};
const clip={...image,id:"wan-22",seconds:2,resolution:"480p"};
const reject=(settings:Record<string,unknown>)=>assert.throws(()=>simulate(settings),{code:"unsupported_configuration"});
for (const item of products) for(const currency of currencies) {
  const s=scenario(item,currency,baseline);
  assert.ok(s.share<=targetShare && s.contribution>0);
}
assert.ok(unitBudget(downside)<microsPerCredit);
assert.ok(scenario(plans[1],"EGP",downside).contribution>0);
assert.equal(simulate({...clip,id:"wan-preset",seconds:5}).each,modelCredits["wan-22"]);
assert.equal(simulate({...image,id:"seedream",resolution:"1K",references:2,count:4}).micros,216000);
assert.equal(simulate({...image,id:"recraft",resolution:"SVG",quality:"Pro"}).micros,300000);
assert.equal(simulate({...clip,id:"wan3",seconds:20,references:1,count:2}).micros,2000000);
assert.equal(simulate({...clip,id:"kling",seconds:5,resolution:"1080p",quality:"HDR",references:1}).micros,1410000);
assert.equal(simulate({...clip,id:"veo-fast",resolution:"720p",seconds:4,audio:true}).micros,600000);
assert.equal(simulate({...clip,id:"seedance",resolution:"720p",seconds:10}).micros,3024000);
assert.equal(simulate({...clip,id:"seedance25",resolution:"720p",seconds:10,references:2}).micros,4622400);
assert.equal(meteredImage("gpt-image-2.6-flare",[100,1000,0,2944]),96900);
assert.equal(meteredImage("nano-banana-3",[1000,0,0,1000]),37058);
assert.throws(()=>meteredImage("h3-image",[1,1,0,200]));
for(const overrides of [{count:0},{count:1.5},{count:5},{count:"1"},{id:"__proto__"},{seconds:2},{credits:1},{audio:true},{references:1},{quality:"ultra"},{id:"nano-banana-3"}])
  reject({...image,...overrides});
for (const seconds of [1,2.5,21]) reject({...clip,id:"wan3",seconds});
reject({...clip,id:"veo",resolution:"720p",seconds:5});
reject({...clip,id:"kling-flash",resolution:"720p",references:1});
reject({...image,id:"seedream",resolution:"1K",references:11});
assert.throws(()=>fixedRequest({modelId:"wan-22",seconds:20}));
assert.throws(()=>validateRevision("wan-22",202500,50));
assert.throws(()=>validateRevision("wan-22",200000,100));
validateRevision("wan-22",202500,87);
assert.throws(()=>validateRevision("aura-sr",2000,30));
const other={...image,id:"klein",resolution:"1K"};
assert.deepEqual(trialSimulation([image,other,image]),{remaining:26,images:3,videos:0,micros:15000});
assert.deepEqual(trialSimulation([clip]),{remaining:5,images:0,videos:1,micros:80000});
for (const trial of [[clip,image],[image,clip],[clip,clip],[image,image,image,image],[{...clip,seconds:3}],[{...other,resolution:"2K"}],[{...image,id:"nano-pro",references:1,resolution:"1K"}]])
  assert.throws(()=>trialSimulation(trial));
async function api(){
  const send=(input:object)=>POST(new Request("http://localhost/api/estimates",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(input)}));
  assert.deepEqual(await (await send({...clip,trial:true})).json(),{credits:35,each:35,simulation:true});
  assert.equal((await send({...clip,trial:true,count:2})).status,400);
  assert.equal((await send({...image,trial:false,credits:1})).status,400);
  console.log("PASS pricing contracts, unsupported settings, trial caps, usage units and full-utilization economics");
}
void api();
