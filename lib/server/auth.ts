import { createHash } from "node:crypto";
import { database } from "./db";
import { cookies, headers } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { commercialGeneration, mode, Problem, required } from "./config";

export function accountReady() {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
    && process.env.FAYPIK_APP_ORIGIN && process.env.FAYPIK_DATABASE_URL);
}

export function secureCookies() {
  return new URL(required("FAYPIK_APP_ORIGIN")).protocol === "https:";
}

export async function sessionClient() {
  const cookieStore = await cookies();
  return createServerClient(required("NEXT_PUBLIC_SUPABASE_URL"), required("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"), {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (entries) => {
        for (const { name, value, options } of entries) cookieStore.set(name, value, {
          ...options, httpOnly: true, sameSite: "lax", secure: secureCookies(),
        });
      },
    },
  });
}

export async function identity() {
  const client = await sessionClient();
  const { data, error } = await client.auth.getUser();
  if (error || !data.user?.email_confirmed_at || !data.user.email) throw new Problem(401, "sign_in_required");
  return { client, user: data.user };
}

// A non-secret cache partition, never an authorization credential.
export function browserOwner(userId:string, workspaceId:string) {
  return createHash("sha256").update(JSON.stringify([userId,workspaceId])).digest("hex");
}

export async function workspace(generation = false) {
  const { client, user } = await identity();
  await requireAssurance(client,user.id,user.factors);
  if (generation && mode() === "live" && !commercialGeneration()
    && !process.env.FAYPIK_LIVE_USER_IDS?.split(",").map((id) => id.trim()).includes(user.id)) {
    throw new Problem(403, "staging_access_required");
  }
  const { data, error } = await client.rpc("ensure_personal_workspace");
  if (error || typeof data !== "string") throw new Problem(503, "workspace_unavailable");
  const expected = (await headers()).get("x-filuma-owner");
  if (expected !== null && expected !== browserOwner(user.id,data)) throw new Problem(409,"workspace_changed");
  return { workspaceId: data, userId: user.id, email: user.email! };
}

export async function requireAssurance(client:Awaited<ReturnType<typeof sessionClient>>,userId:string,factors?:{status:string}[]) {
  const {data,error}=await client.auth.mfa.getAuthenticatorAssuranceLevel();
  if (error || !data?.currentLevel || !data.nextLevel) throw new Problem(403,"mfa_required");
  if (data.currentLevel==="aal2") return;
  const [admin]=await database()`select 1 from private.staff where user_id=${userId} and role='admin'`;
  if (admin || data.nextLevel==="aal2" || factors?.some(f=>f.status==="verified")) throw new Problem(403,"mfa_required");
}

export async function recoveryDigest(client:Awaited<ReturnType<typeof sessionClient>>,token:string) {
  const {data,error}=await client.auth.getClaims();
  const session=data?.claims.session_id;
  if (error || !session) throw new Problem(403,"recovery_required");
  return createHash("sha256").update(session+":"+token).digest("hex");
}
