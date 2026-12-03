import { workspace } from "../../../../lib/server/auth";
import { fileLink } from "../../../../lib/server/files";
import { problem, uuid } from "../../../../lib/server/http";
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
