import { accountReady, workspace } from "../../../lib/server/auth";
import { liveEligibility } from "../../../lib/server/financial-guard";
import { database } from "../../../lib/server/db";
import { mode, Problem } from "../../../lib/server/config";
import { operationalAlert } from "../../../lib/server/monitoring";
import { json, problem, readObject, uuid } from "../../../lib/server/http";
import { availableModels } from "../../../lib/server/prices";
import { pendingVariations, prepareVariations } from "../../../lib/server/variations";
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
    let canGenerate = active === "sandbox";
    if (active === "live") {
      try {
        await liveEligibility(database(),scope);
        canGenerate=true;
      } catch (error) {
        if (!(error instanceof Problem)) throw error;
      }
    }
    const [credits, projects, jobs, eligible, batches] = await Promise.all([
      balance(scope, historyMode), projectList(scope), jobList(scope, historyMode),
      canGenerate && active ? availableModels(active) : [],
      canGenerate ? pendingVariations(scope,historyMode) : [],
    ]);
    return json({ mode: historyMode, credits, projects, jobs, availableModels: eligible, batches });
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
      case "retry": return json(await retryQuote(scope, current, uuid(body.jobId), body.referenceConsent === true), 201);
      case "variations": return json(await prepareVariations(scope, current, uuid(body.batchId), body.referenceConsent === true));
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
