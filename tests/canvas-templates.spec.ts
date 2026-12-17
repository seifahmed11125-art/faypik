import { test,expect } from "@playwright/test";
import sharp from "sharp";
import { templateDesign,templateHeights } from "../lib/canvas-templates";
import { emptyBrandKit } from "../lib/brand-kit";

for(const locale of ["ar","en"] as const) for(const family of ["F1","F2","F3","F4","F5","F6"] as const) {
  test(family+" "+locale,async({page},info)=>{
    const ar=locale==="ar";
    const value=family==="F2"?(ar?"عدد الأزياء":"The Style Issue"):family==="F5"?(ar?"٥٠٪":"50%"):family==="F3"||family==="F4"?(ar?"٥٠٠ جنيه":"EGP 500"):family==="F1"?(ar?"12,500,000 جنيه":"EGP 12,500,000"):(ar?"٥٠٪":"50%");
    const label=ar?"نسبة الإنجاز":"Project completion";
    await page.route("**/*",route=>new URL(route.request().url()).hostname==="127.0.0.1"?route.continue():route.abort());
    page.on("dialog",d=>d.accept());
    await page.goto("/"+locale+"/canvas");
    const dialog=page.getByRole("dialog");
    const button=(name:string)=>page.getByRole("button",{name,exact:true});
    for(const ratio of ["1:1","4:5","9:16"] as const) {
      const h=templateHeights[ratio];
      const design=templateDesign(family,ratio,locale,emptyBrandKit,"/art/concept-0.webp",value,label);
      const safe=ratio==="1:1"?[60,60,60]:ratio==="4:5"?[60,81,95]:[71,154,192];
      const content=design.layers.filter(l=>l.kind==="text" || l.fit);
      // Measured bottle bounds inside the local perfume photo, excluding the plinth.
      const photo=design.layers[0];
      if(family==="F6") content.push({...photo,x:photo.x+photo.w*.02,y:photo.y-photo.h*.045,
        w:photo.w*.53,h:photo.h*.66});
      if(family==="F3") content.push({...photo,w:photo.h*.38,h:photo.h*.84});
      for(const [i,a] of content.entries()) {
        expect(a.x-a.w/2).toBeGreaterThanOrEqual(safe[0]);
        expect(a.x+a.w/2).toBeLessThanOrEqual(1080-safe[0]);
        expect(a.y-a.h/2).toBeGreaterThanOrEqual(safe[1]);
        expect(a.y+a.h/2).toBeLessThanOrEqual(h-safe[2]);
        for(const b of content.slice(i+1))
          expect(Math.abs(a.x-b.x)>=(a.w+b.w)/2 || Math.abs(a.y-b.y)>=(a.h+b.h)/2).toBe(true);
      }
      await button(ar?"القوالب":"Templates").press("Enter");
      await dialog.getByRole("button",{name:design.name}).click();
      await dialog.getByRole("combobox").last().selectOption(ratio);
      await dialog.getByRole("textbox").first().fill(value);
      if(family==="F5") await dialog.getByRole("textbox").last().fill(label);
      if(!ar && family==="F4" && ratio==="1:1") {
        await expect.poll(()=>dialog.locator("canvas").evaluateAll(nodes=>nodes.filter(node=>(node as HTMLCanvasElement).width===432).length)).toBe(6);
        await dialog.screenshot({path:info.outputPath("picker.png")});
      }
      await button(ar?"أنشئ التصميم":"Create design").click();
      await expect(dialog).not.toBeVisible();
      await page.locator(".ad-layers button").filter({hasText:value}).click();
      const input=page.getByRole("textbox",{name:ar?"محتوى النص":"Text content"});
      await expect(input).toHaveValue(value);
      await input.fill("مُميّز");
      await expect(input).toHaveValue("مُميّز");
      await input.fill(value);
      await expect(input).toHaveValue(value);
      if(ratio==="9:16") {
        await button(ar?"حفظ محلي":"Save locally").click();
        const saved=page.getByRole("combobox",{name:ar?"تصاميم محلية":"Local designs"});
        await expect(saved.locator("option")).toContainText([design.name]);
        await page.reload();
        await saved.selectOption({label:design.name});
        await page.locator(".ad-layers button").filter({hasText:value}).click();
        await expect(input).toHaveValue(value);
      }
      if(family==="F5") await expect(page.locator(".ad-layers button").filter({hasText:label})).toHaveCount(1);
      const [file]=await Promise.all([page.waitForEvent("download"),button(ar?"تصدير":"Export").click()]);
      const dest=info.outputPath([family,locale,ratio.replace(":","x")].join("-")+".png");
      await file.saveAs(dest);
      expect(await sharp(dest).metadata()).toMatchObject({width:1080,height:h,format:"png"});
    }
  });
}

for(const family of ["Luxury real estate","Promotional offers","Restaurant menu"]) test("Replace in "+family,async({page})=>{
  await page.goto("/en/canvas");
  const button=(name:string)=>page.getByRole("button",{name,exact:true});
  await button("Templates").click();
  await button(family).click();
  await page.getByRole("dialog").getByRole("textbox").fill(family.startsWith("Luxury")?"12,500,000 جنيه":"٥٠٪");
  await button("Create design").click();
  const image=page.locator(".ad-layers button").filter({hasText:"Image"});
  await image.click();
  await expect(button("Export")).toBeEnabled();
  const geometry=()=>page.locator(".ad-panel input[type=number]").evaluateAll(nodes=>nodes.map(n=>(n as HTMLInputElement).value));
  const pixels=async()=>{
    const [download]=await Promise.all([page.waitForEvent("download"),button("Export").click()]);
    const exported=await sharp(await download.path()).removeAlpha().raw().toBuffer();
    const preview=await page.locator(".ad-paper canvas").evaluate(node=>(node as HTMLCanvasElement).toDataURL().split(",")[1]);
    const visible=await sharp(Buffer.from(preview,"base64")).removeAlpha().raw().toBuffer();
    expect(visible.length).toBe(exported.length);
    let delta=0;
    for(let i=0;i<visible.length;i++) delta+=Math.abs(visible[i]-exported[i]);
    expect(delta/visible.length).toBeLessThan(1);
    return exported;
  };
  const original=await pixels(),frame=await geometry();
  await page.getByLabel("Replace image").setInputFiles("public/art/concept-3.webp");
  await expect(button("Undo")).toBeEnabled();
  const changed=await pixels();
  expect(!changed.equals(original)).toBe(true);
  expect(await geometry()).toEqual(frame);
  await button("Undo").click();
  expect((await pixels()).equals(original)).toBe(true);
  await button("Redo").click();
  expect((await pixels()).equals(changed)).toBe(true);
  await button("Save locally").click();
  const saved=page.getByLabel("Local designs");
  await expect(saved.locator("option")).toContainText([family]);
  await page.reload();
  await saved.selectOption({label:family});
  await image.click();
  expect((await pixels()).equals(changed)).toBe(true);
  expect(await geometry()).toEqual(frame);
});
