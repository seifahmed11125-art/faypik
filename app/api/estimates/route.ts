import { Problem } from "../../../lib/server/config";
import { json, problem, readObject } from "../../../lib/server/http";
import { choices, simulate, trialSimulation } from "../../../lib/server/rate-card";

// Public arithmetic only. No account, ledger, provider, signed quote or payment path.
export function GET() { return json(choices); }
export async function POST(request:Request) {
  try {
    const {trial,...input}=await readObject(request);
    if (typeof trial!=="boolean") throw new Problem(400,"unsupported_configuration");
    const {credits,each}=simulate(input);
    if (trial) trialSimulation(Array.from({length:Number(input.count)},()=>({...input,count:1})));
    return json({credits,each,simulation:true});
  } catch(error) { return problem(error); }
}
