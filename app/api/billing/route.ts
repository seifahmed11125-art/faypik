import { accountReady, workspace } from "../../../lib/server/auth";
import { billingSummary, cancelSubscription, checkout, offers } from "../../../lib/server/billing";
import { Problem } from "../../../lib/server/config";
import { json, problem, readObject } from "../../../lib/server/http";
import { paymentEnvironment } from "../../../lib/server/paymob";

export async function GET(request: Request) {
  try {
    const environment = paymentEnvironment();
    if (new URL(request.url).searchParams.get("catalogue") === "1") {
      return json({ environment, offers: environment && process.env.FAYPIK_CHECKOUT_PAUSED !== "true" ? await offers(environment) : [] });
    }
    if (!accountReady()) return json({ ready: false });
    const scope = await workspace();
    return json({ ready: true, environment, ...await billingSummary(scope, environment ?? "live") });
  } catch (error) { return problem(error); }
}

export async function POST(request: Request) {
  try {
    const environment = paymentEnvironment();
    if (!environment) throw new Problem(503, "checkout_disabled");
    const body = await readObject(request);
    const scope = await workspace();
    if (body.action === "checkout") return json({ url: await checkout(scope, environment, body) }, 201);
    if (body.action === "cancel") return json(await cancelSubscription(scope, environment, body.id));
    throw new Problem(400, "invalid_request");
  } catch (error) { return problem(error); }
}
