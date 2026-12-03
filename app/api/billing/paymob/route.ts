import { reconcilePayment } from "../../../../lib/server/billing";
import { Problem, required } from "../../../../lib/server/config";
import { json, problem, readObject } from "../../../../lib/server/http";
import { limit } from "../../../../lib/server/limits";
import { paymentEnvironment, transaction, verifyTransaction } from "../../../../lib/server/paymob";

export const maxDuration = 30;
export async function POST(request: Request) {
  try {
    const environment = paymentEnvironment();
    if (!environment) throw new Problem(503, "checkout_disabled");
    const body = await readObject(request, true);
    if (body.type === "TOKEN" || body.type === "SUBSCRIPTION") return json({ received: true });
    const id = verifyTransaction(body, new URL(request.url).searchParams.get("hmac"), required("PAYMOB_HMAC_SECRET"));
    await limit("paymob-callback", id, 30, 60);
    const verified = await transaction(id);
    if (!verified || verified.id !== id) throw new Problem(503, "payment_requires_reconciliation");
    await reconcilePayment(environment, verified);
    return json({ received: true });
  } catch (error) { return problem(error); }
}
