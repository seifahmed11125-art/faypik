import { cookies } from "next/headers";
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
  if (error || !data.user?.email_confirmed_at) throw new Problem(401, "sign_in_required");
  return { client, user: data.user };
}

export async function workspace(generation = false) {
  const { client, user } = await identity();
  const { data: assurance, error: assuranceError } = await client.auth.mfa.getAuthenticatorAssuranceLevel();
  if (assuranceError || (assurance?.nextLevel === "aal2" && assurance.currentLevel !== "aal2")) {
    throw new Problem(403, "mfa_required");
  }
  if (generation && mode() === "live" && !commercialGeneration()
    && !process.env.FAYPIK_LIVE_USER_IDS?.split(",").map((id) => id.trim()).includes(user.id)) {
    throw new Problem(403, "staging_access_required");
  }
  const { data, error } = await client.rpc("ensure_personal_workspace");
  if (error || typeof data !== "string") throw new Problem(503, "workspace_unavailable");
  return { workspaceId: data, userId: user.id, email: user.email! };
}
