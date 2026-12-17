// Private owner CLI only. No Studio activation or production database access.
import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { parseEnv } from "node:util";
import { checkUsage, kleinRequest, readKlein, WorkersError } from "../lib/server/cloudflare";
import { lockAttempt } from "./klein-benchmark";

const reserved=500, cap=8000;
const id="klein-4b-1024-v1";
const confirmation="--owner-workers-free-no-payment-zero-used-exclusive-no-open-holds";
type Evidence={observedAt:number;confirmation:string;used:number};
function verify({observedAt,confirmation:owner,used}:Evidence) {
  const now=Date.now();
  if(owner!==confirmation || used!==0 || now-observedAt>=300000 ||
     now%86400000>=86400000-120000 || used+reserved>cap) throw Error("blocked");
  checkUsage({observedAt,plan:"Workers Free",remaining:10000-used},now);
}

const exclusive={flag:"wx",mode:0o600};
export async function attempt(folder:string,evidence:Evidence,auth:{account:string;token:string},
  prompt:string,send:(request:Request)=>Promise<Response>) {
  verify(evidence);
  const request=kleinRequest(auth,prompt);
  const {observedAt,used}=evidence;
  // One exclusive owner window, no other account consumers. Withhold all
  // other internal capacity. The receipt is never released, even on crash.
  await lockAttempt(folder,[id,auth.account,observedAt].join(":"),{
    reserved,observedAt,used,withheld:cap-used-reserved,
  });
  verify(evidence);
  const start=performance.now();
  const elapsed=()=>Math.round(performance.now()-start);
  let result;
  try {
    const {bytes,mime,neurons}=await readKlein(await send(request));
    const latencyMs=elapsed();
    const filename=id+"."+mime.split("/")[1];
    await writeFile(join(folder,filename),bytes,exclusive);
    result={state:neurons===null || neurons>reserved?"review":"validated",
      filename,latencyMs,neurons,width:1024,height:1024,mime,bytes:bytes.length};
  } catch(error) {
    result={state:"review",latencyMs:elapsed(),reason:error instanceof WorkersError?error.reason:"uncertain"};
  }
  await writeFile(join(folder,id+"-outcome.json"),JSON.stringify(result)+"\n",exclusive);
  return result;
}

async function main() {
  const [, ,flag,time,...extra]=process.argv;
  if(extra.length || !time?.endsWith("Z")) throw Error();
  const evidence={confirmation:flag,observedAt:Date.parse(time),used:0};
  verify(evidence);
  const prompt=(await readFile("FILUMA_SMART_PROMPT_BENCHMARK.md","utf8"))
    .split(/\r?\n/).find(line=>line.startsWith("> فيلا"))?.slice(2).trim();
  if(!prompt || createHash("sha256").update(prompt).digest("hex")!==
    "af45f31bcecbc48627b57859284c40fd678596c6cc259bd20bb96d937df6fbdc") throw Error();
  const env=parseEnv(await readFile(".env.local","utf8"));
  const auth={account:env.CLOUDFLARE_ACCOUNT_ID,token:env.CLOUDFLARE_API_TOKEN};
  if(!auth.account || !auth.token) throw Error();
  const result=await attempt(join(homedir(),".filuma","benchmarks"),evidence,auth,prompt,
    request=>fetch(request));
  console.log(JSON.stringify(result));
  if(result.state==="review") process.exitCode=2;
}
if(process.argv[1] && resolve(process.argv[1])===resolve("scripts/klein-once.ts"))
  main().catch(()=>{console.error("Stopped. Inspect receipt before any further action.");process.exitCode=1;});
