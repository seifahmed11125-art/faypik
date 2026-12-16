import {test,expect} from "@playwright/test";
import sharp from "sharp";

test("unavailable AI has no inputs and explicitly links to ordinary resize",async({page})=>{
  const unexpected:string[]=[];
  page.on("request",r=>{if(/portrait-worker|modnet-assets|onnx|generation/.test(r.url())||r.method()!=="GET")unexpected.push(r.url())});
  await page.goto("/en/tools?model=aura-sr");
  await expect(page.locator(".tg-paused")).toContainText("Unavailable");
  await expect(page.locator("main input")).toHaveCount(0);
  await page.getByRole("link",{name:/Open Resize/}).click();
  await expect(page.locator(".iw")).toContainText("Conventional");
  await page.locator(".iw-head nav button").filter({hasText:"Compress"}).click();
  await expect(page).toHaveURL(/tool=compress/);
  await page.goBack();
  await expect(page).toHaveURL(/tool=resize/);
  expect(unexpected).toEqual([]);
});

test("compression, keyboard comparison, WebP to PNG and history stay local",async({page})=>{
  const unexpected:string[]=[];
  page.on("request",r=>{if(/portrait-worker|modnet-assets|onnx|generation/.test(r.url())||r.method()!=="GET")unexpected.push(r.url())});
  await page.goto("/en/image-tools?tool=compress");
  const input=page.locator(".iw input[type=file]");
  await input.setInputFiles({name:"bad.png",mimeType:"image/png",buffer:Buffer.from("not an image")});
  await expect(page.locator(".iw [role=alert]")).toBeVisible();
  await input.setInputFiles("public/brand/favicon.png");
  await page.getByRole("button",{name:"Compress image"}).click();
  const slider=page.getByRole("slider",{name:"Compare original"});
  await slider.press("ArrowRight");
  await expect(slider).toHaveValue("46");
  await expect(page.locator(".iw-panel")).toContainText(/% (smaller|larger)/);
  const pending=page.waitForEvent("download");
  await page.getByRole("button",{name:"Download WEBP"}).click();
  const meta=await sharp(await (await pending).path()).metadata();
  expect(meta.format).toBe("webp");
  await page.locator(".iw-next button").filter({hasText:"Convert"}).click();
  await expect(page.getByLabel("Output format")).toHaveValue("png");
  await page.getByRole("button",{name:"Convert image"}).click();
  const png=page.waitForEvent("download");
  await page.getByRole("button",{name:"Download PNG"}).click();
  expect(await sharp(await (await png).path()).metadata()).toMatchObject({format:"png",width:meta.width,height:meta.height});
  await page.goBack();
  await expect(page.getByRole("button",{name:"Compress image"})).toBeVisible();
  await page.goForward();
  await expect(page.getByRole("button",{name:"Convert image"})).toBeVisible();
  expect(new URL(page.url()).search).toBe("?tool=convert&via=local");
  await page.reload();
  await expect(page.locator(".iw [role=alert]")).toContainText("expired");
  await expect(page.locator(".iw-frame")).toHaveCount(0);
  expect(unexpected).toEqual([]);
});

test("changing verified owner invalidates history in both directions",async({page})=>{
  let owner="a".repeat(64);
  await page.route("**/api/browser-scope",r=>r.fulfill({json:{owner}}));
  await page.goto("/en/image-tools?tool=crop");
  await page.locator(".iw-sample").click();
  await page.getByRole("button",{name:"Apply crop"}).click();
  await page.locator(".iw-next button").filter({hasText:"Resize"}).click();
  await expect(page.locator(".iw-frame")).toBeVisible();
  owner="b".repeat(64);
  await page.evaluate(()=>window.dispatchEvent(new Event("focus")));
  await expect(page.locator(".iw [role=alert]")).toContainText("expired");
  await page.goBack();
  await expect(page.locator(".iw-drop")).toBeVisible();
  await page.goForward();
  await expect(page.locator(".iw [role=alert]")).toContainText("expired");
  await expect(page.locator(".iw-frame")).toHaveCount(0);
});

