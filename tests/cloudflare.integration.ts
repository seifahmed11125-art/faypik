import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { checkUsage, runOnce, verifyCloudflare } from "../lib/server/cloudflare";

async function test() {
  const folder=await mkdtemp(join(tmpdir(),"filuma-cf-"));
  const real=globalThis.fetch;
  const auth={account:"a".repeat(32),token:"b".repeat(40)};
  const name="@cf/black-forest-labs/flux-1-schnell";
  const observation={plan:"Workers Free",remaining:500,observedAt:Date.now()};
  const {observedAt:now}=observation;
  let posts=0;
  let failure=0;
  const image=Buffer.concat([Buffer.from([255,216]),Buffer.alloc(160),Buffer.from([255,217])]);
  globalThis.fetch=async (url,init)=>{
    const base="https://api.cloudflare.com/client/v4/accounts/"+auth.account+"/ai/";
    assert.equal(init?.redirect,"error");
    assert.equal(new Headers(init?.headers).get("Authorization"),"Bearer "+auth.token);
    if (failure===401) return new Response("denied",{status:401});
    if (failure===500) throw new Error(auth.token);
    if (init?.method==="GET") {
      assert.ok(String(url).startsWith(base+"models/search"));
      return Response.json({success:true,result:[{name}]});
    }
    posts++;
    assert.equal(url,base+"run/"+name);
    assert.equal(init?.method,"POST");
    assert.equal(JSON.parse(String(init.body)).steps,4);
    if (failure===3036 || failure===429) return Response.json({errors:[{code:failure}]},{status:429});
    return Response.json({success:true,result:{image:failure?"broken":image.toString("base64")}});
  };
  try {
    for(const patch of [{plan:"Workers Paid"},{plan:"unknown"},{remaining:499},{remaining:0},
      {remaining:10001},{remaining:NaN},{observedAt:now-600000},{observedAt:now+1}])
      assert.throws(()=>checkUsage({...observation,...patch},now));
    assert.throws(()=>checkUsage({...observation,observedAt:86399999},86400000));
    await assert.rejects(verifyCloudflare({...auth,token:""}),{message:"credentials"});
    failure=401;
    await assert.rejects(runOnce(auth,observation,folder),{message:"authentication"});
    failure=500;
    await assert.rejects(verifyCloudflare(auth),{message:"unavailable"});
    assert.equal(posts,0);
    failure=0;
    const attempts=await Promise.allSettled([runOnce(auth,observation,folder),runOnce(auth,observation,folder)]);
    assert.equal(attempts.filter(r=>r.status==="fulfilled").length,1);
    assert.equal(posts,1);
    const result=JSON.parse(await readFile(join(folder,"result.json"),"utf8"));
    assert.equal(result.neurons,null);
    assert.equal(result.bytes,image.length);
    assert.ok(Number.isSafeInteger(result.elapsedMs) && result.elapsedMs>=0);
    assert.deepEqual(Object.keys(result).sort(),["bytes","elapsedMs","model","neurons","steps"]);
    assert.deepEqual(await readFile(join(folder,"flux-schnell.jpg")),image);
    assert.ok(!(await readFile(join(folder,"attempt.json"),"utf8")).includes(auth.token));
    for (const [status,reason] of [[3036,"quota"],[429,"rate_limit"],[400,"response"]] as const) {
      failure=status;
      const dir=join(folder,String(status));
      await assert.rejects(runOnce(auth,observation,dir),{message:reason});
      await assert.rejects(runOnce(auth,observation,dir),{message:"locked"});
    }
    assert.equal(posts,4);
    console.log("PASS Workers AI mocked auth, quota, UTC reset, rate limits, exclusive dispatch, output and redaction");
  } finally {
    globalThis.fetch=real;
    await rm(folder,{recursive:true,force:true});
  }
}
void test();
