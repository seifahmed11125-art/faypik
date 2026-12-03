import { workspace } from "../../../../lib/server/auth";
import { deleteFile, fileLink } from "../../../../lib/server/files";
import { json, problem, sameOrigin, uuid } from "../../../../lib/server/http";
import { limit } from "../../../../lib/server/limits";

export async function GET(_: Request, { params }: RouteContext<"/api/files/[id]">) {
  try {
    const scope = await workspace();
    await limit("file-link", scope.workspaceId, 60, 60);
    const { id } = await params;
    return new Response(null, { status: 302, headers: {
      Location: await fileLink(scope.workspaceId, uuid(id)), "Cache-Control": "no-store", "Referrer-Policy": "no-referrer",
    } });
  } catch (error) { return problem(error); }
}


export async function DELETE(request: Request, { params }: RouteContext<"/api/files/[id]">) {
  try {
    sameOrigin(request);
    const scope = await workspace();
    await limit("file-delete", scope.workspaceId, 20, 900);
    await deleteFile(scope.workspaceId, uuid((await params).id));
    return json({ ok: true });
  } catch (error) { return problem(error); }
}
