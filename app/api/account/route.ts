import { createClient } from "@supabase/supabase-js";
import { createHash } from "node:crypto";
import { cookies } from "next/headers";
import { accountReady, identity, sessionClient, workspace } from "../../../lib/server/auth";
import { Problem, required } from "../../../lib/server/config";
import { database } from "../../../lib/server/db";
import { json, problem, readObject, trimmed } from "../../../lib/server/http";
import { privacyState, updateDeletionRequest } from "../../../lib/server/privacy";
import { limit } from "../../../lib/server/limits";

function validPassword(value: unknown): value is string {
  return typeof value === "string" && value.length >= 8 && new TextEncoder().encode(value).length <= 72;
}

export async function GET() {
  try {
    if (!accountReady()) return json({ ready: false });
    const { client, user } = await identity();
    const { data } = await client.auth.mfa.getAuthenticatorAssuranceLevel();
    const { data: factors } = await client.auth.mfa.listFactors();
    return json({ ready: true, email: user.email, name: user.user_metadata.display_name ?? "",
      level: data?.currentLevel ?? "aal1", factorId: factors?.totp.find((item) => item.status === "verified")?.id ?? null });
  } catch (error) { return problem(error); }
}

export async function POST(request: Request) {
  try {
    if (!accountReady()) throw new Problem(503, "configuration_required");
    const body = await readObject(request);
    const client = await sessionClient();
    if (body.action === "privacy-status" || body.action === "request-deletion" || body.action === "withdraw-deletion") {
      const scope = await workspace();
      if (body.action === "privacy-status") return json({ requestedAt: await privacyState(scope) });
      await limit("privacy-request", scope.userId, 5, 900);
      const { user } = await identity();
      const { data, error } = await client.auth.getSession();
      // Verify the current password through an ephemeral client to preserve the existing MFA session.
      if (error || !data.session || !validPassword(body.password) || body.confirmation !== "DELETE") {
        throw new Problem(400, "invalid_request");
      }
      const verifier = createClient(required("NEXT_PUBLIC_SUPABASE_URL"), required("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"),
        { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
      const check = await verifier.auth.signInWithPassword({ email: user.email!, password: body.password });
      if (check.error || check.data.user?.id !== scope.userId) throw new Problem(401, "credentials_invalid");
      await verifier.auth.signOut({ scope: "local" });
      await updateDeletionRequest(scope, body.action === "withdraw-deletion");
      return json({ requestedAt: await privacyState(scope) });
    }
    if (body.action === "logout") {
      const { error } = await client.auth.signOut({ scope: "local" });
      if (error) throw new Problem(503, "unavailable");
      return json({ ok: true });
    }
    if (body.action === "profile" || body.action === "mfa-enroll" || body.action === "mfa-verify" || body.action === "password") {
      const { user } = await identity();
      await limit("account:" + body.action, user.id, 8, 900);
      if (body.action === "profile") {
        const { error } = await client.auth.updateUser({ data: { display_name: trimmed(body.name, 80) } });
        if (error) throw new Problem(400, "profile_update_failed");
        return json({ ok: true });
      }
      if (body.action === "mfa-enroll") {
        const { data: factors } = await client.auth.mfa.listFactors();
        if (factors?.totp.some((factor) => factor.status === "verified")) throw new Problem(409, "mfa_already_enrolled");
        for (const factor of factors?.all ?? []) if (factor.factor_type === "totp" && factor.status === "unverified") {
          await client.auth.mfa.unenroll({ factorId: factor.id });
        }
        const { data, error } = await client.auth.mfa.enroll({ factorType: "totp", issuer: "faypik" });
        if (error || !data) throw new Problem(400, "mfa_failed");
        return json({ factorId: data.id, secret: data.totp.secret });
      }
      if (body.action === "mfa-verify") {
        const code = trimmed(body.code, 6);
        if (!/^\d{6}$/.test(code)) throw new Problem(400, "invalid_request");
        const { error } = await client.auth.mfa.challengeAndVerify({ factorId: trimmed(body.factorId, 50), code });
        if (error) throw new Problem(400, "mfa_failed");
        return json({ ok: true });
      }
      if (!validPassword(body.password) || body.password.length < 12) throw new Problem(400, "invalid_request");
      const store = await cookies();
      const token = store.get("faypik-recovery")?.value ?? "";
      const hash = createHash("sha256").update(token).digest("hex");
      const [recovery] = await database()`
        delete from private.recovery_sessions where digest = ${hash} and user_id = ${user.id} and expires_at > now() returning user_id
      `;
      if (!recovery) {
        if (!validPassword(body.currentPassword)) throw new Problem(403, "recovery_required");
        const { error } = await client.auth.signInWithPassword({ email: user.email!, password: body.currentPassword });
        if (error) throw new Problem(401, "credentials_invalid");
      }
      const { error } = await client.auth.updateUser({ password: body.password });
      if (error) throw new Problem(400, "password_update_failed");
      if (token) store.delete("faypik-recovery");
      await client.auth.signOut({ scope: "global" });
      return json({ ok: true });
    }

    if (!["signup", "login", "recovery"].includes(String(body.action))) throw new Problem(400, "invalid_request");
    const email = trimmed(body.email, 254).toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Problem(400, "invalid_request");
    const action = String(body.action);
    await limit("auth-global:" + action, "global", action === "login" ? 240 : 80, 60);
    await limit("auth:" + action, email, action === "login" ? 15 : 5, 900);

    if (body.action === "recovery") {
      const redirect = new URL("/auth/confirm", required("FAYPIK_APP_ORIGIN"));
      await client.auth.resetPasswordForEmail(email, { redirectTo: redirect.toString() });
      return json({ ok: true });
    }
    if (!validPassword(body.password)) throw new Problem(400, "invalid_request");
    const { password } = body;
    if (body.action === "signup") {
      if (process.env.FAYPIK_SIGNUPS_CLOSED === "true") throw new Problem(403, "signup_unavailable");
      const redirect = new URL("/auth/confirm", required("FAYPIK_APP_ORIGIN"));
      const { error } = await client.auth.signUp({ email, password, options: { emailRedirectTo: redirect.toString() } });
      if (error) throw new Problem(error.status === 429 ? 429 : 400, "signup_unavailable");
      return json({ confirmationRequired: true });
    }
    const { data, error } = await client.auth.signInWithPassword({ email, password });
    if (error || !data.user?.email_confirmed_at) throw new Problem(401, "credentials_invalid");
    return json({ ok: true });
  } catch (error) { return problem(error); }
}
