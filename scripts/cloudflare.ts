import { readFile } from "node:fs/promises";
import { parseEnv } from "node:util";
import { runOnce, verifyCloudflare, WorkersError } from "../lib/server/cloudflare";

async function main() {
  const env=parseEnv(await readFile(".env.local","utf8"));
  const auth={account:env.CLOUDFLARE_ACCOUNT_ID??"",token:env.CLOUDFLARE_API_TOKEN??""};
  const [action,plan,remaining,observed,...rest]=process.argv.slice(2);
  if (action==="verify") {
    await verifyCloudflare(auth);
    console.log("Authenticated. Model listed. Billing plan and quota require dashboard review.");
    return;
  }
  if (action!=="one-image" || rest.length || !/^\d{1,5}$/.test(remaining??"") || !observed?.endsWith("Z"))
    throw new WorkersError("usage");
  const result=await runOnce(auth,{plan,remaining:Number(remaining),observedAt:Date.parse(observed)},
    ".credentials/workers-ai");
  console.log("One FLUX JPEG saved locally.",result.bytes,"bytes in",result.elapsedMs,"ms. Reported neurons:",result.neurons??"unknown");
}
main().catch(error=>{
  console.error("Workers AI stopped:",error instanceof WorkersError?error.reason:"local setup or storage");
  process.exitCode=1;
});
