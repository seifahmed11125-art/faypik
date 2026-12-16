import { test,expect } from "@playwright/test";
import { existsSync } from "node:fs";
import sharp from "sharp";

const url="/en/tools?model=modnet";
const photo=async()=>({name:"local.jpg",mimeType:"image/jpeg",buffer:await sharp("public/art/concept-1.webp").resize(762,720).jpeg().toBuffer()});

test("real WASM portrait stays local, preserves alpha and size, and opens in scoped Canvas",async({page,context,baseURL})=>{
  test.skip(!existsSync("public/modnet-assets/model.onnx"),"Run node scripts/setup-modnet.mjs for real inference");
  const loads:string[]=[],violations:string[]=[];
  await context.route("**/*",route=>{
    const r=route.request();
    if(!r.url().startsWith(baseURL+"/") || r.method()!=="GET"){
      violations.push(r.method()+" "+new URL(r.url()).pathname);
      return route.abort();
    }
    if(/portrait-worker|modnet-assets/.test(r.url())) loads.push(r.url());
    return route.continue();
  });
  await page.goto(url);
  await page.locator(".portrait input[type=file]").setInputFiles(await photo());
  await expect(page.getByAltText("Original portrait")).toBeVisible();
  expect(loads).toEqual([]);
  await page.getByRole("button",{name:"Remove background"}).click();
  await expect(page.getByAltText("Transparent cutout")).toBeVisible({timeout:30000});
  expect(loads.some(s=>s.endsWith("/model.onnx"))).toBe(true);
  await page.getByRole("slider").fill("50");
  await page.getByRole("button",{name:"White background"}).click();
  const next=page.waitForEvent("download");
  await page.getByRole("button",{name:"Download PNG"}).click();
  const file=await next;
  expect(file.suggestedFilename()).toBe("portrait.png");
  const png=sharp(await file.path());
  expect(await png.metadata()).toMatchObject({format:"png",width:762,height:720,hasAlpha:true});
  const alpha=await png.extractChannel(3).raw().toBuffer();
  expect(alpha.filter(x=>x<10).length).toBeGreaterThan(20000);
  expect(alpha.filter(x=>x>245).length).toBeGreaterThan(200000);
  expect(alpha.filter(x=>x>30 && x<220).length).toBeGreaterThan(500);
  expect(await page.evaluate(async()=>Promise.all((await caches.keys()).filter(k=>k.startsWith("filuma-modnet")).map(async k=>(await (await caches.open(k)).keys()).map(r=>new URL(r.url).pathname))))).toEqual([["/modnet-assets/model.onnx"]]);
  await page.getByRole("button",{name:"Save to Creative Canvas"}).click();
  await expect(page.getByLabel("Design name")).toHaveValue("Portrait cutout");
  expect(violations).toEqual([]);
});

test("aborting or changing account discards the running worker and blob URL",async({page})=>{
  let owner="a".repeat(64);
  await page.route("**/api/browser-scope",r=>r.fulfill({json:{owner}}));
  await page.route("**/portrait-worker.js",r=>r.fulfill({contentType:"text/javascript",body:"self.onmessage=()=>{}"}));
  await page.goto(url);
  for(const cancel of [true,false]){
    await page.locator(".portrait input[type=file]").setInputFiles(await photo());
    const original=page.getByAltText("Original portrait");
    await expect(original).toBeVisible();
    const blob=await original.getAttribute("src");
    await page.getByRole("button",{name:"Remove background"}).click();
    await expect(page.getByRole("button",{name:"Cancel"})).toBeVisible();
    if(cancel){
      await page.getByRole("button",{name:"Cancel"}).click();
      await expect(original).toHaveAttribute("src",blob!);
      await page.getByRole("button",{name:"Remove background"}).click();
      await page.getByRole("button",{name:"Cancel"}).click();
      await page.getByRole("button",{name:"Clear",exact:true}).click();
    }
    else {
      owner="b".repeat(64);
      await page.evaluate(()=>window.dispatchEvent(new Event("focus")));
    }
    await expect(original).toHaveCount(0);
    await expect(page.getByRole("button",{name:"Remove background"})).toHaveCount(0);
    expect(await page.evaluate(u=>fetch(u!).then(()=>true,()=>false),blob)).toBe(false);
  }
});

test("mobile RTL drag-and-drop, invalid dimensions and corrupt model fail closed",async({page})=>{
  test.skip(!existsSync("public/modnet-assets/model.onnx"),"Requires local runtime");
  await page.setViewportSize({width:375,height:790});
  await page.route("**/modnet-assets/model.onnx",r=>r.fulfill({body:"corrupt"}));
  await page.goto("/ar/tools?model=modnet");
  const header=Buffer.alloc(24);
  header.write("89504e470d0a1a0a0000000d49484452ffffffffffffffff","hex");
  await page.locator(".portrait input[type=file]").setInputFiles({name:"large.png",mimeType:"image/png",buffer:header});
  await expect(page.locator(".portrait [role=alert]")).toBeVisible();
  await page.locator(".portrait-stage").evaluate((el,bytes)=>{
    const dataTransfer=new DataTransfer();
    dataTransfer.items.add(new File([Uint8Array.from(atob(bytes),c=>c.charCodeAt(0))],"photo.jpg",{type:"image/jpeg"}));
    el.dispatchEvent(new DragEvent("drop",{bubbles:true,dataTransfer}));
  },(await photo()).buffer.toString("base64"));
  await page.getByRole("button",{name:"إزالة الخلفية",exact:true}).click();
  await expect(page.locator(".portrait [role=alert]")).toContainText("سلامة",{timeout:12000});
  await expect(page.locator(".portrait-frame img")).toHaveCount(1);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});
