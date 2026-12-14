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
export async function GET() {
  try {
    if (!operatorEnabled() || !accountReady()) return json({operator:false});
    const scope=await operator();
    try { return json({operator:true,quote:await operatorQuote(scope)}); }
    catch(error) {
      if (error instanceof Problem) return json({operator:true,error:error.code});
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
