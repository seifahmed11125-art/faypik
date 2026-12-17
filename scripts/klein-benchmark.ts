// Reservation-only runner. No provider transport, CLI credentials or activation flag.
// Run synthetic rehearsal via scripts/test-migrations.ts --klein-rehearsal.
import { createHash } from "node:crypto";
import { mkdir, open } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { operatorQuote } from "../lib/server/workers-studio";
import { limit } from "../lib/server/limits";
import type { Scope } from "../lib/server/jobs";
import { KLEIN } from "../lib/workers-presets";

type Approval={scope:Scope;permit:string;maximum:number};

// Future approval must bind a verified admin/MFA session, personal workspace,
// reviewed worst-case ceiling and exact independent single-use permit.
// No authoritative ceiling exists. Do not substitute the 500-neuron minimum.
function reviewedApproval():Approval|null { return null; }

export async function prepareKleinBenchmark() {
  const approval=reviewedApproval();
  if(!approval) throw new Error("benchmark_not_approved");
  return reserveOnce(approval,join(homedir(),".filuma","benchmarks"));
}

async function reserveOnce({scope,permit,maximum}:Approval,folder:string) {
  const url=new URL(process.env.FAYPIK_DATABASE_URL??"");
  if(url.protocol!=="postgres:" || url.hostname!=="127.0.0.1" || url.port!=="55433" ||
      url.pathname!=="/postgres" || url.search || url.hash || url.username!=="runtime_login")
    throw new Error("isolated_database_required");
  if(!Number.isSafeInteger(maximum) || maximum<500 || maximum>8000)
    throw new Error("unverified_maximum");
  await limit("workers-ai",scope.userId,5,60);
  const quote=await operatorQuote(scope,undefined,KLEIN);
  if(quote.id!==permit || quote.maximum!==maximum || quote.preset!==KLEIN)
    throw new Error("approval_mismatch");

  // Lock first. An empty/partial receipt or failed SQL commit still burns this
  // attempt. No automatic deletion, retries or implied proof of dispatch.
  await lockAttempt(folder,permit,{maximum});

  // Recheck eligibility, fresh evidence, UTC window, shared budget, active
  // holds and permit under the existing account lock. Never release on ambiguity.
  const held=await operatorQuote(scope,permit,KLEIN);
  if(held.maximum!==maximum) throw new Error("reservation_requires_review");
  return {state:"reserved-no-dispatch" as const};
}

// Synthetic rehearsal can operate only on the disposable test account.
// The same fixed non-secret placeholder is used in the Workers integration tests.
export function rehearseReservation(approval:Approval,folder:string) {
  if(process.env.CLOUDFLARE_ACCOUNT_ID!=="a".repeat(32) ||
     process.env.CLOUDFLARE_API_TOKEN!=="b".repeat(40) ||
     process.env.NEXT_PUBLIC_SUPABASE_URL!=="http://127.0.0.1:1" ||
     process.env.SUPABASE_SERVICE_ROLE_KEY!=="mock")
    throw new Error("synthetic_fixture_required");
  return reserveOnce(approval,folder);
}

export async function lockAttempt(folder:string,permit:string,
  exposure:{maximum:number}|{reserved:number;observedAt:number;used:number;withheld:number}) {
  await mkdir(folder,{recursive:true,mode:0o700});
  const receipt=await open(join(folder,"klein-4b-1024-v1.json"),"wx",0o600);
  try {
    await receipt.writeFile(JSON.stringify({
      preset:KLEIN,width:1024,height:1024,...exposure,lockedAt:new Date().toISOString(),
      permitDigest:createHash("sha256").update(permit).digest("hex"),state:"attempt-locked",
    })+"\n");
    await receipt.sync();
  } finally { await receipt.close(); }
}
