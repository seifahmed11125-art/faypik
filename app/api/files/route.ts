import { accountReady, workspace } from "../../../lib/server/auth";
import { Problem } from "../../../lib/server/config";
import { files, uploadFile, uploadLimit } from "../../../lib/server/files";
import { json, problem, readBytes, sameOrigin } from "../../../lib/server/http";
import { limit } from "../../../lib/server/limits";

export async function GET() {
  try {
    if (!accountReady()) return json({ ready: false, files: [] });
    const scope = await workspace();
    return json({ ready: true, files: await files(scope.workspaceId) });
  } catch (error) { return problem(error); }
}

export async function POST(request: Request) {
  try {
    sameOrigin(request);
    if (!accountReady()) throw new Problem(503, "configuration_required");
    const scope = await workspace();
    await limit("upload", scope.workspaceId, 20, 900);
    const params = new URL(request.url).searchParams;
    return json(await uploadFile(scope.workspaceId, params.get("name"),
      await readBytes(request, uploadLimit), request.headers.get("content-type"), params.get("purpose") === "reference"), 201);
  } catch (error) { return problem(error); }
}
