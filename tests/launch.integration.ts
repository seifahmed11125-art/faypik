import { processNextJob } from "../scripts/generation-worker";
import { moderate } from "../lib/server/admin";
import { finish, retryQuote } from "../lib/server/jobs";
import { workersTest } from "./workers.integration";
import { createClient } from "@supabase/supabase-js";
import assert from "node:assert/strict";
import type { Client } from "pg";
import { verifiedLogin, authLimits, captchaToken, emailAddress, fingerprint, mailbox, signupPermit, verificationLimits } from "../lib/server/account-security";
import { claimWelcome } from "../lib/server/promotions";
import { database } from "../lib/server/db";
import { balance, createProject, quote, submit, type Scope } from "../lib/server/jobs";
import { checkFunding, authorizeDispatch, checkBudget } from "../lib/server/financial-guard";
import { mode } from "../lib/server/config";
import { POST as generate } from "../app/api/generation/route";
import { POST as account } from "../app/api/account/route";
import { plans } from "../lib/pricing";
import { entitlement } from "../lib/server/entitlements";
import { browserOwner, requireAssurance } from "../lib/server/auth";

export async function securityTests(root:Client,port:number) {
  // Called only from the embedded Postgres harness. No real provider credentials or requests.
  Object.assign(process.env,{
    FAYPIK_DATABASE_URL:`postgres://runtime_login:runtime-pass@127.0.0.1:${port}/postgres`,
    FAYPIK_RISK_HMAC_KEY:crypto.randomUUID(), FAYPIK_GENERATION_MODE:"off",
    FAYPIK_SIGNUPS_CLOSED:"true", FAYPIK_SUPABASE_CAPTCHA_VERIFIED:"false",
    FAYPIK_APP_ORIGIN:"http://localhost", NEXT_PUBLIC_SUPABASE_URL:"http://127.0.0.1:1",
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"offline", FAYPIK_SENTRY_DSN:"", FAYPIK_PHONE_REVIEW:"false",
  });
  const db=database();
  const post=(action:string)=>new Request("http://localhost/api",{
    method:"POST", headers:{"content-type":"application/json"},body:JSON.stringify({action,referrer:"self"})});
  try {
    for(const value of ["a@MAILINATOR.com","a@sub.mailinator.com","a@10minutemail.com"])
      assert.throws(()=>emailAddress(value,true),{code:"signup_unavailable"});
    for(const value of ["a..b@test.com","a@a@host.com","a@test.com/","a@-test.com","a@test.com\nfoo"])
      assert.throws(()=>emailAddress(value),{code:"invalid_request"});
    assert.equal(mailbox("a.b+c@googlemail.com"),mailbox("ab@gmail.com"));
    assert.notEqual(mailbox("a+b@example.org"),mailbox("a@example.org"));
    assert.throws(()=>captchaToken("arbitrary"),{code:"configuration_required"});
    process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY="fixture";
    process.env.FAYPIK_SUPABASE_CAPTCHA_VERIFIED="true";
    assert.throws(()=>captchaToken(""),{code:"captcha_required"});
    assert.throws(()=>captchaToken("a".repeat(2049)),{code:"captcha_required"});
    let seen="";
    const mock=createClient("http://127.0.0.1:1","offline",{
      auth:{persistSession:false,autoRefreshToken:false},
      global:{fetch:async(_,init)=>{
        seen=JSON.parse(String(init?.body)).gotrue_meta_security.captcha_token;
        return Response.json({error_code:"captcha_failed",message:"verification failed"},{status:400});
      }},
    });
    await assert.rejects(verifiedLogin(mock,"test@example.org","local-only",""),{code:"captcha_required"});
    assert.equal(seen,"");
    await assert.rejects(verifiedLogin(mock,"test@example.org","local-only","rejected"),{code:"credentials_invalid"});
    assert.equal(seen,"rejected");
    assert.equal((await generate(post("submit"))).status,503);
    assert.equal((await account(post("referral"))).status,400);
    console.log("PASS offline email screening, alias separation, CAPTCHA prerequisites, disabled generation and referral rejection");

    for(const action of ["signup","login","recovery"]) {
      const max=action==="login"?15:5;
      const hits=await Promise.allSettled(Array.from({length:max+1},(_,i)=>authLimits(action,`test+${i}@gmail.com`)));
      assert.equal(hits.filter(h=>h.status==="fulfilled").length,max);
    }
    for(let i=0;i<5;i++) await verificationLimits("test-token");
    await assert.rejects(verificationLimits("test-token"),{code:"rate_limited"});
    const request=post("signup");
    await assert.rejects(signupPermit("one@example.org",request),{code:"signup_unavailable"});
    const hook=async(ticket:string)=> (await root.query("select private.check_signup($1::jsonb) as decision",[
      JSON.stringify({user:{email:"one@example.org",app_metadata:{provider:"email"},user_metadata:{signup_ticket:ticket}}})
    ])).rows[0].decision;
    assert.equal((await hook("a".repeat(64))).error.http_code,403);
    await root.query("update private.launch_gates set signup_open=true");
    process.env.FAYPIK_SIGNUPS_CLOSED="false";
    const ticket=await signupPermit("one@example.org",request);
    assert.deepEqual(await hook(ticket),{});
    assert.equal((await hook(ticket)).error.http_code,403);
    assert.equal((await hook("a".repeat(64))).error.http_code,403);
    for(let i=0;i<6;i++) await signupPermit(`shared${i}@example.org`,request,"a".repeat(32));
    assert.equal((await db`select count(*)::int as n from private.audit_events where action='registration_velocity_review'`)[0].n,1);
    await root.query("update private.launch_gates set signup_open=false");
    process.env.FAYPIK_SIGNUPS_CLOSED="true";
    console.log("PASS persistent signup/login/recovery/verification limits, closed signup, direct and replayed hook denial");

    async function owner(email:string) {
      const userId=crypto.randomUUID(), workspaceId=crypto.randomUUID();
      await root.query("insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())",[userId,email]);
      await root.query("insert into public.workspaces(id,owner_id,name) values($1,$2,'test')",[workspaceId,userId]);
      return {userId,workspaceId,email};
    }
    async function approve(user:Scope & {email:string},subject:string) {
      await root.query("insert into private.promo_approvals(user_id,subject_key,mailbox_key,expires_at) values($1,$2,$3,now()+interval '1 hour')",
        [user.userId,fingerprint("subject",subject),fingerprint("email",mailbox(user.email))]);
    }
    const a=await owner("a.b+test@gmail.com"), b=await owner("b@example.org");
    await root.query("insert into public.memberships(workspace_id,user_id,role) values($1,$2,'owner')",[b.workspaceId,b.userId]);
    const readAs=async (id:string,aal:string)=>{
      await root.query("begin");
      try {
        await root.query("set local role authenticated");
        await root.query("select set_config('request.jwt.claim.sub',$1,true),set_config('request.jwt.claims',$2,true)",[id,JSON.stringify({aal})]);
        return (await root.query("select id from public.workspaces where id=$1",[b.workspaceId])).rowCount;
      } finally {await root.query("rollback");}
    };
    assert.equal(await readAs(a.userId,"aal2"),0);
    assert.equal(await readAs(b.userId,"aal1"),1);
    const denied={code:"promotion_unavailable"};
    await assert.rejects(db`update private.launch_gates set inference_open=true`,{code:"42501"});
    await assert.rejects(db`delete from private.promo_claims`,{code:"42501"});
    await root.query("insert into private.staff(user_id,role) values($1,'admin')",[b.userId]);
    assert.equal(await readAs(b.userId,"aal1"),0);
    assert.equal(await readAs(b.userId,"aal2"),1);
    const assurance=(level:string)=>({auth:{mfa:{getAuthenticatorAssuranceLevel:async()=>({data:{currentLevel:level,nextLevel:level}})}}}) as unknown as Parameters<typeof requireAssurance>[0];
    await assert.rejects(requireAssurance(assurance("aal1"),b.userId),{code:"mfa_required"});
    await requireAssurance(assurance("aal2"),b.userId);
    await assert.rejects(claimWelcome(b),denied);
    await root.query("update private.launch_gates set promo_user_cap=40,promo_global_cap=80");
    await assert.rejects(claimWelcome(b),denied);
    await approve(a,"one");
    await approve(b,"two");
    await root.query("update auth.users set email_confirmed_at=null where id=$1",[b.userId]);
    await assert.rejects(claimWelcome(b),denied);
    assert.equal(await readAs(b.userId,"aal2"),0);
    await root.query("update auth.users set email_confirmed_at=now() where id=$1",[b.userId]);
    await root.query("update private.promo_approvals set step_up=true where user_id=$1",[b.userId]);
    await assert.rejects(claimWelcome(b),denied);
    await assert.rejects(claimWelcome({...b,workspaceId:a.workspaceId}),denied);
    await assert.rejects(claimWelcome(b),{code:"rate_limited"});
    const claims=await Promise.allSettled(Array.from({length:5},()=>claimWelcome(a)));
    assert.equal(claims.filter(r=>r.status==="fulfilled").length,1,JSON.stringify(claims.map(r=>r.status==="rejected"?r.reason.message:"ok")));
    assert.equal((await balance(a,"live")).available,40);
    await assert.rejects(checkFunding(db,a.workspaceId,40,1),{code:"insufficient_credits"});
    assert.equal((await db`select count(*)::int as n from private.generation_ledger where workspace_id=${a.workspaceId} and entry_type='grant'`)[0].n,1);
    await root.query("delete from auth.users where id=$1",[a.userId]);
    const alias=await owner("ab@gmail.com"), changed=await owner("new@example.org");
    await approve(alias,"another");
    await approve(changed,"one");
    await assert.rejects(claimWelcome(alias),denied);
    await assert.rejects(claimWelcome(changed),denied);
    const c=await owner("third@example.org"),d=await owner("fourth@example.org");
    await approve(c,"three"); await approve(d,"four");
    await root.query("update private.launch_gates set promo_user_cap=39");
    await assert.rejects(claimWelcome(c),denied);
    await root.query("update private.launch_gates set promo_user_cap=40");
    const race=await Promise.allSettled([claimWelcome(c),claimWelcome(d)]);
    assert.equal(race.filter(r=>r.status==="fulfilled").length,1);
    assert.equal((await db`select sum(credits)::integer as n from private.promo_claims`)[0].n,80);
    console.log("PASS admin MFA, verification and review gates, concurrent grants, account recreation, alias and subject replay, caps, runtime isolation");

    await workersTest(root,b,c);
    const project=await createProject(b,"local");
    const draft={projectId:project.id,modelId:"flux-schnell",ratio:"1:1",prompt:"fixture"};
    Object.assign(process.env,{FAYPIK_LIVE_APPROVED:"true",FAYPIK_LIVE_USER_IDS:b.userId,
      FAYPIK_GENERATION_MODE:"live",FAL_KEY:"not-a-real-key",FAYPIK_GENERATION_KILL_SWITCH:"true",
      FAYPIK_PROVIDER_DISPATCH_PAUSED:"false",FAYPIK_LIVE_DAILY_MAX_MICROUSD:"3000",
      FAYPIK_LIVE_MONTHLY_MAX_MICROUSD:"3000",FAYPIK_LIVE_USER_DAILY_MAX_MICROUSD:"3000"});
    assert.equal(mode(),null);
    process.env.FAYPIK_GENERATION_KILL_SWITCH="false";
    await assert.rejects(quote(b,"live",draft),{code:"generation_disabled"});
    await root.query("update private.launch_gates set inference_open=true");
    await db`insert into private.generation_prices(model_id,credits,maximum_microusd,enabled) values ('flux-schnell',5,3000,true)`;
    await assert.rejects(quote({...b,workspaceId:c.workspaceId},"live",draft),{code:"generation_disabled"});
    const offer=await quote(b,"live",draft);
    await db`update private.generation_accounts set available=10 where workspace_id=${b.workspaceId}`;
    assert.notEqual(browserOwner(b.userId,b.workspaceId),browserOwner(c.userId,b.workspaceId));
    assert.notEqual(browserOwner(b.userId,b.workspaceId),browserOwner(b.userId,c.workspaceId));
    const payload={quoteId:offer.id,idempotencyKey:crypto.randomUUID()};
    await assert.rejects(submit(b,"live",payload),{code:"insufficient_credits"});
    // Fabricated paid records in the disposable database only. Never contact a gateway.
    const offerRow=await root.query(`insert into private.billing_offers(environment,kind,name,amount_minor,currency,credits,payment_method_id)
      values('live','credits','fixture',100,'USD',10,1) returning id`);
    const order=await root.query(`insert into private.billing_orders(workspace_id,offer_id,environment,kind,status,
      amount_minor,currency,credits,payment_method_id,consent_version)
      values($1,$2,'live','credits','paid',100,'USD',10,1,'fixture') returning id`,[b.workspaceId,offerRow.rows[0].id]);
    await root.query(`insert into private.billing_transactions(environment,provider_transaction_id,workspace_id,order_id,
      amount_minor,currency,status,occurred_at) values('live','123',$1,$2,100,'USD','paid',now())`,[b.workspaceId,order.rows[0].id]);
    await db`insert into private.generation_ledger(workspace_id,mode,entry_type,delta_available,delta_reserved,grant_reference)
      values(${b.workspaceId},'live','grant',10,0,'paymob:123')`;
    // Exercise the actual subscription lookup and quote path. No submission or provider dispatch.
    await root.query(`insert into private.billing_subscriptions
      (workspace_id,order_id,environment,provider_subscription_id,provider_initial_transaction_id,plan_id,state,paid_through)
      values($1,$2,'live','parity','parity','lite','active',now()+interval '1 day')`,[b.workspaceId,order.rows[0].id]);
    for(const plan of plans.filter(p=>p.usd)){
      await root.query("update private.billing_subscriptions set plan_id=$1 where order_id=$2",[plan.id,order.rows[0].id]);
      const active=await entitlement(b.workspaceId);
      assert.deepEqual([active.id,active.daily_jobs,active.active_jobs],[plan.id,plan.dailyJobs,plan.parallel]);
      const priced=await quote(b,"live",{...draft,ratio:"16:9",seed:42});
      assert.equal(priced.credits,offer.credits);
    }
    await root.query("delete from private.billing_subscriptions where order_id=$1",[order.rows[0].id]);
    assert.equal((await entitlement(b.workspaceId)).id,"free");
    console.log("PASS shared approved quote and distinct paid job limits across four subscriptions");
    delete process.env.FAYPIK_LIVE_USER_MONTHLY_MAX_MICROUSD;
    await assert.rejects(submit(b,"live",payload),{code:"pricing_unavailable"});
    process.env.FAYPIK_LIVE_USER_MONTHLY_MAX_MICROUSD="3000";
    for(const key of ["DAILY","MONTHLY","USER_DAILY","USER_MONTHLY"]) {
      const name="FAYPIK_LIVE_"+key+"_MAX_MICROUSD";
      process.env[name]="2999";
      await assert.rejects(submit(b,"live",payload),{code:"provider_budget_reached"});
      process.env[name]="3000";
    }
    // The only remaining global slot must serialize even across separate workspace locks.
    const peer=await owner("budget-peer@example.org");
    process.env.FAYPIK_LIVE_USER_IDS=b.userId+","+peer.userId;
    const peerProject=await createProject(peer,"peer");
    const peerOffer=await quote(peer,"live",{...draft,projectId:peerProject.id});
    const peerOrder=await root.query(`insert into private.billing_orders(workspace_id,offer_id,environment,kind,status,
      amount_minor,currency,credits,payment_method_id,consent_version)
      values($1,$2,'live','credits','paid',100,'USD',10,1,'fixture') returning id`,[peer.workspaceId,offerRow.rows[0].id]);
    await root.query(`insert into private.billing_transactions(environment,provider_transaction_id,workspace_id,order_id,
      amount_minor,currency,status,occurred_at) values('live','124',$1,$2,100,'USD','paid',now())`,[peer.workspaceId,peerOrder.rows[0].id]);
    await db`insert into private.generation_ledger(workspace_id,mode,entry_type,delta_available,delta_reserved,grant_reference)
      values(${peer.workspaceId},'live','grant',10,0,'paymob:124')`;
    await db`update private.generation_accounts set available=10 where workspace_id=${peer.workspaceId} and mode='live'`;
    const bidders=[b,peer];
    const bids=[payload,{quoteId:peerOffer.id,idempotencyKey:crypto.randomUUID()}];
    const attempts=await Promise.allSettled(bidders.map((user,i)=>submit(user,"live",bids[i])));
    const winner=attempts.findIndex(r=>r.status==="fulfilled");
    assert.notEqual(winner,-1);
    const lost=attempts[1-winner];
    assert(lost.status==="rejected" && lost.reason.code==="provider_budget_reached");
    const again=await submit(bidders[winner],"live",bids[winner]);
    const won=attempts[winner];
    assert(won.status==="fulfilled" && won.value.id===again.id);
    const cancel={scope:bidders[winner],mode:"live" as const};
    assert.equal(await finish(again.id,"canceled",cancel),true);
    assert.equal(await finish(again.id,"canceled",cancel),false);
    assert.equal((await balance(bidders[winner],"live")).available,10);
    const fresh=await quote(b,"live",draft);
    const freshRequest={quoteId:fresh.id,idempotencyKey:crypto.randomUUID()};
    const jobs=await Promise.all([submit(b,"live",freshRequest),submit(b,"live",freshRequest)]);
    const job=jobs[0];
    assert.equal(jobs[1].id,job.id);
    assert.equal((await balance(b,"live")).reserved,5);
    const next=await quote(b,"live",draft);
    await assert.rejects(submit(b,"live",{quoteId:next.id,idempotencyKey:crypto.randomUUID()}),{code:"job_limit"});
    // Simulate an accepted POST whose response never reaches the worker.
    const originalFetch=globalThis.fetch;
    const posts:{url:string;method?:string;body:string}[]=[];
    globalThis.fetch=async(url,init)=>{
      posts.push({url:String(url),method:init?.method,body:String(init?.body)});
      throw new Error("mock_disconnect");
    };
    try {
      assert(await processNextJob("live"));
      assert.equal(await processNextJob("live"),false);
      assert.equal(posts.length,1);
      assert.equal(posts[0].url,"https://queue.fal.run/fal-ai/flux/schnell");
      assert.equal(posts[0].method,"POST");
      assert.deepEqual(JSON.parse(posts[0].body).image_size,{width:768,height:768});
    } finally {globalThis.fetch=originalFetch;}
    const [ambiguous]=await db`select state,dispatch_authorized_at from private.generation_jobs where id=${job.id}`;
    assert(ambiguous.dispatch_authorized_at && ambiguous.state==="review");
    assert.equal(await finish(job.id,"canceled",{scope:b,mode:"live"}),false);
    const extra=(amount:number)=>db.begin(tx=>checkBudget(tx,b.workspaceId,amount));
    const blocked={code:"provider_budget_reached"};
    await assert.rejects(extra(1),blocked);
    process.env.FAYPIK_LIVE_DAILY_MAX_MICROUSD="6000";
    process.env.FAYPIK_LIVE_MONTHLY_MAX_MICROUSD="6000";
    await assert.rejects(extra(1),blocked);
    await db.begin(tx=>checkBudget(tx,peer.workspaceId,3000));
    process.env.FAYPIK_LIVE_DAILY_MAX_MICROUSD="3000";
    process.env.FAYPIK_LIVE_MONTHLY_MAX_MICROUSD="3000";
    // Older/imported cancellations can have been sent, with or without a request ID.
    await db`update private.generation_jobs set state='canceled',finished_at=now()-interval '40 days' where id=${job.id}`;
    await assert.rejects(extra(1),blocked);
    await assert.rejects(retryQuote(b,"live",job.id),{code:"retry_unavailable"});
    const ref=crypto.randomUUID();
    await db`update private.generation_jobs set provider_request_id=${ref} where id=${job.id}`;
    const verify=(actor:string,cost:number)=>moderate(actor,{action:"verify-cost",id:job.id,providerRequestId:ref,actualMicrousd:cost});
    await root.query("insert into private.staff(user_id,role) values($1,'admin')",[peer.userId]);
    await verify(b.userId,3400);
    await assert.rejects(extra(0),blocked);
    await verify(peer.userId,3400);
    await assert.rejects(extra(0),blocked);
    await verify(b.userId,0);
    await verify(b.userId,0);
    await assert.rejects(extra(0),blocked);
    await verify(peer.userId,0);
    await extra(3000);
    assert.equal((await retryQuote(b,"live",job.id)).credits,offer.credits);
    console.log("PASS concurrent global cap, duplicate reserve, cancellation, ambiguous POST, rollover and independent zero-cost confirmation");

    const lastOffer=await quote(peer,"live",{...draft,projectId:peerProject.id});
    const last=await submit(peer,"live",{quoteId:lastOffer.id,idempotencyKey:crypto.randomUUID()});
    const lease=crypto.randomUUID();
    await db`update private.generation_jobs set state='submitting',lease_token=${lease},lease_until=now()+interval '1 minute' where id=${last.id}`;
    const dispatch=()=>authorizeDispatch(last.id,lease,"flux-schnell","1:1");
    await root.query("update private.launch_gates set inference_open=false");
    await assert.rejects(dispatch(),{code:"generation_disabled"});
    await root.query("update private.launch_gates set inference_open=true");
    await assert.rejects(authorizeDispatch(last.id,lease,"wan-22","16:9"),{code:"generation_disabled"});
    const dispatchClaims=await Promise.allSettled([dispatch(),dispatch()]);
    assert.equal(dispatchClaims.filter(r=>r.status==="fulfilled").length,1);
    assert.equal(await finish(last.id,"canceled",{lease}),false);
    await root.query("update private.billing_transactions set status='reversed' where order_id=$1",[order.rows[0].id]);
    await assert.rejects(checkFunding(db,b.workspaceId,5,0),{code:"insufficient_credits"});
    assert.equal((await db`select count(*)::int as n from private.generation_ledger where grant_reference like 'referral:%'`)[0].n,0);
    console.log("PASS mock reservations only, workspace ownership, global/account budgets, missing caps, concurrency and dispatch kill switch");
  } finally {
    process.env.FAYPIK_GENERATION_MODE="off";
    await db.end({timeout:2});
  }
}
