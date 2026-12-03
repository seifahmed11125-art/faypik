import { identity, workspace } from "../../../../lib/server/auth";
import { Problem } from "../../../../lib/server/config";
import { problem, sameOrigin } from "../../../../lib/server/http";
import { limit } from "../../../../lib/server/limits";
import { exportWorkspace } from "../../../../lib/server/privacy";

export async function POST(request: Request) {
  try {
    sameOrigin(request);
    const scope = await workspace();
    const { user } = await identity();
    if (user.id !== scope.userId) throw new Problem(401, "sign_in_required");
    await limit("account-export", user.id, 2, 3600);
    const data = await exportWorkspace(scope);
    return Response.json({
      exportedAt: new Date().toISOString(),
      profile: { email: user.email, displayName: user.user_metadata.display_name, createdAt: user.created_at },
      ...data,
    }, { headers: { "Cache-Control": "no-store", "Content-Disposition": "attachment; filename=faypik-account.json" } });
  } catch (error) { return problem(error); }
}
