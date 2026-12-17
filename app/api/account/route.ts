import { createClient } from "@supabase/supabase-js";
import { authLimits, captchaToken, emailAddress, signupPermit, verifiedLogin } from "../../../lib/server/account-security";
import { claimWelcome } from "../../../lib/server/promotions";
import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { accountReady, identity, recoveryDigest, requireAssurance, secureCookies, sessionClient, workspace } from "../../../lib/server/auth";
import { Problem, required } from "../../../lib/server/config";
import { database } from "../../../lib/server/db";
import { json, problem, readObject, trimmed } from "../../../lib/server/http";
import { privacyState, updateDeletionRequest } from "../../../lib/server/privacy";
import { limit } from "../../../lib/server/limits";

function validPassword(value: unknown): value is string {
  return typeof value === "string" && value.length >= 8 && new TextEncoder().encode(value).length <= 72;
}

async function verifyPassword(email:string,id:string,password:string,token:unknown) {
  const verifier=createClient(required("NEXT_PUBLIC_SUPABASE_URL"),required("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"),
    {auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
  if (await verifiedLogin(verifier,email,password,token)!==id) throw new Problem(401,"credentials_invalid");
  const signedOut=await verifier.auth.signOut({scope:"local"});
  if (signedOut.error) throw new Problem(503,"unavailable");
}

export async function GET() {
  try {
    if (!accountReady()) return json({ ready: false });
    const { client, user } = await identity();
    const { data } = await client.auth.mfa.getAuthenticatorAssuranceLevel();
    const { data: factors, error: factorError } = await client.auth.mfa.listFactors();
    if (factorError || !factors) throw new Problem(503,"unavailable");
    return json({ ready: true, email: user.email, name: user.user_metadata.display_name ?? "",
      level: data?.currentLevel ?? "aal1", factorId: factors?.totp.find((item) => item.status === "verified")?.id ?? null });
  } catch (error) { return problem(error); }
}

export async function POST(request: Request) {
  try {
    if (!accountReady()) throw new Problem(503, "configuration_required");
    const body = await readObject(request);
    const allowed=["signup","login","recovery","profile","password","logout","mfa-enroll","mfa-verify",
      "privacy-status","request-deletion","withdraw-deletion","claim-welcome"];
    if (typeof body.action!=="string" || !allowed.includes(body.action)) throw new Problem(400,"invalid_request");
    const client = await sessionClient();
    if (body.action === "claim-welcome") {
      const scope=await workspace();
      await claimWelcome(scope);
      return json({ok:true});
    }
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
      await verifyPassword(user.email!,scope.userId,body.password,body["cf-turnstile-response"]);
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
      if (body.action==="profile" || body.action==="password") await requireAssurance(client,user.id,user.factors);
      await limit("account:" + body.action, user.id, 8, 900);
      if (body.action === "profile") {
        const { error } = await client.auth.updateUser({ data: { display_name: trimmed(body.name, 80) } });
        if (error) throw new Problem(400, "profile_update_failed");
        return json({ ok: true });
      }
      if (body.action === "mfa-enroll") {
        const { data: factors, error: factorError } = await client.auth.mfa.listFactors();
        if (factorError || !factors) throw new Problem(503,"unavailable");
        if (factors.totp.some((factor) => factor.status === "verified")) throw new Problem(409, "mfa_already_enrolled");
        for (const factor of factors?.all ?? []) if (factor.factor_type === "totp" && factor.status === "unverified") {
          await client.auth.mfa.unenroll({ factorId: factor.id });
        }
        const { data, error } = await client.auth.mfa.enroll({ factorType: "totp", issuer: "filuma" });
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
      const token = store.get("filuma-recovery")?.value ?? "";
      const hash = token ? await recoveryDigest(client,token) : "";
      const [recovery] = await database()`
        delete from private.recovery_sessions where digest = ${hash} and user_id = ${user.id} and expires_at > now() returning user_id
      `;
      if (!recovery) {
        if (!validPassword(body.currentPassword)) throw new Problem(403, "recovery_required");
        await verifyPassword(user.email!,user.id,body.currentPassword,body["cf-turnstile-response"]);
      }
      const { error } = await client.auth.updateUser({ password: body.password, ...(!recovery ? {current_password: String(body.currentPassword)} : {}) });
      if (error) throw new Problem(400, "password_update_failed");
      if (token) store.delete("filuma-recovery");
      await database()`delete from private.recovery_sessions where user_id=${user.id}`;
      const logout=await client.auth.signOut({scope:"global"});
      if (logout.error) throw new Problem(503,"unavailable");
      return json({ ok: true });
    }

    if (body.action !== "signup" && body.action !== "login" && body.action !== "recovery") throw new Problem(400,"invalid_request");
    const email=emailAddress(body.email,body.action==="signup");
    await authLimits(body.action,email);
    const token=captchaToken(body["cf-turnstile-response"]);
    const redirect=new URL("/auth/confirm",required("FAYPIK_APP_ORIGIN")).toString();
    if (body.action==="recovery") {
      const {error}=await client.auth.resetPasswordForEmail(email,{redirectTo:redirect,captchaToken:token});
      if (error) throw new Problem(400,"verification_failed");
      return json({ok:true});
    }
    if (!validPassword(body.password)) throw new Problem(400,"invalid_request");
    const password=body.password;
    if (body.action==="signup") {
      if (password.length<12) throw new Problem(400,"invalid_request");
      const store=await cookies();
      const device=store.get("filuma-risk")?.value ?? randomBytes(16).toString("hex");
      const ticket=await signupPermit(email,request,device);
      store.set("filuma-risk",device,{httpOnly:true,sameSite:"lax",secure:secureCookies(),path:"/api/account",maxAge:86400});
      const {error}=await client.auth.signUp({email,password,options:{
        emailRedirectTo:redirect,captchaToken:token,data:{signup_ticket:ticket},
      }});
      if (error) throw new Problem(error.status===429?429:400,"signup_unavailable");
      return json({confirmationRequired:true});
    }
    await verifiedLogin(client,email,password,token);
    return json({ok:true});
  } catch (error) { return problem(error); }
}
