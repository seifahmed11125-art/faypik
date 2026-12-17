import { expect, test, type Page } from "@playwright/test";

async function workspace(page:Page, url="/en/generate"){
  const state={
    owner:"a".repeat(64), models:["flux-schnell","wan-22","flux-edit"],
    quotes:0, attempts:[] as string[], accepted:new Set<string>(), fail:0, lost:false, expired:false,
    refreshFails:false, cleaned:false, reads:0, waitRead:Promise.resolve(),
    waitQuote:Promise.resolve(), waitSubmit:Promise.resolve(), consent:false,
  };
  let batch="", revision=0;
  const button=(name:string)=>page.getByRole("button",{name,exact:false}).first();
  const model=page.locator(".studio-fields select").nth(1);
  await page.route("**/api/**",async route=>{
    const req=route.request(), path=new URL(req.url()).pathname;
    const reply=(json:unknown,status=200)=>route.fulfill({json,status});
    if(path==="/api/browser-scope")return reply({owner:state.owner});
    if(path==="/api/files")return reply({id:"reference"});
    if(path!=="/api/generation")return reply({},404);
    const expiresAt=new Date(Date.now()+300000).toISOString();
    const summary={id:batch,modelId:state.consent?"flux-edit":"flux-schnell",projectId:"p"};
    if(req.method()==="GET"){
      state.reads++;
      const accepted=[...state.accepted];
      const snapshot={
        mode:"sandbox",credits:{available:100-4*accepted.length,reserved:4*accepted.length},
        projects:[{id:"p",name:"Studio"}],availableModels:state.models,
        jobs:accepted.map(id=>({id,modelId:summary.modelId,projectId:"p",state:"review",credits:4})),
        batches:batch && accepted.length<3?[{...summary,createdAt:new Date().toISOString(),
          accepted:accepted.length,recoverable:!state.cleaned,
          acceptedSlots:accepted.map(id=>parseInt(id.split("-")[1]))}]:[],
      };
      await state.waitRead;
      return state.refreshFails?reply({error:"unavailable"},503):reply(snapshot);
    }
    const data=req.postDataJSON();
    if(data.action==="quote"){
      state.quotes++;
      await state.waitQuote;
      return reply({id:"q"+state.quotes,credits:4,expiresAt});
    }
    if(data.action==="variations"){
      if(state.cleaned)return reply({error:"batch_unavailable"},409);
      state.consent=data.referenceConsent;
      if(batch!==data.batchId){batch=data.batchId;state.accepted.clear();}
      return reply({...summary,id:batch,prompt:"Morning on the coast",negativePrompt:null,modelId:state.consent?"flux-edit":"flux-schnell",ratio:"1:1",
        items:[1,2,3].map(seed=>{
          const id=batch+"-"+seed;
          const accepted=state.accepted.has(id);
          return {id:accepted||!revision?id:id+"r",seed,accepted,credits:4,expiresAt};
        })});
    }
    expect(data.action).toBe("submit");
    expect(data.idempotencyKey).toBe(data.quoteId);
    state.attempts.push(data.quoteId);
    await state.waitSubmit;
    if(state.attempts.length===state.fail){
      if(state.lost)state.accepted.add(data.quoteId);
      if(state.expired){revision++;return reply({error:"quote_expired"},409);}
      return route.abort();
    }
    state.accepted.add(data.quoteId);
    return reply({id:data.quoteId});
  });
  await page.goto(url);
  await expect(model).toBeVisible({timeout:20000});
  const prompt=page.locator('[name="prompt"]');
  const review=async()=>{
    await prompt.fill("Morning on the coast");
    const ar=url.startsWith("/ar/");
    await button(ar?"راجع عرض التكلفة":"Review quote").click();
    await button(ar?"راجع ٣ تنويعات":"Review 3 variations").click();
    await expect(button(ar?"أكّد التنويعات":"Confirm variations")).toBeEnabled();
  };
  return {state,button,model,prompt,review};
}

test("model disappears and returns, explicit selection still required",async({page})=>{
  const {state,model,button,prompt}=await workspace(page);
  await expect(model).toHaveValue("flux-schnell");
  await prompt.fill("Preserve this");
  await button("Review quote").click();
  await expect(button("Confirm and queue")).toBeVisible();
  state.models=["wan-22"];
  await button("Refresh").click();
  await expect(model).toHaveValue("");
  await expect(button("Confirm and queue")).toHaveCount(0);
  await expect(button("Review quote")).toBeDisabled();
  await expect(page.getByText(/Selected model unavailable/)).toBeVisible();
  await page.screenshot({path:test.info().outputPath("unavailable.png")});
  state.models.push("flux-schnell");
  await button("Refresh").click();
  await expect(model.locator("option")).toHaveCount(3);
  await expect(model).toHaveValue("");
  await model.selectOption("wan-22");
  await expect(prompt).toHaveValue("Preserve this");
  await expect(button("Review quote")).toBeEnabled();
});

