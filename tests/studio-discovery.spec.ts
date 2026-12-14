import { test, expect } from "@playwright/test";
import { allModels } from "../lib/models";

test("model discovery separates draft presets from estimates and planned integrations",async({page})=>{
  const names=allModels.map(m=>m.name.toLowerCase().replace(/[^a-z0-9]/g,""));
  expect(new Set(names).size).toBe(names.length);
  await page.goto("/en/image");
  const browse=page.getByRole("button",{name:"Browse models"});
  await browse.click();
  const library=page.getByRole("dialog",{name:"Model library"});
  const query=library.getByRole("searchbox");
  await library.getByRole("button",{name:"Drafts",exact:true}).click();
  await expect(library.locator(".studio-results button:disabled")).toHaveCount(0);
  await library.getByRole("button",{name:"All",exact:true}).click();
  await query.fill("imagineart 2.0");
  await expect(library.getByRole("button",{name:/ImagineArt 2.0/})).toBeDisabled();
  await query.fill("restyle");
  await library.getByRole("button",{name:/FLUX.1 Dev/}).click();
  await expect(page.getByLabel("Model",{exact:true})).toHaveValue("FLUX.1 Dev");
  await browse.click();
  await query.fill("Recraft V4.1 Vector");
  await library.getByRole("button",{name:/Recraft V4.1 Vector/}).click();
  await library.getByLabel("Quality").selectOption("Pro");
  await expect(library.locator("output")).toContainText("129 credits");
  await page.keyboard.press("Escape");
  await expect(page.getByLabel("Model",{exact:true})).toHaveValue("FLUX.1 Dev");
  await page.locator(".studio-starters button").first().click();
  await expect(page.getByLabel("Prompt",{exact:true})).toHaveValue(/fashion portrait/);
  await page.getByRole("button",{name:"Focus view"}).click();
  await expect(page.locator(".creative-board")).toHaveAttribute("data-focus","true");
  await page.keyboard.press("Escape");
  await expect(page.locator(".creative-board")).toHaveAttribute("data-focus","false");
});

test("Wan draft and planned video controls quote only supported options",async({page})=>{
  const writes:string[]=[];
  page.on("request",r=>{if(r.method()==="POST"&&!r.url().endsWith("/api/estimates")) writes.push(r.url());});
  await page.goto("/en/video");
  await page.getByLabel("Resolution").selectOption("720p");
  await page.getByLabel("Duration").selectOption("8");
  await expect(page.locator(".creative-total strong")).toHaveText("275 credits");
  await page.getByRole("button",{name:"Local pan preview"}).click();
  await expect(page.locator(".creative-frame")).toHaveAttribute("data-playing","true");
  await page.getByRole("button",{name:"Browse models"}).click();
  const library=page.getByRole("dialog");
  await library.getByRole("searchbox").fill("Veo 3.1 Fast");
  await library.getByRole("button",{name:/Veo 3.1 Fast/}).click();
  await library.getByLabel("Duration").selectOption("8");
  await library.getByLabel("Audio").selectOption("1");
  await expect(library.locator("output")).toContainText("516 credits");
  await library.getByRole("button",{name:"Back to models"}).click();
  await library.getByRole("searchbox").fill("Kling 4.0");
  await library.getByRole("button",{name:/Kling 4.0 /}).first().click();
  await expect(library.getByLabel("Quality").locator("option")).toHaveCount(1);
  await library.getByLabel("Resolution").selectOption("1080p");
  await library.getByLabel("Quality").selectOption("HDR");
  await expect(library.locator("output")).toContainText("364 credits");
  expect(writes).toEqual([]);
});


test("mobile Studio keeps actions in reach and folds direction controls",async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.goto("/en/image");
  const group=page.locator(".studio-section").first();
  await expect(group).not.toHaveAttribute("open","");
  await group.locator("summary").click();
  await expect(group.locator("select").first()).toBeVisible();
  await page.evaluate(()=>window.scrollTo(0,240));
  await expect(page.getByRole("button",{name:"Local demo"})).toBeInViewport({ratio:1});
});
