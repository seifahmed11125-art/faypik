import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

// Private operator test only. No user prompts, generation queue, credit ledger or fallback.
const model = "@cf/black-forest-labs/flux-1-schnell";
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

async function request(auth:Secrets,generate:boolean) {
  if (!/^[a-f0-9]{32}$/i.test(auth.account) || !/^[A-Za-z0-9_-]{32,256}$/.test(auth.token))
    throw new WorkersError("credentials");
  const route=generate?"run/"+model:"models/search?search=flux-1-schnell";
  try {
    const response=await fetch("https://api.cloudflare.com/client/v4/accounts/"+auth.account+"/ai/"+route,{
      method:generate?"POST":"GET",redirect:"error",cache:"no-store",
      headers:{Authorization:"Bearer "+auth.token,"Content-Type":"application/json"},
      body:generate?JSON.stringify({prompt,steps}):undefined,
      signal:AbortSignal.timeout(generate?90000:15000)
    });
    if (response.status===401 || response.status===403) throw new WorkersError("authentication");
    const data=await response.json().catch(()=>null);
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
  const models=await request(auth,false);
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
  const started=performance.now();
  const {image,usage}=await request(auth,true);
  const elapsedMs=Math.round(performance.now()-started);
  if (typeof image!=="string" || image.length>16_000_000 || !/^[A-Za-z0-9+/]+={0,2}$/.test(image))
    throw new WorkersError("response");
  const bytes=Buffer.from(image,"base64");
  if (bytes.length<128 || bytes.readUInt16BE(0)!==0xffd8 || bytes.readUInt16BE(bytes.length-2)!==0xffd9)
    throw new WorkersError("response");
  await writeFile(join(folder,"flux-schnell.jpg"),bytes,{flag:"wx",mode:0o600});
  // Only record numeric per-call evidence. Missing telemetry is not a zero balance.
  const neurons=Number.isFinite(usage?.neurons) && usage.neurons>=0 ? usage.neurons : null;
  const result={model,steps,elapsedMs,bytes:bytes.length,neurons};
  await writeFile(join(folder,"result.json"),JSON.stringify(result),{flag:"wx",mode:0o600});
  return result;
}
