import { workspace } from "../../../../../lib/server/auth";
import { mode } from "../../../../../lib/server/config";
import { problem, uuid } from "../../../../../lib/server/http";
import { outputKey } from "../../../../../lib/server/jobs";
import { signedOutput } from "../../../../../lib/server/storage";

export async function GET(request: Request, { params }: RouteContext<"/api/generation/output/[id]">) {
  try {
    const currentMode = mode() === "sandbox" ? "sandbox" : "live";
    const { id } = await params;
    const key = await outputKey(await workspace(), currentMode, uuid(id));
    return new Response(null, { status: 302, headers: {
      Location: await signedOutput(key, new URL(request.url).searchParams.get("download") === "1"),
      "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer",
    } });
  } catch (error) { return problem(error); }
}
