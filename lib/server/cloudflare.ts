import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

import sharp from "sharp";
import { imageMime } from "./files";
import { KLEIN, SCHNELL } from "../workers-presets";

const routes=Object.freeze({
  [SCHNELL]:"@cf/black-forest-labs/flux-1-schnell",
  [KLEIN]:"@cf/black-forest-labs/flux-2-klein-4b",
});
const model=routes[SCHNELL];
const steps = 4;
const prompt = "Minimal studio photograph of a small violet ceramic vase on pale stone, cyan rim light, soft shadow, no text";
type Secrets = { account: string; token: string };
type Observation = { plan:string; remaining:number; observedAt:number };
type Failure = "credentials"|"authentication"|"quota"|"rate_limit"|"unavailable"|"response"|"plan"|"usage"|"locked";
export class WorkersError extends Error {
  constructor(public readonly reason:Failure) { super(reason); }
}

export function checkUsage(observation:Observation, now:number) {
  if (observation.plan!=="Workers Free") throw new WorkersError("plan");
  const {observedAt,remaining}=observation;
  if (!Number.isSafeInteger(observedAt) || !Number.isSafeInteger(now) || observedAt>now ||
      now-observedAt>=600000 || Math.floor(now/86400000)!==Math.floor(observedAt/86400000) ||
      !Number.isSafeInteger(remaining) || remaining>10000 || remaining<500)
    throw new WorkersError("usage");
}

function origin(auth:Secrets) {
  if (!/^[a-f0-9]{32}$/i.test(auth.account) || !/^[A-Za-z0-9_-]{32,256}$/.test(auth.token))
    throw new WorkersError("credentials");
  return "https://api.cloudflare.com/client/v4/accounts/"+auth.account+"/ai/";
}

async function boundedJson(response:Response,max:number) {
  if (!response.body || Number(response.headers.get("content-length"))>max) throw new WorkersError("response");
  const reader=response.body.getReader();
  const parts:Buffer[]=[];
  let size=0;
  try {
    for (;;) {
      const part=await reader.read();
      if(part.done) break;
      size+=part.value.byteLength;
      if(size>max) {
        void reader.cancel().catch(()=>{});
        throw new WorkersError("response");
      }
      parts.push(Buffer.from(part.value.buffer,part.value.byteOffset,part.value.byteLength));
    }
    return JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(Buffer.concat(parts,size)));
  } catch { throw new WorkersError("response"); }
  finally { reader.releaseLock(); }
}

async function request(auth:Secrets,input?:string) {
  const route=input?"run/"+model:"models/search?search=flux-1-schnell";
  try {
    const response=await fetch(origin(auth)+route,{
      method:input?"POST":"GET",redirect:"error",cache:"no-store",
      headers:{Authorization:"Bearer "+auth.token,"Content-Type":"application/json"},
      body:input?JSON.stringify({prompt:input,steps}):undefined,
      signal:AbortSignal.timeout(input?90000:15000)
    });
    if (response.status===401 || response.status===403) throw new WorkersError("authentication");
    const data=await boundedJson(response,16_065_536).catch(()=>null);
    if (Array.isArray(data?.errors) && data.errors.some((e:{code:number})=>Number(e?.code)===3036))
      throw new WorkersError("quota");
    if (response.status===429) throw new WorkersError("rate_limit");
    if (!response.ok || data?.success!==true || !data.result) throw new WorkersError("unavailable");
    return data.result;
  } catch(error) {
    // Never surface URLs, provider payloads or raw network exceptions.
    if (error instanceof WorkersError) throw error;
    throw new WorkersError("unavailable");
  }
}

export async function verifyCloudflare(auth:Secrets) {
  const models=await request(auth);
  if (!Array.isArray(models) || !models.some(m=>m?.name===model)) throw new WorkersError("response");
}

// The provider is authoritative for the shared quota. This is a dashboard snapshot,
// never a derived assertion of plan status or a replacement for provider enforcement.
export async function runOnce(auth:Secrets,observation:Observation,folder:string) {
  checkUsage(observation,Date.now());
  await verifyCloudflare(auth);
  await mkdir(folder,{recursive:true,mode:0o700});
  try {
    // A single attempt per checkout, even across concurrent calls, timeouts and UTC resets.
    await writeFile(join(folder,"attempt.json"),JSON.stringify({model,steps,...observation,at:Date.now()}),
      {flag:"wx",mode:0o600});
  } catch { throw new WorkersError("locked"); }
  checkUsage(observation,Date.now());
  const {bytes,neurons,elapsedMs}=await generateFlux(auth,prompt);
  await writeFile(join(folder,"flux-schnell.jpg"),bytes,{flag:"wx",mode:0o600});
  const result={model,steps,elapsedMs,bytes:bytes.length,neurons};
  await writeFile(join(folder,"result.json"),JSON.stringify(result),{flag:"wx",mode:0o600});
  return result;
}

