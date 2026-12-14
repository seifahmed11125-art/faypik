import { microsPerCredit, trialMaxMicros, wan480MicrosPerSecond } from "../economics";
import { plan } from "../pricing";
import { Problem } from "./config";
import type { ModelId } from "../generation";

// Reviewed fal snapshots, 2026-12-14. Simulation only. Integer micro-USD per output or second.
// A batch is independent single-output requests with the same settings and inputs.
type Rate = {
  name:string; prices:Record<string,number>; seconds?:number[];
  audio?:number; refs?:[number,number]; perReference?:number;
  quality?:string; minimum?:number; trial?:string;
};
const range=(start:number,end:number)=>Array.from({length:end-start+1},(_,i)=>start+i);
const resolutions={"480p":50_000,"720p":100_000,"1080p":200_000};
const rates:Record<string,Rate>={
  "wan-preset":{name:"Wan 2.2 · 81 frames",prices:{"480p":Math.ceil(81*wan480MicrosPerSecond/16)},seconds:[5]},
  "flux-schnell":{name:"FLUX.1 Schnell",prices:{"1 MP":3000},minimum:5,trial:"1 MP"},
  "flux-edit":{name:"FLUX.1 Dev",prices:{"1 MP":30000},refs:[1,1],minimum:25},
  "flux3":{name:"FLUX 3",prices:{"768":41000,"1K":48000,"1.5K":70000,"2K":100000,"4K":607000}},
  "klein":{name:"FLUX 3 Klein",prices:{"768":8000,"1K":9000,"1.5K":11000,"2K":14000,"4K":36000},trial:"1K"},
  "seedream":{name:"Seedream 5.5 Edit",prices:{"1K":30000,"1.5K":30000,"2K":52500,"4K":118500},refs:[1,10],perReference:12000},
  "seedream-lite":{name:"Seedream 5.0 Lite",prices:{"2K":35000,"3K":35000,"4K":35000}},
  "nano-pro":{name:"Nano Banana Pro Edit",prices:{"1K":150000,"2K":150000,"4K":300000},refs:[1,1]},
  "kling-image":{name:"Kling Image 4.0",prices:{"2K":63000,"4K":94000,"8K":157000}},
  "recraft":{name:"Recraft V4.1 Vector",prices:{SVG:80000},quality:"Pro"},
  "wan-22":{name:"Wan 2.2",prices:{"480p":wan480MicrosPerSecond,"580p":60000,"720p":80000},seconds:range(2,10),trial:"480p"},
  "wan3":{name:"Wan 3.0",prices:resolutions,seconds:range(2,20),audio:0,refs:[0,1]},
  "happy":{name:"Happy Wan",prices:resolutions,seconds:[5,10,12],audio:0},
  "happy-prime":{name:"Happy Wan Prime",prices:{"480p":68000,"720p":140000,"1080p":280000},seconds:[5],audio:0},
  "kling":{name:"Kling 4.0",prices:{"720p":157000,"1080p":235000,"4K":549000},seconds:range(3,20),refs:[1,1],quality:"HDR"},
  "kling-flash":{name:"Kling 4.0 Flash",prices:{"720p":94000},seconds:range(3,20),refs:[1,1]},
  "veo":{name:"Veo 3.1",prices:{"720p":200000,"1080p":200000},seconds:[4,6,8],audio:200000},
  "veo-fast":{name:"Veo 3.1 Fast",prices:{"720p":100000,"1080p":100000},seconds:[4,6,8],audio:50000},
  "seedance25":{name:"Seedance 2.5 · 16:9",prices:{"720p":214},seconds:range(4,20),refs:[1,30],audio:0},
  "seedance-flash":{name:"Seedance 2.5 Flash · 16:9",prices:{"720p":140},seconds:range(4,20),refs:[1,10],audio:0},
  "seedance":{name:"Seedance 2.0 · 16:9",prices:{"720p":140,"1080p":140},seconds:range(4,15),audio:0},
};

