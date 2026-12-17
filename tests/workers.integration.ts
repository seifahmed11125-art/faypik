import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import type { Client } from "pg";
import { KLEIN,SCHNELL,type WorkersPreset } from "../lib/workers-presets";
import { POST } from "../app/api/generation/workers/route";
import { database } from "../lib/server/db";
import type { Scope } from "../lib/server/jobs";
import { operatorGenerate, operatorQuote } from "../lib/server/workers-studio";

export async function workersTest(root:Client,b:Scope,other:Scope) {
  const db=database();
  const account="a".repeat(32);
  const hash=createHash("sha256").update(account).digest("hex");
  const original=globalThis.fetch;
  let calls=0,uploads=0;
  const fixture=Buffer.concat([Buffer.from([255,216,255]),Buffer.alloc(180),Buffer.from([255,217])]);
  globalThis.fetch=async (url,init)=>{
    if (String(url).startsWith("http://127.0.0.1:1/storage/v1/object/workspace-assets/"+b.workspaceId+"/")) {
      uploads++;
      return Response.json({Key:"fixture"});
    }
    assert.equal(String(url),"https://api.cloudflare.com/client/v4/accounts/"+account+"/ai/run/@cf/black-forest-labs/flux-1-schnell");
    assert.deepEqual(JSON.parse(String(init?.body)),{prompt:"خزف أزرق",steps:4});
    calls++;
    if (calls===1) throw new DOMException("mock","TimeoutError");
    if (calls===3) return Response.json({errors:[{code:3036}]},{status:429});
    return Response.json({success:true,result:{image:fixture.toString("base64"),usage:{neurons:172.8}}});
  };
  try {
    process.env.FAYPIK_WORKERS_AI_OPERATOR="false";
    const disabled=await POST(new Request("http://localhost/api/generation/workers",{method:"POST",headers:{"content-type":"application/json"},body:"{}"}));
    assert.equal(disabled.status,404);
    Object.assign(process.env,{FAYPIK_WORKERS_AI_OPERATOR:"true",FAYPIK_LIVE_APPROVED:"true",
      FAYPIK_GENERATION_KILL_SWITCH:"false",FAYPIK_PROVIDER_DISPATCH_PAUSED:"false",
      FAYPIK_BILLING_ENABLED:"false",FAYPIK_LIVE_USER_IDS:b.userId,SUPABASE_SERVICE_ROLE_KEY:"mock",
      CLOUDFLARE_ACCOUNT_ID:account,CLOUDFLARE_API_TOKEN:"b".repeat(40)});
    const issue=async(maximum:number,remaining=10000,shared=0,preset:WorkersPreset=SCHNELL,scope=b)=>(await root.query(
      "insert into private.workers_ai_permits(account_hash,workspace_id,operator_id,preset,free_verified,observed_at,remaining_floor,shared_reserve,max_neurons,evidence_ref) values ($1,$2,$3,$7,true,clock_timestamp(),$4,$5,$6,'mock') returning id",
      [hash,scope.workspaceId,scope.userId,remaining,shared,maximum,preset])).rows[0].id;
    const denied={code:"generation_disabled"},blocked={code:"quota_unverified"};
    await assert.rejects(db`update private.workers_ai_permits set revoked=false`,{code:"42501"});
    await assert.rejects(operatorQuote(b),denied);
    await root.query("update private.launch_gates set inference_open=true");
    await assert.rejects(operatorQuote(other),denied);
    await assert.rejects(operatorQuote({...b,workspaceId:other.workspaceId}),denied);
    await assert.rejects(operatorQuote(b),blocked);
    await issue(500);
    await root.query("update private.workers_ai_permits set observed_at=now()-interval '6 minutes'");
    await assert.rejects(operatorQuote(b),blocked);
    await issue(500,2600,101);
    await assert.rejects(operatorQuote(b),blocked);
    await assert.rejects(issue(499),{code:"23514"});
    await assert.rejects(issue(8001),{code:"23514"});
    await assert.rejects(issue(500,10000,0,"other" as WorkersPreset),{code:"23514"});
    const revoked=await issue(500,10000,0,KLEIN);
    await root.query("update private.workers_ai_permits set revoked=true where id=$1",[revoked]);
    await assert.rejects(operatorQuote(b,revoked,KLEIN),blocked);
    const prior=await issue(500,10000,0,KLEIN);
    await root.query("update private.workers_ai_permits set observed_at=date_trunc('day',now(),'UTC')-interval '1 second' where id=$1",[prior]);
    await assert.rejects(operatorQuote(b,prior,KLEIN),blocked);
    // Only exercise the internal ledger. No Klein transport exists.
    const quick=await issue(500);
    await assert.rejects(operatorQuote(b,quick,KLEIN),blocked);
    const klein=await issue(500,10000,0,KLEIN);
    await assert.rejects(operatorQuote(b,klein,SCHNELL),blocked);
    await assert.rejects(operatorGenerate(b,{permit:klein,preset:KLEIN,prompt:"fixture"}),denied);
    await assert.rejects(operatorGenerate(b,{permit:quick,preset:KLEIN,prompt:"fixture"}),denied);
    await assert.rejects(operatorGenerate(b,{permit:quick,preset:"unknown",prompt:"fixture"}),{code:"invalid_request"});
    assert.equal(calls,0);
    const results=await Promise.allSettled([operatorQuote(b,quick,SCHNELL),operatorQuote(b,klein,KLEIN),
      operatorQuote(b,klein,KLEIN)]);
    assert.equal(results.filter(r=>r.status==="fulfilled").length,1);
    assert.equal(results[0].status,"rejected"); // superseded evidence
    await root.query("insert into private.staff(user_id,role) values($1,'admin')",[other.userId]);
    process.env.FAYPIK_LIVE_USER_IDS=b.userId+","+other.userId;
    const peerPermit=await issue(500,10000,0,SCHNELL,other);
    await assert.rejects(operatorQuote(other,peerPermit),blocked);
    await root.query("update private.workers_ai_runs set state='review',finished_at=now() where permit_id=$1",[klein]);
    await issue(500,10000,0,SCHNELL,other);
    await assert.rejects(operatorQuote(other),blocked);
    await root.query("update private.workers_ai_runs set state='reconciled' where permit_id=$1",[klein]);
    await issue(7501,10000,0,SCHNELL,other);
    await assert.rejects(operatorQuote(other),blocked);
    await assert.rejects(operatorQuote(other,undefined,KLEIN),blocked);
    const timed=await issue(500,10000,0,SCHNELL,other);
    await assert.rejects(operatorGenerate(other,{permit:timed,prompt:"خزف أزرق",preset:SCHNELL}),{code:"provider_failed"});
    assert.equal(calls,1);
    const [held]=await db`select state,neurons,reserved from private.workers_ai_runs where permit_id=${timed}`;
    assert.equal(held.state,"review");
    assert.equal(held.neurons,null);
    assert.equal(held.reserved,500);
    await issue(500,10000,0,KLEIN);
    await assert.rejects(operatorQuote(b,undefined,KLEIN),blocked);
    await root.query("update private.workers_ai_runs set state='reconciled' where permit_id=$1",[timed]);
    console.log("PASS timeout after dispatch retained exposure without retry and blocked both presets");
    await root.query("delete from private.staff where user_id=$1",[other.userId]);
    process.env.FAYPIK_LIVE_USER_IDS=b.userId;
    console.log("PASS disabled Klein, preset binding, competing ledger reservations, shared account and review holds");
    const permit=await issue(6500);
    assert.equal((await operatorQuote(b)).id,permit);
    const body={permit,preset:SCHNELL,prompt:"خزف أزرق"};
    await assert.rejects(operatorGenerate(b,{...body,remaining:10000}),{code:"invalid_request"});
    await assert.rejects(operatorGenerate(b,{...body,steps:1}),{code:"invalid_request"});
    process.env.FAYPIK_GENERATION_KILL_SWITCH="true";
    await assert.rejects(operatorQuote(b),denied);
    process.env.FAYPIK_GENERATION_KILL_SWITCH="false";
    const race=await Promise.allSettled([operatorGenerate(b,body),operatorGenerate(b,body)]);
    assert.equal(race.filter(r=>r.status==="fulfilled").length,1,JSON.stringify(race.map(r=>r.status==="rejected"?r.reason?.code:"ok")));
    assert.equal(calls,2);
    assert.equal(uploads,1);
    await assert.rejects(operatorGenerate(b,body),blocked);
    const [saved]=await db`select neurons,reserved from private.workers_ai_runs r join public.assets a
      on a.id=r.asset_id and a.workspace_id=r.workspace_id where r.state='saved' and a.upload_state='ready'`;
    assert.equal(saved.neurons,172.8);
    assert.equal(saved.reserved,6500);
    await issue(501);
    await assert.rejects(operatorQuote(b),blocked);
    await assert.rejects(operatorGenerate(b,{...body,permit:await issue(500)}),{code:"quota_exhausted"});
    assert.equal(calls,3);
    await issue(500);
    await assert.rejects(operatorQuote(b),blocked);
    assert.equal((await db`select count(*)::int as n from private.workers_ai_runs where state='review'`)[0].n,1);
    console.log("PASS operator gate, isolation, shared and daily quotas, single dispatch, private upload and exhaustion");
  } finally {
    globalThis.fetch=original;
    process.env.FAYPIK_WORKERS_AI_OPERATOR="false";
    await root.query("update private.launch_gates set inference_open=false");
  }
}
