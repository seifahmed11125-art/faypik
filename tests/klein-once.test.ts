import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import sharp from "sharp";
import { attempt } from "../scripts/klein-once";

test("isolated Klein receipt, export and fail-closed dispatch",async t=>{
  t.mock.timers.enable({apis:["Date"],now:Date.UTC(2026,11,17,10)});
  const root=await mkdtemp(join(tmpdir(),"klein-once-"));
  t.after(()=>rm(root,{recursive:true,force:true}));
  const evidence={confirmation:"--owner-workers-free-no-payment-zero-used-exclusive-no-open-holds",
    observedAt:Date.now(),used:0};
  const auth={account:"a".repeat(32),token:"b".repeat(40)};
  const bytes=await sharp({create:{width:1024,height:1024,channels:3,background:"cyan"}}).png().toBuffer();
  let calls=0;
  const run=(name:string,changes={},neurons:number|null=100)=>attempt(join(root,name),
    {...evidence,...changes},auth,"test villa",async request=>{
      calls++;
      assert.equal(request.redirect,"error");
      assert.ok(request.url.endsWith("/ai/run/@cf/black-forest-labs/flux-2-klein-4b"));
      assert.deepEqual(Object.fromEntries(await request.formData()),{prompt:"test villa",width:"1024",height:"1024"});
      if(name==="timeout") throw Error("lost response");
      return Response.json({success:true,errors:[],messages:[],result:{
        image:name==="bad"?"AAAA":bytes.toString("base64"),usage:{neurons}}});
    });
  for(const changes of [{confirmation:""},{used:1},{observedAt:Date.now()-300000},{observedAt:Date.now()+1}])
    await assert.rejects(run("reject",changes));
  assert.equal(calls,0);
  const race=await Promise.allSettled([run("race"),run("race")]);
  assert.equal(race.filter(r=>r.status==="fulfilled" && r.value.state==="validated").length,1);
  const base=join(root,"race","klein-4b-1024-v1");
  assert.deepEqual(await readFile(base+".png"),bytes);
  const receipt=JSON.parse(await readFile(base+".json","utf8"));
  assert.equal(receipt.reserved,500);
  assert.equal(receipt.reserved+receipt.withheld,8000);
  for(const name of ["bad","timeout","unknown","excess"]) {
    assert.equal((await run(name,{},name==="unknown"?null:501)).state,"review");
    await assert.rejects(run(name),{code:"EEXIST"});
  }
  assert.equal(calls,5);
});