// Only called after a committed reservation or the private CLI's exclusive lock.
export async function generateFlux(auth:Secrets,input:string) {
  if (!input.trim() || input.length>1800) throw new WorkersError("response");
  const started=performance.now();
  const {image,usage}=await request(auth,input);
  const elapsedMs=Math.round(performance.now()-started);
  if (typeof image!=="string" || image.length>16_000_000 || !/^[A-Za-z0-9+/]+={0,2}$/.test(image))
    throw new WorkersError("response");
  const bytes=Buffer.from(image,"base64");
  if (bytes.length<128 || bytes.readUInt16BE(0)!==0xffd8 || bytes.readUInt16BE(bytes.length-2)!==0xffd9)
    throw new WorkersError("response");
  const neurons=Number.isFinite(usage?.neurons) && usage.neurons>0 ? usage.neurons : null;
  return {bytes,neurons,elapsedMs};
}

// Offline contract only. No Klein network sender until independent authorization.
export function kleinRequest(auth:Secrets,input:string) {
  if(typeof input!=="string" || !input.trim() || input.length>1800 || input.includes("\0"))
    throw new WorkersError("response");
  const form=new FormData();
  form.set("prompt",input.trim());
  form.set("width","1024");
  form.set("height","1024");
  // Request supplies the matching multipart boundary. Do not specify Content-Type.
  return new Request(origin(auth)+"run/"+routes[KLEIN],{
    method:"POST",body:form,headers:{Authorization:"Bearer "+auth.token},
    redirect:"error",cache:"no-store",signal:AbortSignal.timeout(90000),
  });
}

const outputLimit=8*1024*1024;
const encodedLimit=4*Math.ceil(outputLimit/3);
export async function readKlein(response:Response) {
  if(response.status===401 || response.status===403) throw new WorkersError("authentication");
  const limited=response.status===429;
  if(response.headers.get("content-type")?.split(";")[0].trim().toLowerCase()!=="application/json")
    throw new WorkersError(limited?"rate_limit":"response");
  const data=await boundedJson(response,response.ok?encodedLimit+65536:65536);
  if(Array.isArray(data?.errors) && data.errors.some((e:{code?:number})=>e?.code===3036))
    throw new WorkersError("quota");
  if(limited) throw new WorkersError("rate_limit");
  if(response.status!==200 || data?.success!==true || !Array.isArray(data.errors) || data.errors.length ||
    !Array.isArray(data.messages) || !data.result || Array.isArray(data.result) ||
    Object.keys(data).some(k=>!["success","errors","messages","result"].includes(k)) ||
    Object.keys(data.result).some(k=>k!=="image" && k!=="usage"))
    throw new WorkersError("response");
  const {image,usage}=data.result;
  if(typeof image!=="string" || !image.length || image.length>encodedLimit || image.length%4 ||
     !/^[A-Za-z0-9+/]+={0,2}$/.test(image)) throw new WorkersError("response");
  const bytes=Buffer.from(image,"base64");
  if(bytes.length>outputLimit || bytes.toString("base64")!==image) throw new WorkersError("response");
  const mime=imageMime(bytes);
  if(!mime || (mime==="image/jpeg" && bytes.readUInt16BE(bytes.length-2)!==0xffd9) ||
     (mime==="image/png" && bytes.subarray(-12).toString("hex")!=="0000000049454e44ae426082") ||
     (mime==="image/webp" && bytes.readUInt32LE(4)+8!==bytes.length)) throw new WorkersError("response");
  try {
    const decoder=sharp(bytes,{limitInputPixels:1024*1024,failOn:"warning"});
    const info=await decoder.metadata();
    if("image/"+info.format!==mime || info.width!==1024 || info.height!==1024 || (info.pages??1)!==1)
      throw new WorkersError("response");
    await decoder.raw().toBuffer(); // Decode the entire raster, not just the header.
  } catch { throw new WorkersError("response"); }
  const neurons=Number.isFinite(usage?.neurons) && usage.neurons>0 ? usage.neurons as number : null;
  return {bytes,mime,neurons};
}