test("explicit unavailable model in Arabic never defaults",async({page})=>{
  const {model}=await workspace(page,"/ar/generate?model=unlisted");
  await expect(model).toHaveValue("");
  await expect(page.getByText(/النموذج المحدد غير متاح/)).toBeVisible();
});

test("late quote cannot restore a previous choice",async({page})=>{
  const {model,state,prompt,button}=await workspace(page);
  let release!:()=>void;
  state.waitQuote=new Promise<void>(resolve=>{release=resolve;});
  await prompt.fill("original");
  await button("Review quote").click();
  await expect.poll(()=>state.quotes).toBe(1);
  await model.selectOption("wan-22");
  release();
  await expect(button("Review quote")).toBeEnabled();
  await expect(button("Confirm and queue")).toHaveCount(0);
});

for(const count of [1,2]) test("resume after "+count+" confirmed requests",async({page})=>{
  const {state,button,review}=await workspace(page);
  state.fail=count+1;
  state.lost=count===1;
  await review();
  await button("Confirm variations").evaluate(el=>{(el as HTMLElement).click();(el as HTMLElement).click();});

  await expect(button("Resume batch")).toBeEnabled();
  await expect(page.getByText("Accepted requests · 2/3")).toBeVisible();
  await expect(page.locator(".generation-balance")).toContainText("Available 92 · Reserved 8");
  await expect(page.locator(".generation-job")).toHaveCount(2);
  await expect(page.getByText(count===1?/server confirmed acceptance/:/last submission is unconfirmed/)).toBeVisible();
  await button("Resume batch").click();
  await expect(button("New request")).toBeEnabled();
  expect(state.attempts).toEqual(count===1?["q1-1","q1-2","q1-3"]:["q1-1","q1-2","q1-3","q1-3"]);
  expect(state.accepted.size).toBe(3);
  await button("New request").click();
  await review();
  await button("Confirm variations").click();
  await expect(button("New request")).toBeEnabled();
  expect(state.attempts.slice(-3)).toEqual(["q2-1","q2-2","q2-3"]);
});

test("reload recovers saved slots only on explicit review",async({page})=>{
  const {state,button,review}=await workspace(page);
  state.fail=2;
  state.lost=true;
  await review();
  await button("Confirm variations").click();
  await expect(button("Resume batch")).toBeEnabled();
  await page.reload();
  await button("Review saved batch").click();
  await expect(page.getByText("Accepted requests · 2/3")).toBeVisible();
  expect(state.attempts).toHaveLength(2);
  await button("Confirm variations").click();
  await expect(button("New request")).toBeEnabled();
  expect(state.attempts).toEqual(["q1-1","q1-2","q1-3"]);
});

test("expired unaccepted slots require a new confirmation",async({page})=>{
  const {state,button,review}=await workspace(page);
  state.fail=2;
  state.expired=true;
  await review();
  await button("Confirm variations").click();
  await button("Review remaining quotes").click();
  await expect(button("Confirm variations")).toBeEnabled();
  expect(state.attempts).toEqual(["q1-1","q1-2"]);
  await button("Confirm variations").click();
  await expect(button("New request")).toBeEnabled();
  expect(state.attempts).toEqual(["q1-1","q1-2","q1-2r","q1-3r"]);
});

test("reference variations carry explicit permission",async({page})=>{
  const {state,model,button,prompt}=await workspace(page);
  await model.selectOption("flux-edit");
  await prompt.fill("Light");
  await page.locator('[name="reference"]').setInputFiles({name:"input.png",mimeType:"image/png",buffer:Buffer.from("fixture")});
  await button("Review quote").click();
  expect(state.quotes).toBe(0);
  await page.locator('[name="consent"]').check();
  await button("Review quote").click();
  await button("Review 3 variations").click();
  await expect(button("Confirm variations")).toBeEnabled();
  expect(state.consent).toBe(true);
});

