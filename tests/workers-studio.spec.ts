import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

test("operator sends one prompt to the fixed FAST preset and downloads the private result",async({page})=>{
  const permit="b95f49af-d52b-49cb-86ba-0fc8f038aa23";
  let posts=0;
  let release!:()=>void;
  const waiting=new Promise<void>(resolve=>{release=resolve;});
  await page.route("**/api/generation/workers",async route=>{
    if (route.request().method()==="GET") return route.fulfill({json:{operator:true,quote:{id:permit,maximum:500}}});
    posts++;
    expect(route.request().postDataJSON()).toEqual({prompt:"خزف أزرق",permit});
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
    return route.fulfill({json:page.url().includes("/ar/")?{operator:true,error:"quota_unverified"}:{operator:true,quote:{id:"mock",maximum:500}}});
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
