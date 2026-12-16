import { readFile } from "node:fs/promises";
import { KLEIN,SCHNELL } from "../lib/workers-presets";
import { expect, test } from "@playwright/test";

test("operator sends one prompt to the fixed FAST preset and downloads the private result",async({page})=>{
  const permit="b95f49af-d52b-49cb-86ba-0fc8f038aa23";
  let posts=0;
  let release!:()=>void;
  const waiting=new Promise<void>(resolve=>{release=resolve;});
  await page.route("**/api/generation/workers",async route=>{
    if (route.request().method()==="GET") return route.fulfill({json:{operator:true,preset:SCHNELL,quote:{preset:SCHNELL,id:permit,maximum:500}}});
    posts++;
    expect(route.request().postDataJSON()).toEqual({preset:SCHNELL,prompt:"خزف أزرق",permit});
    await waiting;
    await route.fulfill({status:201,json:{asset:"fixture",elapsedMs:200,neurons:123,review:false}});
  });
  const fixture=await readFile("public/art/concept-0.webp");
  await page.route("**/api/files/fixture",route=>route.fulfill({
    headers:{"Content-Disposition":"attachment; filename=fixture.webp"},contentType:"image/webp",body:fixture
  }));
  await page.goto("/en/image");
  const panel=page.getByRole("region",{name:"Cloudflare Workers AI"});
  const button=panel.getByRole("button");
  await expect(panel).toContainText("FAST · FLUX.1 Schnell");
  await expect(button).toBeDisabled();
  await page.getByRole("textbox",{name:"Prompt",exact:true}).fill("خزف أزرق");
  await page.getByRole("button",{name:"9:16",exact:true}).click();
  await expect(button).toBeDisabled();
  await page.getByRole("button",{name:"1:1",exact:true}).click();
  await button.click();
  await expect(panel.getByRole("progressbar")).toBeVisible();
  await expect(button).toBeDisabled();
  release();
  await expect(panel.getByRole("img")).toBeVisible();
  await expect(panel.getByRole("link",{name:"Download JPEG"})).toHaveAttribute("href","/api/files/fixture");
  const download=page.waitForEvent("download");
  await panel.getByRole("link",{name:"Download JPEG"}).click();
  const file=await download;
  expect(await file.failure()).toBeNull();
  expect((await readFile(await file.path())).equals(fixture)).toBe(true);
  expect(posts).toBe(1);
});

test("operator unavailable quota stays closed in Arabic and provider errors never retry",async({page})=>{
  let posts=0;
  await page.route("**/api/generation/workers",route=>{
    if (route.request().method()==="POST") {
      posts++;
      return route.fulfill({status:503,json:{error:"quota_exhausted"}});
    }
    return route.fulfill({json:page.url().includes("/ar/")?{operator:true,preset:SCHNELL,error:"quota_unverified"}:{operator:true,preset:SCHNELL,quote:{preset:SCHNELL,id:"mock",maximum:500}}});
  });
  await page.setViewportSize({width:375,height:812});
  await page.goto("/ar/image");
  const panel=page.getByRole("region",{name:"Cloudflare Workers AI"});
  await expect(panel.getByRole("alert")).toContainText("الحصة");
  await expect(panel.getByRole("button")).toHaveCount(0);
  await page.goto("/en/image");
  await page.getByRole("textbox",{name:"Prompt",exact:true}).fill("Blue vase");
  await panel.getByRole("button").click();
  await expect(panel.getByRole("alert")).toContainText("exhausted");
  await expect(panel.getByRole("button")).toHaveCount(0);
  expect(posts).toBe(1);
});

test("Klein never inherits a Schnell permit or a delayed submission",async({page})=>{
  let posts=0, release!:()=>void;
  const delayed=new Promise<void>(resolve=>{release=resolve;});
  await page.route("**/api/generation/workers**",async route=>{
    if(route.request().method()==="POST"){
      posts++;
      await delayed;
      return route.fulfill({json:{asset:"obsolete",elapsedMs:1,neurons:123}});
    }
    const preset=new URL(route.request().url()).searchParams.get("preset")??SCHNELL;
    return route.fulfill({json:{operator:true,preset,quote:{preset:SCHNELL,id:"fixture",maximum:500}}});
  });
  await page.goto("/en/image");
  const panel=page.getByRole("region",{name:"Cloudflare Workers AI"});
  const prompt=page.getByRole("textbox",{name:"Prompt",exact:true});
  await prompt.fill("A blue vase");
  await panel.getByRole("button").evaluate(el=>{(el as HTMLElement).click();(el as HTMLElement).click();});
  await expect.poll(()=>posts).toBe(1);
  await panel.getByRole("combobox").selectOption(KLEIN);
  release();
  await expect(panel).toContainText("Execution disabled");
  await expect(panel.getByRole("button")).toHaveCount(0);
  await expect(prompt).toHaveValue("A blue vase");
  await panel.getByRole("combobox").selectOption(SCHNELL);
  await expect(panel).toContainText("Already attempted");
  await expect(panel.getByRole("img")).toHaveCount(0);
  expect(posts).toBe(1);
});

test("Arabic mobile Klein and account switch discard obsolete authorization",async({page})=>{
  let owner="a".repeat(64),release!:()=>void,waiting=false;
  const delayed=new Promise<void>(resolve=>{release=resolve;});
  await page.route("**/api/browser-scope",route=>route.fulfill({json:{owner}}));
  await page.route("**/api/generation/workers**",async route=>{
    if(owner.startsWith("b"))return route.fulfill({json:{operator:false}});
    if(route.request().url().includes(KLEIN))
      return route.fulfill({json:{operator:true,preset:KLEIN,error:"quota_unverified"}});
    if(waiting)await delayed;
    return route.fulfill({json:{operator:true,preset:SCHNELL,error:"quota_unverified"}});
  });
  await page.setViewportSize({width:375,height:812});
  await page.goto("/ar/image");
  const panel=page.getByRole("region",{name:"Cloudflare Workers AI"});
  await panel.getByRole("combobox").selectOption(KLEIN);
  await expect(panel).toContainText("التشغيل معطّل");
  await expect(panel.getByRole("button")).toHaveCount(0);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  waiting=true;
  await panel.getByRole("combobox").selectOption(SCHNELL);
  owner="b".repeat(64);
  await page.evaluate(()=>window.dispatchEvent(new Event("focus")));
  await expect(panel).toHaveCount(0);
  release();
  await expect(page.locator("#studio-model")).toBeVisible();
  await expect(panel).toHaveCount(0);
});