test("identity change stops a pending batch",async({page})=>{
  const {state,button,review,prompt}=await workspace(page);
  let release!:()=>void;
  state.waitSubmit=new Promise<void>(resolve=>{release=resolve;});
  await review();
  await button("Confirm variations").click();
  await expect.poll(()=>state.attempts.length).toBe(1);
  state.owner="b".repeat(64);
  state.models=["wan-22"];
  await page.evaluate(()=>window.dispatchEvent(new Event("focus")));
  await expect(prompt).toHaveValue("");
  release();
  await expect(button("Review quote")).toBeEnabled();
  expect(state.attempts).toEqual(["q1-1"]);
});

test("an unavailable draft model requires an explicit choice",async({page})=>{
  await page.route("**/api/**",route=>new URL(route.request().url()).pathname==="/api/browser-scope"
    ?route.fulfill({json:{owner:"guest"}}):route.fulfill({status:404,json:{}}));
  await page.goto("/en/image?model=missing&view=draft");
  const select=page.locator("#studio-model");
  await expect(select).toHaveValue("");
  const review=page.locator('button[value="review"]');
  await expect(review).toBeDisabled();
  await select.selectOption({label:"FLUX.1 Schnell"});
  await expect(review).toBeEnabled();
});

test("lost response and unavailable refresh hide stale credits until authoritative replay",async({page})=>{
  const {state,button,review}=await workspace(page);
  await review();
  const reads=state.reads;
  state.fail=2;
  state.lost=true;
  state.refreshFails=true;
  await button("Confirm variations").click();
  await expect(button("Resume batch")).toBeEnabled();
  expect(state.reads).toBe(reads+1);
  await expect(page.getByText(/last submission is unconfirmed/)).toBeVisible();
  await expect(page.getByText(/Balance and jobs may be outdated/)).toBeVisible();
  await expect(page.locator(".generation-balance strong")).toHaveCount(0);
  await expect(page.getByText(/workspace service is unavailable/)).toHaveCount(0);
  state.refreshFails=false;
  await button("Resume batch").click();
  await expect(button("New request")).toBeEnabled();
  expect(state.attempts).toEqual(["q1-1","q1-2","q1-2","q1-3"]);
  expect(state.accepted.size).toBe(3);
  await expect(page.locator(".generation-balance")).toContainText("Available 88 · Reserved 12");
});

test("cleaned slots remove recovery actions before and after reload",async({page})=>{
  const {state,button,review}=await workspace(page);
  await review();
  state.fail=2;
  state.expired=true;
  await button("Confirm variations").click();
  await expect(page.getByText(/A quote expired/)).toBeVisible();
  state.cleaned=true;
  await button("Review remaining quotes").click();
  await expect(page.getByText(/This batch can’t be recovered/)).toBeVisible();
  await expect(button("Review remaining quotes")).toHaveCount(0);
  await page.reload();
  await expect(page.getByText(/Check Recent jobs before starting another/)).toBeVisible();
  await expect(button("Review saved batch")).toHaveCount(0);
  expect(state.attempts).toEqual(["q1-1","q1-2"]);
});

test("Arabic interruption and balance recovery",async({page})=>{
  const {state,button,review}=await workspace(page,"/ar/generate");
  await review();
  state.fail=2;
  state.refreshFails=true;
  await button("أكّد التنويعات").click();
  await expect(button("استأنف المجموعة")).toBeEnabled();
  await expect(page.getByText(/لم يتأكد قبول الطلب الأخير/)).toBeVisible();
  await expect(page.getByText(/قد لا يكون الرصيد/)).toBeVisible();
  state.refreshFails=false;
  await button("تحديث").click();
  await expect(page.locator(".generation-balance strong")).toHaveCount(2);
  await expect(page.getByText(/توقف إرسال المجموعة/)).toBeVisible();
});

test("identity change discards pending recovery refresh",async({page})=>{
  const {state,button,review,model}=await workspace(page);
  await review();
  let release!:()=>void;
  const reads=state.reads;
  state.waitRead=new Promise<void>(resolve=>{release=resolve;});
  state.fail=2;
  await button("Confirm variations").click();
  await expect.poll(()=>state.reads).toBe(reads+1);
  state.owner="b".repeat(64);
  state.models=["wan-22"];
  state.accepted.clear();
  state.waitRead=Promise.resolve();
  await page.evaluate(()=>window.dispatchEvent(new Event("focus")));
  await expect(model).toHaveValue("wan-22");
  release();
  await expect(page.locator(".generation-balance")).toContainText("Available 100 · Reserved 0");
  await expect(button("Resume batch")).toHaveCount(0);
  await expect(page.locator(".generation-job")).toHaveCount(0);
  expect(state.attempts).toHaveLength(2);
});
