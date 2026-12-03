import { workspace } from "../../../lib/server/auth";
import { commercialGeneration, mode, Problem } from "../../../lib/server/config";
import { json, problem, readObject, uuid } from "../../../lib/server/http";
import { freeCredits } from "../../../lib/server/entitlements";
import { balance, createProject, finish, jobList, projectList, quote, submit } from "../../../lib/server/jobs";

function currentMode() {
  const current = mode();
  if (!current) throw new Problem(503, "generation_disabled");
  return current;
}

export async function GET() {
  try {
    const mode = currentMode();
    const scope = await workspace(true);
    if (mode === "live" && commercialGeneration()) await freeCredits(scope.workspaceId);
    const [credits, projects, jobs] = await Promise.all([balance(scope, mode), projectList(scope), jobList(scope, mode)]);
    return json({ mode, credits, projects, jobs });
  } catch (error) { return problem(error); }
}

export async function POST(request: Request) {
  try {
    const mode = currentMode();
    const body = await readObject(request);
    const scope = await workspace(true);
    switch (body.action) {
      case "project": return json(await createProject(scope, body.name), 201);
      case "quote": return json(await quote(scope, mode, body), 201);
      case "submit": return json(await submit(scope, mode, body), 202);
      case "cancel": {
        const canceled = await finish(uuid(body.jobId), "canceled", { scope, mode });
        if (!canceled) throw new Problem(409, "cancel_unavailable");
        return json({ canceled });
      }
      default: throw new Problem(400, "invalid_request");
    }
  } catch (error) { return problem(error); }
}
