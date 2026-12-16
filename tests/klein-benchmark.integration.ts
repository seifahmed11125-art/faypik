import assert from "node:assert/strict";
import { createHash,randomUUID } from "node:crypto";
import { mkdtemp,readFile,readdir,rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Client } from "pg";
import { prepareKleinBenchmark,rehearseReservation } from "../scripts/klein-benchmark";
import { KLEIN,SCHNELL } from "../lib/workers-presets";
import { operatorQuote } from "../lib/server/workers-studio";
import { database } from "../lib/server/db";

export async function rehearse(root:Client,port:number) {
  const folder=await mkdtemp(join(tmpdir(),"filuma-klein-test-"));
  const original=globalThis.fetch;
  let requests=0;
  globalThis.fetch=async()=>{requests++;throw new Error("network forbidden");};
  try {
    await assert.rejects(prepareKleinBenchmark(),{message:"benchmark_not_approved"});
    assert.throws(()=>rehearseReservation({scope:{userId:"",workspaceId:""},permit:"",maximum:500},folder),
      {message:"synthetic_fixture_required"});
    const account="a".repeat(32);
    const hash=createHash("sha256").update(account).digest("hex");
    const scope={userId:randomUUID(),workspaceId:randomUUID()};
    Object.assign(process.env,{
      FAYPIK_DATABASE_URL:`postgres://runtime_login:runtime-pass@127.0.0.1:${port}/postgres`,
      FAYPIK_WORKERS_AI_OPERATOR:"true",FAYPIK_LIVE_APPROVED:"true",FAYPIK_LIVE_USER_IDS:scope.userId,
      FAYPIK_GENERATION_KILL_SWITCH:"false",FAYPIK_PROVIDER_DISPATCH_PAUSED:"false",
      FAYPIK_GENERATION_MODE:"off",FAYPIK_SIGNUPS_CLOSED:"true",FAYPIK_BILLING_ENABLED:"false",
      NEXT_PUBLIC_SUPABASE_URL:"http://127.0.0.1:1",SUPABASE_SERVICE_ROLE_KEY:"mock",
      CLOUDFLARE_ACCOUNT_ID:account,CLOUDFLARE_API_TOKEN:"b".repeat(40),
    });
    await root.query("insert into auth.users(id,email,email_confirmed_at) values($1,'offline@example.org',now())",[scope.userId]);
    await root.query("insert into public.workspaces(id,owner_id,name) values($1,$2,'fixture')",[scope.workspaceId,scope.userId]);
    await root.query("insert into private.staff(user_id,role) values($1,'admin')",[scope.userId]);
    await root.query("update private.launch_gates set inference_open=true");
    const issue=async(preset:string,age=0,remaining=10000)=>(await root.query(`
      insert into private.workers_ai_permits(account_hash,workspace_id,operator_id,preset,free_verified,
        observed_at,remaining_floor,shared_reserve,max_neurons,evidence_ref)
      values($1,$2,$3,$4,true,clock_timestamp()-$5*interval '1 minute',$6,100,650,'synthetic') returning id`,
      [hash,scope.workspaceId,scope.userId,preset,age,remaining])).rows[0].id;
    const run=(permit:string,maximum=650)=>rehearseReservation({scope,permit,maximum},folder);
    const blocked={code:"quota_unverified"};
    await assert.rejects(operatorQuote(scope,await issue(KLEIN,6),KLEIN),blocked);
    await assert.rejects(operatorQuote(scope,await issue(SCHNELL),KLEIN),blocked);
    await assert.rejects(operatorQuote(scope,await issue(KLEIN,0,2700),KLEIN),blocked);
    const permit=await issue(KLEIN);
    await assert.rejects(run(permit,0),{message:"unverified_maximum"});
    await assert.rejects(run(permit,500),{message:"approval_mismatch"});
    assert.deepEqual(await readdir(folder),[]);
    const attempts=await Promise.allSettled([run(permit),run(permit)]);
    assert.equal(attempts.filter(x=>x.status==="fulfilled").length,1);
    const runs=await root.query("select state,reserved from private.workers_ai_runs");
    assert.deepEqual(runs.rows,[{state:"running",reserved:650}]);
    const [file]=await readdir(folder);
    const receipt=await readFile(join(folder,file),"utf8");
    assert.equal(JSON.parse(receipt).state,"attempt-locked");
    assert(!receipt.includes(permit) && !receipt.includes(account));
    await assert.rejects(run(permit),blocked);
    // Simulate independent reconciliation and a fresh permit, without deleting the receipt.
    await root.query("update private.workers_ai_runs set state='reconciled',finished_at=clock_timestamp()");
    await assert.rejects(run(await issue(KLEIN)),{code:"EEXIST"});
    assert.equal(await readFile(join(folder,file),"utf8"),receipt);
    assert.equal((await root.query("select count(*) from private.workers_ai_runs")).rows[0].count,"1");
    assert.equal(requests,0);
    console.log("PASS disabled real path, fixture isolation, stale/wrong/over-budget permits, ceiling mismatch, exclusive receipt, atomic reservation, replay refusal, zero fetches");
  } finally {
    globalThis.fetch=original;
    await database().end();
    await rm(folder,{recursive:true,force:true});
  }
}
