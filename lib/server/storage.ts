import { createClient } from "@supabase/supabase-js";
import { Problem, required } from "./config";

export const outputBucket = "generation-outputs";

export function outputStorage() {
  return createClient(required("NEXT_PUBLIC_SUPABASE_URL"), required("SUPABASE_SERVICE_ROLE_KEY"), {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const timeout = AbortSignal.timeout(35_000);
        return fetch(input, { ...init, signal: init?.signal ? AbortSignal.any([init.signal, timeout]) : timeout });
      },
    },
  }).storage.from(outputBucket);
}

export async function signedOutput(key: string, download = false) {
  const { data, error } = await outputStorage().createSignedUrl(key, 90, download ? { download: "faypik-result." + key.split(".").at(-1) } : undefined);
  if (error || !data?.signedUrl) throw new Problem(503, "output_unavailable");
  return data.signedUrl;
}