export const choices=Object.entries(rates).map(([id,r])=>({
  id,trial:r.trial??null,name:r.name,resolutions:Object.keys(r.prices),seconds:r.seconds??[0],audio:r.audio!==undefined,
  quality:r.quality??null,refs:r.refs??[0,0],
}));
function invalid():never { throw new Problem(400,"unsupported_configuration"); }
export function simulate(input:Record<string,unknown>) {
  const {id,resolution,quality,seconds,audio,references,count}=input;
  if (Object.keys(input).length!==7 || typeof id!=="string" || !Object.hasOwn(rates,id)) invalid();
  const r=rates[id];
  const [min,max]=r.refs??[0,0];
  if (typeof resolution!=="string" || !Object.hasOwn(r.prices,resolution) ||
      typeof count!=="number" || !Number.isInteger(count) || count<1 || count>4 ||
      typeof references!=="number" || !Number.isInteger(references) || references<min || references>max ||
      typeof seconds!=="number" || !(r.seconds??[0]).includes(seconds) ||
      typeof audio!=="boolean" || (audio && r.audio===undefined) ||
      typeof quality!=="string" || (quality!=="standard" && quality!==r.quality)) invalid();

  let rate=r.prices[resolution];
  if (quality==="Pro") rate=300000;
  if (quality==="HDR") {
    if (resolution==="720p") invalid();
    rate+=resolution==="1080p"?47000:78000;
  }
  let unit=id==="wan-preset"?rate:(rate+(audio?r.audio??0:0))*(seconds||1)+references*(r.perReference??0);
  if (id.startsWith("seedance")) {
    const pixels=resolution==="720p"?1280*720:1920*1080;
    unit=Math.ceil(pixels*seconds*24*rate/10240); // rate in tenths of a micro-dollar per token
  }
  const each=Math.max(r.minimum??1,Math.ceil(unit/microsPerCredit));
  if (!Number.isSafeInteger(each) || each<=0) invalid();
  return {each,credits:each*count,micros:unit*count};
}

// Keep dynamic planning inputs out of existing fixed-preset adapter requests.
export function fixedRequest(body:Record<string,unknown>) {
  const fields=["action","modelId","projectId","ratio","prompt","referenceId","referenceConsent","seed","negativePrompt"];
  if (Object.keys(body).some(key=>!fields.includes(key))) invalid();
}

export function validateRevision(id:ModelId,maximum:number,credits:number) {
  // One rounded MP for supported FLUX sizes. Actual legacy Wan adapter sends 81 frames at 16 fps.
  const minimum=id==="wan-22"?rates["wan-preset"].prices["480p"]
    : id==="flux-schnell" || id==="flux-edit"?rates[id].prices["1 MP"]:null;
  if (!minimum || !Number.isSafeInteger(maximum) || maximum<minimum || !Number.isSafeInteger(credits)
    || credits*microsPerCredit<maximum) throw new Problem(503,"pricing_unavailable");
}

// Replay a simulated ordered history. Never consume this from the browser as proof of eligibility.
export function trialSimulation(history:Record<string,unknown>[]) {
  let remaining=plan("free").welcomeCredits,images=0,videos=0,micros=0;
  for(const item of history) {
    const q=simulate(item);
    const r=rates[String(item.id)];
    if (!r.trial || item.count!==1 || item.quality!=="standard" || item.audio || item.references!==0 ||
      item.resolution!==r.trial ||
      (r.seconds && (item.seconds!==2 || item.resolution!=="480p"))) invalid();
    if (r.seconds) videos++; else images++;
    remaining-=q.credits;
    micros+=q.micros;
    if (remaining<0 || images>3 || videos>1 || (images && videos) || micros>trialMaxMicros) invalid();
  }
  return {remaining,images,videos,micros};
}

// Reconcile trusted usage fixtures only. Never turn unknown token usage into an executable quote.
// Rates in thousandths of a dollar per million tokens, rounding the invoice upward.
const tokenRates={
  "nano-banana-3":[1764,1764,8823,35294],
  "nano-banana-2.1":[1764,1764,8823,35294],
  "gpt-image-2.6-sunburst":[5000,8000,10000,30000],
  "gpt-image-2.6-flare":[5000,8000,10000,30000],
  "h3-image":[2300,0,0,3800],
} as const;
export function meteredImage(id:keyof typeof tokenRates,tokens:[number,number,number,number]) {
  if (!Object.hasOwn(tokenRates,id) || tokens.length!==4 || tokens[3]===0) invalid();
  const subtotal=tokens.reduce((sum,n,i)=>{
    const rate=tokenRates[id][i];
    if (!Number.isSafeInteger(n)||n<0||n>1e8||(!rate && n)) invalid();
    return sum+n*rate;
  },0);
  const step=id.startsWith("gpt-")?100:1;
  return Math.ceil(subtotal/(1000*step))*step;
}
