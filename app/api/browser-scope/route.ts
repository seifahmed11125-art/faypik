import { cookies } from "next/headers";
import { accountReady, browserOwner, workspace } from "../../../lib/server/auth";
import { json, problem, sameOrigin } from "../../../lib/server/http";

export async function GET(request:Request) {
  try {
    sameOrigin(request);
    // A missing Supabase session is different from a rejected or unreadable one.
    const session=(await cookies()).getAll().some(({name})=>/^sb-.*-auth-token(?:\.\d+)?$/.test(name));
    if (!session) return json({owner:"guest"});
    if (!accountReady()) return json({error:"configuration_required"},503);
    const {userId,workspaceId}=await workspace();
    return json({owner:browserOwner(userId,workspaceId)});
  } catch (error) { return problem(error); }
}
