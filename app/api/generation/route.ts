import { accountReady, workspace } from "../../../lib/server/auth";
import { commercialGeneration, mode, Problem } from "../../../lib/server/config";
import { operationalAlert } from "../../../lib/server/monitoring";
import { json, problem, readObject, uuid } from "../../../lib/server/http";
import { availableModels } from "../../../lib/server/prices";
import { freeCredits } from "../../../lib/server/entitlements";
import { balance, createProject, finish, jobList, projectList, quote, retryQuote, submit } from "../../../lib/server/jobs";

function currentMode() {
  const current = mode();
  if (!current) throw new Problem(503, "generation_disabled");
  return current;
}

export async function GET() {
  try {
    if (!accountReady()) throw new Problem(503, "generation_disabled");
    const active = mode();
    const historyMode = active ?? "live";
    const scope = await workspace();
    if (active === "live" && commercialGeneration()) await freeCredits(scope.workspaceId);
    const canGenerate = active === "sandbox" || (active === "live" && (commercialGeneration()
      || process.env.FAYPIK_LIVE_USER_IDS?.split(",").map((id) => id.trim()).includes(scope.userId)));
    const [credits, projects, jobs, eligible] = await Promise.all([
      balance(scope, historyMode), projectList(scope), jobList(scope, historyMode),
      canGenerate && active ? availableModels(active) : [],
    ]);
    return json({ mode: historyMode, credits, projects, jobs, availableModels: eligible });
  } catch (error) { return problem(error); }
}

export async function POST(request: Request) {
  try {
    const body = await readObject(request);
    if (body.action === "cancel") {
      const scope = await workspace();
      const canceled = await finish(uuid(body.jobId), "canceled", { scope, mode: mode() ?? "live" });
      if (!canceled) throw new Problem(409, "cancel_unavailable");
      return json({ canceled });
    }
    const current = currentMode();
    const scope = await workspace(true);
    switch (body.action) {
      case "project": return json(await createProject(scope, body.name), 201);
      case "quote": return json(await quote(scope, current, body), 201);
      case "retry": return json(await retryQuote(scope, current, uuid(body.jobId)), 201);
      case "submit": return json(await submit(scope, current, body), 202);
      default: throw new Problem(400, "invalid_request");
    }
  } catch (error) {
    if (error instanceof Problem && (error.code === "provider_budget_reached" || error.code === "pricing_unavailable")) {
      await operationalAlert(error.code);
    }
    return problem(error);
  }
}
