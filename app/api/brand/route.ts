import { accountReady, workspace } from "../../../lib/server/auth";
import { readBrandKit, writeBrandKit } from "../../../lib/server/brand";
import { Problem } from "../../../lib/server/config";
import { json, problem, readObject } from "../../../lib/server/http";
import { limit } from "../../../lib/server/limits";

export async function GET() {
  try {
    if (!accountReady()) return json({ ready: false });
    const scope = await workspace();
    return json({ ready: true, kit: await readBrandKit(scope) });
  } catch (error) { return problem(error); }
}

export async function POST(request: Request) {
  try {
    if (!accountReady()) throw new Problem(503, "configuration_required");
    const body = await readObject(request);
    const scope = await workspace();
    await limit("brand-write", scope.workspaceId, 60, 300);
    return json({ kit: await writeBrandKit(scope, body.kit) });
  } catch (error) { return problem(error); }
}
