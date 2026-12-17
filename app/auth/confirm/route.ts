import { verificationLimits } from "../../../lib/server/account-security";
import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { accountReady, recoveryDigest, secureCookies, sessionClient } from "../../../lib/server/auth";
import { required } from "../../../lib/server/config";
import { database } from "../../../lib/server/db";
import { problem } from "../../../lib/server/http";

export async function GET(request: Request) {
  try {
    const origin = required("FAYPIK_APP_ORIGIN");
    const params = new URL(request.url).searchParams;
    const token_hash = params.get("token_hash");
    const recovery = params.get("type") === "recovery";
    let confirmed = false;
    if (accountReady() && token_hash && /^[a-z0-9_-]{16,300}$/i.test(token_hash)) {
      await verificationLimits(token_hash);
      const client = await sessionClient();
      const { error, data } = await client.auth.verifyOtp({ token_hash, type: recovery ? "recovery" : "email" });
      confirmed = !error && Boolean(data.user?.email_confirmed_at);
      if (recovery && confirmed && data.user) {
        const token = randomBytes(32).toString("base64url");
        const hash = await recoveryDigest(client,token);
        await database()`insert into private.recovery_sessions (digest,user_id,expires_at) values
          (${hash}, ${data.user.id}, now() + interval '10 minutes')`;
        (await cookies()).set("filuma-recovery", token, { httpOnly: true, secure: secureCookies(), sameSite: "strict", path: "/", maxAge: 600 });
      }
    }
    const destination = new URL(recovery ? "/en/account" : "/en/generate", origin);
    destination.searchParams.set(recovery ? "recovery" : "confirmation", confirmed ? "ok" : "invalid");
    return new Response(null, { status: 303, headers: { Location: destination.toString(), "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
  } catch (error) { return problem(error); }
}
