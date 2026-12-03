import { admin, moderate, overview } from "../../../lib/server/admin";
import { json, problem, readObject } from "../../../lib/server/http";
import { limit } from "../../../lib/server/limits";

export async function GET() {
  try {
    const actor = await admin();
    await limit("admin-read", actor, 90, 60);
    return json(await overview());
  } catch (error) { return problem(error); }
}

export async function POST(request: Request) {
  try {
    const body = await readObject(request);
    const actor = await admin();
    await limit("admin-write", actor, 20, 60);
    await moderate(actor, body);
    return json({ ok: true });
  } catch (error) { return problem(error); }
}
