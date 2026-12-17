import { isWorkersPreset, SCHNELL } from "../../../../lib/workers-presets";
import { admin } from "../../../../lib/server/admin";
import { accountReady, workspace } from "../../../../lib/server/auth";
import { Problem } from "../../../../lib/server/config";
import { json, problem, readObject } from "../../../../lib/server/http";
import { operatorEnabled, operatorGenerate, operatorQuote } from "../../../../lib/server/workers-studio";

async function operator() {
  if (!operatorEnabled() || !accountReady()) throw new Problem(404,"generation_disabled");
  const id=await admin();
  const scope=await workspace(true);
  if (scope.userId!==id) throw new Problem(403,"generation_disabled");
  return scope;
}
export async function GET(request:Request) {
  try {
    if (!operatorEnabled() || !accountReady()) return json({operator:false});
    const scope=await operator();
    const params=new URL(request.url).searchParams;
    const preset=params.get("preset")??SCHNELL;
    if(!isWorkersPreset(preset) || params.size>1 || (params.size && !params.has("preset")))
      throw new Problem(400,"invalid_request");
    try {
      const quote=await operatorQuote(scope,undefined,preset);
      // A matching ledger entry is not contract approval or a verified Klein ceiling.
      return json(preset===SCHNELL?{operator:true,preset,quote}:{operator:true,preset,error:"klein_disabled"});
    } catch(error) {
      if(error instanceof Problem && ["quota_unverified","storage_limit","job_limit"].includes(error.code))
        return json({operator:true,preset,error:error.code});
      throw error;
    }
  } catch(error) { return problem(error); }
}
export async function POST(request:Request) {
  try {
    const body=await readObject(request);
    return json(await operatorGenerate(await operator(),body),201);
  } catch(error) { return problem(error); }
}
