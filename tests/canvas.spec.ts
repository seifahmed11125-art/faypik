import { expect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";

async function verifyDownload(page:Page, name:string, format:string, width:number, height:number) {
  const pending=page.waitForEvent("download");
  await page.getByRole("button",{name,exact:true}).click();
  const file=await pending;
  expect(file.suggestedFilename()).toMatch(new RegExp("\\."+format+"$"));
  const bytes=await readFile(await file.path());
  const decoded=await page.evaluate(async data=>{
    const blob=new Blob([Uint8Array.from(atob(data),c=>c.charCodeAt(0))]);
    const bitmap=await createImageBitmap(blob);
    return [bitmap.width,bitmap.height];
  },bytes.toString("base64"));
  expect(decoded).toEqual([width,height]);
  const header=bytes.subarray(0,12);
  if(format==="jpeg") expect(header.readUInt16BE(0)).toBe(0xffd8);
  else expect(header.toString("ascii")).toContain(format==="webp"?"WEBP":"PNG");
}

test("Canvas edits local layers, moves, restores RTL text and encodes all formats", async ({page})=>{
  const uploads:string[]=[];
  page.on("request", r=>{if(r.method()==="POST" && r.url().includes("/api/")) uploads.push(r.url());});
  await page.goto("/en/canvas");
  const button=(name:string)=>page.getByRole("button",{name,exact:true});
  await page.getByLabel("Design name").fill("Evening");
  await page.getByLabel("Import image").setInputFiles("public/art/concept-3.webp");
  const layers=page.locator(".ad-layers button");
  await expect(layers).toHaveCount(1);
  await button("Rectangle").click();
  await button("Text").click();
  const input=page.getByLabel("Text content");
  await input.fill("لقاء في الصحراء");
  await expect(input).toHaveAttribute("dir","auto");
  await button("Right").click();
  const rect=(await page.locator(".ad-paper").boundingBox())!;
  const x=rect.x+rect.width/2,y=rect.y+rect.height/2;
  await page.mouse.move(x,y);
  await page.mouse.down();
  await page.mouse.move(x+40,y+15,{steps:4});
  await page.mouse.up();
  const pos=page.getByRole("spinbutton",{name:"X",exact:true});
  await expect.poll(async()=>Number(await pos.inputValue())).toBeGreaterThan(540);
  await button("Undo").click();
  await expect(pos).toHaveValue("540");
  await button("Redo").click();
  await page.getByLabel("Rotation").fill("15");
  await button("Move down").click();
  await expect(layers.nth(1)).toContainText("لقاء");
  await button("Delete").click();
  await expect(layers).toHaveCount(2);
  await button("Undo").click();
  await page.getByRole("spinbutton",{name:"Width",exact:true}).fill("640");
  await page.getByRole("spinbutton",{name:"Height",exact:true}).fill("480");
  await button("Apply").click();
  await button("Save locally").click();
  await expect(page.getByRole("status")).toContainText("Saved");
  await page.reload();
  await page.getByLabel("Local designs").selectOption({label:"Evening"});
  await expect(layers).toHaveCount(3);
  await layers.nth(1).click();
  await expect(input).toHaveValue("لقاء في الصحراء");
  await expect(page.getByLabel("Rotation")).toHaveValue("15");
  for(const format of ["png","jpeg","webp"]){
    await page.getByLabel("Output format").selectOption(format);
    await verifyDownload(page,"Export",format,640,480);
  }
  page.once("dialog", dialog=>void dialog.accept());
  await button("Delete local copy").click();
  await expect(page.getByRole("status")).toHaveText("Local copy removed.");
  await expect(page.locator(".ad-layers button")).toHaveCount(3);
  expect(uploads).toEqual([]);
});

test("Campaign transfers logo, artwork, headline and precise LinkedIn dimensions", async ({page})=>{
  await page.goto("/en/brand");
  await page.getByLabel("Brand name").fill("Nile House");
  await page.getByLabel("Audience").fill("Creators");
  await page.getByLabel("Upload logo").setInputFiles("public/art/concept-2.webp");
  await expect(page.getByAltText("Brand logo").first()).toBeVisible();
  await page.getByRole("button",{name:"Save & start campaign"}).click();
  await page.getByLabel("Brief").fill("Dawn");
  await page.getByLabel(/LinkedIn/).check();
  await page.getByRole("button",{name:"Build campaign"}).click();
  const item=page.locator(".campaign-card").filter({hasText:"LinkedIn"}).first();
  await item.getByLabel("Headline").fill("Morning light");
  await item.getByRole("button",{name:"Open in Canvas"}).click();
  await expect(page).toHaveURL(/canvas\?design=/);
  await expect(page.locator(".ad-layers button")).toHaveCount(5);
  await expect(page.locator(".ad-layers")).toContainText("Morning light");
  await expect(page.locator(".ad-layers")).toContainText("Nile House");
  await expect(page.locator(".ad-layers button").filter({hasText:"Image"})).toHaveCount(2);
  await verifyDownload(page,"Export","png",1200,627);
});

test("Free tools crop, resize and download locally",async ({page})=>{
  await page.goto("/en/image-tools?tool=crop");
  const picker=page.waitForEvent("filechooser");
  await page.getByRole("button",{name:"Choose image"}).click();
  await (await picker).setFiles("public/art/concept-1.webp");
  await expect(page.locator(".iw-crop")).toBeVisible();
  await page.getByText("Exact crop coordinates").click();
  await page.getByLabel("Crop width").fill("300");
  await page.getByLabel("Crop height").fill("200");
  await page.getByRole("button",{name:"Apply crop"}).click();
  await page.locator(".iw-next button").filter({hasText:"Resize"}).click();
  await page.getByLabel("Output width").fill("150");
  await expect(page.getByLabel("Output height")).toHaveValue("100");
  await page.getByLabel("Output format").selectOption("jpeg");
  await page.getByRole("slider").press("ArrowLeft");
  await page.getByRole("button",{name:"Resize image"}).click();
  await expect(page.locator(".iw-status")).toContainText("150 × 100");
  await verifyDownload(page,"Download JPEG","jpeg",150,100);
});

test("Studio reference opens on Canvas and Arabic mobile tools fit",async ({page})=>{
  await page.goto("/en/image");
  await page.getByLabel("Reference image").setInputFiles("public/art/concept-1.webp");
  await expect(page.getByAltText("Local reference")).toBeVisible();
  await page.getByRole("button",{name:"Save still to Canvas"}).click();
  await expect(page.locator(".ad-layers button")).toHaveCount(1);
  await page.setViewportSize({width:360,height:780});
  for(const path of ["canvas","image-tools"]){
    await page.goto("/ar/"+path);
    if(path==="canvas") await page.getByRole("button",{name:"نص",exact:true}).click();
    await expect(page.locator(path==="canvas"?".artdesk":".iw")).toHaveCSS("direction","rtl");
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(360);
  }
});
