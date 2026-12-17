import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import { usageNeedsReview } from "../lib/server/workers-studio";
import { kleinRequest, readKlein, checkUsage, runOnce, verifyCloudflare } from "../lib/server/cloudflare";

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
    const input="وردة زرقاء";
    for(const invalid of ["","a".repeat(1801),"a\0b"])assert.throws(()=>kleinRequest(auth,invalid));
    const request=kleinRequest(auth,input);
    assert.equal(request.url,"https://api.cloudflare.com/client/v4/accounts/"+auth.account+"/ai/run/@cf/black-forest-labs/flux-2-klein-4b");
    assert.equal(request.method,"POST");
    assert.equal(request.redirect,"error");
    assert.equal(request.cache,"no-store");
    assert.match(request.headers.get("content-type")!,/^multipart\/form-data; boundary=.+/);
    assert.deepEqual([...(await request.formData()).entries()],[["prompt",input],["width","1024"],["height","1024"]]);
    const fixture=(width=1024)=>sharp({create:{width,height:1024,channels:3,background:"#763fec"}});
    const envelope=(image:unknown,neurons:unknown=123)=>({success:true,messages:[],errors:[],result:{image,usage:{neurons}}});
    const png=await fixture().png().toBuffer();
    const base64=png.toString("base64");
    for(const [mime,bytes] of [["image/png",png],["image/jpeg",await fixture().jpeg().toBuffer()],
      ["image/webp",await fixture().webp().toBuffer()]] as const){
      const output=await readKlein(Response.json(envelope(bytes.toString("base64"))));
      assert.equal(output.mime,mime);
      assert(output.bytes.equals(bytes));
      assert.equal(output.neurons,123);
    }
    for(const n of [null,-1,"124",0,501]){
      const output=await readKlein(Response.json(envelope(base64,n)));
      assert.equal(usageNeedsReview(output.neurons,500),true);
    }
    assert.equal((await readKlein(Response.json({...envelope(base64),result:{image:base64}}))).neurons,null);
    assert(!usageNeedsReview(500,500));
    const invalidResponse=async(response:Response,reason="response")=>{
      await assert.rejects(readKlein(response),{message:reason});
    };
    for(const image of [undefined,null,"%%%","a===","AAAA",base64+"\n",png.subarray(0,100).toString("base64"),
      Buffer.concat([png.subarray(0,80),png.subarray(-12)]).toString("base64"),
      (await fixture(512).png().toBuffer()).toString("base64")])
      await invalidResponse(Response.json(envelope(image)));
    for(const patch of [{success:false},{errors:[{}]},{result:null},{messages:null},{unexpected:"ignore"}])
      await invalidResponse(Response.json({...envelope(base64),...patch}));
    await invalidResponse(new Response(base64));
    await invalidResponse(new Response("bad",{headers:{"content-type":"application/json"}}));
    await invalidResponse(Response.json(envelope(base64),{headers:{"content-length":"50000000"}}));
    const headers={"content-type":"application/json"};
    await invalidResponse(new Response(new ReadableStream({start(c){c.enqueue(new Uint8Array(12_000_000));c.close();}}),{headers}));
    await invalidResponse(new Response(new ReadableStream({start(c){c.error(new DOMException("private","TimeoutError"));}}),{headers}));
    await invalidResponse(new Response(null,{status:401}),"authentication");
    await invalidResponse(Response.json({errors:[{code:3036}]},{status:429}),"quota");
    await invalidResponse(Response.json({},{status:429}),"rate_limit");
    assert.equal(posts,4); // Klein contract fixtures never enter the Schnell sender.
    console.log("PASS offline Klein multipart, exact route, bounded envelope, full image decode, errors and usage review");
    console.log("PASS Workers AI mocked auth, quota, UTC reset, rate limits, exclusive dispatch, output and redaction");
  } finally {
    globalThis.fetch=real;
    await rm(folder,{recursive:true,force:true});
  }
}
void test();
