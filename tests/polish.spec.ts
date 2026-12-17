import { expect, test } from "@playwright/test";

test("six sections expose every workspace route and persist compact navigation",async({page},info)=>{
  await page.setViewportSize({width:1440,height:900});
  await page.goto("/en/explore");
  const rail=page.locator("#workspace-nav");
  const button=(name:string)=>rail.getByRole("button",{name,exact:true});
  await expect(rail.locator(".ws-item:visible")).toHaveCount(6);
  await expect(rail.getByRole("link",{name:"Home"})).toHaveAttribute("aria-current","page");
  await page.waitForLoadState("networkidle");
  await page.screenshot({style:"nextjs-portal{display:none!important}",path:info.outputPath("desktop-expanded.png")});
  for(const [section,paths] of Object.entries({
    Create:["image","video","assistant"],Edit:["image-tools","tools"],Design:["canvas","campaign","brand"],
    Explore:["library","models","prompts"],Library:["projects","saved","files","generate"]
  })){
    await button(section).click();
    await expect(rail.locator(".ws-links:visible a")).toHaveCount(paths.length);
    for(const path of paths) await expect(rail.locator(".ws-links a[href='/en/"+path+"']")).toBeVisible();
  }
  await page.getByRole("button",{name:"Collapse sidebar"}).click();
  await expect(rail).toHaveCSS("width","74px");
  await page.reload();
  await expect(page.getByRole("button",{name:"Expand sidebar"})).toBeVisible();
  await page.waitForLoadState("networkidle");
  await page.screenshot({style:"nextjs-portal{display:none!important}",path:info.outputPath("desktop-collapsed.png")});
  await button("Design").press("Enter");
  await page.keyboard.press("Tab");
  const canvas=rail.getByRole("link",{name:"Creative Canvas"});
  await expect(canvas).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(button("Design")).toBeFocused();
  await button("Design").press("Space");
  await canvas.press("Enter");
  await expect(page).toHaveURL(/\/en\/canvas$/);
  await button("Design").click();
  await expect(canvas).toHaveAttribute("aria-current","page");
  const account=page.getByRole("button",{name:"Account menu"});
  await account.click();
  await expect(canvas).toBeHidden();
  for(const path of ["account","billing","pricing","connections"])
    await expect(page.locator("#account-links a[href='/en/"+path+"']")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(account).toBeFocused();
});

for(const ar of [false,true]) test("mobile workspace "+(ar?"ar":"en"),async({page},info)=>{
  await page.setViewportSize({width:390,height:844});
  await page.addInitScript(()=>localStorage.setItem("filuma-compact-nav","1"));
  const lang=ar?"ar":"en";
  await page.goto("/"+lang+"/explore");
  await page.waitForLoadState("networkidle");
  await page.screenshot({style:"nextjs-portal{display:none!important}",path:info.outputPath("mobile-"+lang+".png")});
  const toggle=page.getByRole("button",{name:ar?"فتح القائمة":"Open menu"});
  await toggle.click();
  const drawer=page.getByRole("dialog");
  const create=drawer.getByRole("button",{name:ar?"إنشاء":"Create",exact:true});
  await create.click();
  await expect(drawer.getByRole("link",{name:ar?"استوديو الصور":"Image Studio"})).toBeVisible();
  await page.screenshot({style:"nextjs-portal{display:none!important}",path:info.outputPath("drawer-"+lang+".png"),animations:"disabled"});
  await page.keyboard.press("Escape");
  await expect(drawer).toBeVisible();
  await expect(create).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(toggle).toBeFocused();
  await page.setViewportSize({width:320,height:680});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(320);
});

test("credit display follows verified scope, hides test balances and discards obsolete reads",async({page})=>{
  let owner="a".repeat(64),environment="live";
  await page.route("**/api/browser-scope",r=>r.fulfill({json:{owner}}));
  let release!:()=>void, started!:()=>void;
  const hold=new Promise<void>(resolve=>{release=resolve;});
  const pending=new Promise<void>(resolve=>{started=resolve;});
  await page.route("**/api/billing",async r=>{
    const key=r.request().headers()["x-filuma-owner"];
    if(key==="c".repeat(64)) {started();await hold;}
    return r.fulfill({json:{ready:true,environment,balance:{available:key==="a".repeat(64)?876:key==="c".repeat(64)?999:321}}});
  });
  await page.goto("/en/explore");
  const badge=page.locator(".ws-credits");
  await expect(badge).toContainText("876");
  const change=()=>page.evaluate(()=>window.dispatchEvent(new Event("filuma:identity")));
  owner="c".repeat(64);
  await change();
  await pending;
  await expect(badge).not.toContainText("876");
  owner="b".repeat(64);
  await change();
  await expect(badge).toContainText("321");
  release();
  await expect(badge).toContainText("321");
  environment="test";
  await change();
  await expect(badge).toContainText("—");
  owner="guest";
  await change();
  await expect(badge).toHaveCount(0);
});

test("Canvas view zoom, non-destructive crop, centering and export quality", async ({page})=>{
  await page.goto("/en/canvas");
  const click=(name:string)=>page.getByRole("button",{name,exact:true}).click();
  const picker=page.waitForEvent("filechooser");
  await click("Import image");
  await (await picker).setFiles("public/art/concept-1.webp");
  const paper=page.locator(".ad-paper");
  const before=(await paper.boundingBox())!.width;
  await click("Zoom in");
  expect((await paper.boundingBox())!.width).toBeCloseTo(before*1.25,0);
  await click("Fit view");
  await click("Fill");
  await click("Crop");
  await page.getByRole("slider",{name:/Crop zoom/}).press("ArrowRight");
  await expect(page.getByRole("slider",{name:/Crop zoom/})).toHaveValue("121");
  await click("Fit");
  await click("Undo");
  await expect(page.getByRole("slider",{name:/Crop zoom/})).toHaveValue("121");
  await page.getByRole("spinbutton",{name:"X",exact:true}).fill("230");
  await click("Center horizontally");
  await expect(page.getByRole("spinbutton",{name:"X",exact:true})).toHaveValue("540");
  await page.getByLabel("Output format").selectOption("webp");
  await page.getByRole("slider",{name:/Quality/}).press("ArrowLeft");
  await expect(page.getByRole("slider",{name:/Quality/})).toHaveValue("93");
});

test("Free image tools preserve source proportions in Fit and Fill",async ({page})=>{
  await page.goto("/en/image-tools");
  const picker=page.waitForEvent("filechooser");
  await page.getByRole("button",{name:"Choose image"}).click();
  await (await picker).setFiles("public/art/concept-1.webp");
  await page.getByRole("button",{name:"Lock aspect ratio"}).click();
  await page.getByLabel("Output width").fill("400");
  await page.getByLabel("Output height").fill("200");
  await page.getByLabel("Output format").selectOption("png");
  const result=page.getByAltText("Output preview");
  const alpha=()=>result.evaluate((img:HTMLImageElement)=>{
    const c=document.createElement("canvas");c.width=400;c.height=200;
    const ctx=c.getContext("2d")!;ctx.drawImage(img,0,0);
    return ctx.getImageData(10,100,1,1).data[3];
  });
  await page.getByRole("button",{name:"Resize image"}).click();
  await expect(result).toBeVisible();
  await expect.poll(alpha).toBe(0);
  await page.getByRole("button",{name:"Edit original"}).click();
  await page.getByRole("button",{name:"Fill",exact:true}).click();
  await page.getByRole("button",{name:"Resize image"}).click();
  await expect.poll(alpha).toBe(255);
});
