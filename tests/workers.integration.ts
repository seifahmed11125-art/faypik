import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import type { Client } from "pg";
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
    if (calls===2) return Response.json({errors:[{code:3036}]},{status:429});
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
    const issue=async(maximum:number,remaining=10000,shared=0)=>(await root.query(
      "insert into private.workers_ai_permits(account_hash,workspace_id,operator_id,preset,free_verified,observed_at,remaining_floor,shared_reserve,max_neurons,evidence_ref) values ($1,$2,$3,'flux-schnell-4-v1',true,clock_timestamp(),$4,$5,$6,'mock') returning id",
      [hash,b.workspaceId,b.userId,remaining,shared,maximum])).rows[0].id;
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
    const permit=await issue(7500);
    assert.equal((await operatorQuote(b)).id,permit);
    const body={permit,prompt:"خزف أزرق"};
    await assert.rejects(operatorGenerate(b,{...body,remaining:10000}),{code:"invalid_request"});
    await assert.rejects(operatorGenerate(b,{...body,steps:1}),{code:"invalid_request"});
    process.env.FAYPIK_GENERATION_KILL_SWITCH="true";
    await assert.rejects(operatorQuote(b),denied);
    process.env.FAYPIK_GENERATION_KILL_SWITCH="false";
    const race=await Promise.allSettled([operatorGenerate(b,body),operatorGenerate(b,body)]);
    assert.equal(race.filter(r=>r.status==="fulfilled").length,1,JSON.stringify(race.map(r=>r.status==="rejected"?r.reason?.code:"ok")));
    assert.equal(calls,1);
    assert.equal(uploads,1);
    await assert.rejects(operatorGenerate(b,body),blocked);
    const [saved]=await db`select neurons,reserved from private.workers_ai_runs r join public.assets a
      on a.id=r.asset_id and a.workspace_id=r.workspace_id where r.state='saved' and a.upload_state='ready'`;
    assert.equal(saved.neurons,172.8);
    assert.equal(saved.reserved,7500);
    await issue(501);
    await assert.rejects(operatorQuote(b),blocked);
    await assert.rejects(operatorGenerate(b,{...body,permit:await issue(500)}),{code:"quota_exhausted"});
    assert.equal(calls,2);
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
