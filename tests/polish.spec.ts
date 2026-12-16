import { expect, test } from "@playwright/test";

test("compact navigation persists, keeps labels and leaves the mobile drawer expanded", async ({page})=>{
  await page.goto("/en/explore");
  const rail=page.locator("#workspace-nav");
  await page.getByRole("button",{name:"Collapse sidebar"}).click();
  await expect(rail).toHaveCSS("width","74px");
  const canvas=rail.getByRole("link",{name:"Creative Canvas"});
  await rail.getByRole("link",{name:"Video Studio"}).focus();
  await page.keyboard.press("Tab");
  await expect(canvas).toBeFocused();
  await expect(canvas.locator("span")).toBeVisible();
  await canvas.press("Enter");
  await expect(page).toHaveURL(/\/en\/canvas$/);
  await page.reload();
  await expect(canvas).toHaveAttribute("aria-current","page");
  await expect(page.getByRole("button",{name:"Expand sidebar"})).toBeVisible();
  await page.setViewportSize({width:360,height:780});
  await page.getByRole("button",{name:"Open menu"}).click();
  await expect(page.getByRole("dialog").getByText("Creative Canvas")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button",{name:"Open menu"})).toBeFocused();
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
