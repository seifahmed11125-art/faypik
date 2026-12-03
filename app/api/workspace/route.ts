import { accountReady, workspace } from "../../../lib/server/auth";
import { creativeWorkspace, updateCreativeWorkspace } from "../../../lib/server/creative";
import { Problem } from "../../../lib/server/config";
import { json, problem, readObject } from "../../../lib/server/http";
import { limit } from "../../../lib/server/limits";

export async function GET() {
  try {
    if (!accountReady()) return json({ ready: false });
    const scope = await workspace();
    return json({ ready: true, ...await creativeWorkspace(scope) });
  } catch (error) { return problem(error); }
}

export async function POST(request: Request) {
  try {
    if (!accountReady()) throw new Problem(503, "configuration_required");
    const body = await readObject(request);
    const scope = await workspace();
    await limit("creative-write", scope.workspaceId, 120, 60);
    return json(await updateCreativeWorkspace(scope, body));
  } catch (error) { return problem(error); }
}