test("double submit starts one worker and replacement prevents stale completion",async({page})=>{
  let starts=0;
  page.on("worker",w=>{if(w.url().endsWith("portrait-worker.js"))starts++});
  await page.route("**/portrait-worker.js",r=>r.fulfill({contentType:"text/javascript",body:"self.onmessage=()=>setTimeout(()=>postMessage({error:'integrity'}),500)"}));
  await page.goto("/en/tools?model=modnet");
  await page.locator(".iw-sample").click();
  const image=page.getByAltText("Original portrait");
  await expect(image).toBeVisible();
  const original=await image.getAttribute("src");
  await page.getByRole("button",{name:"Remove background"}).evaluate((el:HTMLButtonElement)=>{el.click();el.click()});
  await expect.poll(()=>starts).toBe(1);
  await page.locator(".iw input[type=file]").setInputFiles("public/brand/favicon.png");
  await expect(image).not.toHaveAttribute("src",original!);
  await page.waitForTimeout(600);
  expect(starts).toBe(1);
  await expect(page.locator(".iw [role=alert],.iw-next")).toHaveCount(0);
  await expect(page.getByRole("button",{name:"Remove background"})).toBeEnabled();
});

test("Hub and selector label AI upscaling unavailable",async({page})=>{
  await page.goto("/en/models");
  await page.getByLabel("Availability").selectOption("unavailable");
  await expect(page.locator(".engine-wall article")).toHaveCount(1);
  const selector=page.getByRole("region",{name:"Smart model selector"});
  await selector.getByLabel("What are you making?").selectOption("upscale");
  await selector.getByRole("link",{name:"AI upscaling unavailable"}).click();
  await expect(page.locator(".tg-paused")).toContainText("Unavailable");
});

test("expired transfer asks for a new file and releases result previews",async({page})=>{
  await page.clock.install();
  await page.goto("/en/image-tools?tool=resize");
  await page.locator(".iw-sample").click();
  const original=page.getByAltText("Original image");
  await expect(original).toBeVisible();
  const before=await original.getAttribute("src");
  const released=(url:string)=>page.evaluate(u=>fetch(u).then(()=>false,()=>true),url);
  for(let i=0;i<3;i++){
    await page.getByRole("button",{name:"Resize image"}).click();
    const output=page.getByAltText("Output preview");
    await expect(output).toBeVisible();
    const url=await output.getAttribute("src");
    await page.getByRole("button",{name:"Edit original"}).click();
    expect(await released(url!)).toBe(true);
    await expect(original).toHaveAttribute("src",before!);
  }
  await page.locator(".iw-head nav button").filter({hasText:"Compress"}).click();
  await expect(page.getByRole("button",{name:"Compress image"})).toBeVisible();
  expect(await released(before!)).toBe(true);
  await page.goBack();
  await expect(page.getByRole("button",{name:"Resize image"})).toBeVisible();
  await page.clock.fastForward(301000);
  await page.goForward();
  await expect(page.locator(".iw [role=alert]")).toContainText("Choose the file again");
  await expect(page.getByRole("button",{name:"Choose image"})).toBeEnabled();
  await expect(page.locator(".iw-frame")).toHaveCount(0);
});

test("mobile RTL keeps the sticky action reachable and preview stable through export",async({page})=>{
  await page.setViewportSize({width:375,height:812});
  await page.goto("/ar/image-tools?tool=resize");
  await page.locator(".iw-sample").click();
  await expect(page.locator(".iw-frame img")).toBeVisible();
  const action=page.locator(".iw-action button");
  await expect(action).toBeEnabled();
  const preview=page.locator(".iw-stage");
  const top=()=>preview.evaluate(el=>el.getBoundingClientRect().top+scrollY);
  const y=await top();
  const reachable=()=>action.evaluate(el=>{
    const rect=el.getBoundingClientRect();
    return rect.height>=44 && rect.bottom<=innerHeight && rect.top>=0 &&
      el.contains(document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2));
  });
  await expect.poll(reachable).toBe(true);
  await action.press("Enter");
  await expect(page.locator(".iw-wipe")).toBeVisible();
  expect(Math.abs(await top()-y)).toBeLessThan(1);
  await expect.poll(reachable).toBe(true);
  await page.locator(".iw-wipe").press("ArrowRight");
  await expect(page.locator(".iw-wipe")).toHaveValue("46");
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});
