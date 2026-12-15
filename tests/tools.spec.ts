import { expect, test } from "@playwright/test";
import { allModels } from "../lib/models";
import { isModel } from "../lib/generation";

test("tool discovery opens the product prompt and preserves editing routes",async({page})=>{
  await page.goto("/en/tools");
  await page.getByRole("link",{name:/Product photography/}).click();
  await expect(page.getByRole("textbox",{name:"Prompt",exact:true}).first()).toHaveValue(/fragrance bottle/);
  await page.goBack();
  await page.getByRole("searchbox",{name:"Search tools"}).fill("birefnet");
  await expect(page.locator(".tg-grid > *")).toHaveCount(1);
  const link=page.getByRole("link",{name:/Background removal/});
  await expect(link).toContainText("Sandbox 2 cr");
  await link.click();
  await expect(page).toHaveURL(/tools\?model=birefnet/);
  await expect(page.getByRole("heading",{name:"Background removal"})).toBeVisible();
});

test("free tools stay local and planned tools have no launch action",async({page})=>{
  const weights:string[]=[];
  page.on("request",r=>{ if (/\.onnx|\.safetensors|huggingface|fal\.ai/.test(r.url())) weights.push(r.url()); });
  await page.goto("/en/tools");
  await page.getByRole("link",{name:/Explore free tools/}).click();
  await expect(page.locator(".tg-grid a")).toHaveCount(2);
  await expect(page.locator(".tg-road")).toContainText("Swin2SR");
  await expect(page.locator(".portrait-link")).toContainText("MODNet");
  await expect(page.locator(".tg-road a,.tg-road button")).toHaveCount(0);
  await expect(page.locator(".tg-grid a").last()).toHaveAttribute("href","/en/image-tools");
  await page.getByRole("link",{name:"Planned",exact:true}).click();
  await expect(page.locator(".tg-grid")).toContainText("Generative fill");
  await expect(page.locator(".tg-grid a")).toHaveCount(0);
  expect(weights).toEqual([]);
});

test("launch shortlist is catalogue only",async({page})=>{
  for(const model of allModels.filter(m=>m.status!=="available")) expect(isModel(model.key)).toBe(false);
  await page.goto("/en/models");
  await page.getByLabel("Availability").selectOption("shortlist");
  await expect(page.locator(".engine-wall article")).toHaveCount(8);
  await expect(page.locator(".engine-wall")).toContainText("Recraft V4.1 Vector");
  await expect(page.locator(".engine-wall .engine-launch")).toHaveCount(0);
});


test("featured drafts, roadmap filters and Arabic mobile navigation",async({page})=>{
  await page.goto("/en/tools");
  await page.getByRole("link",{name:/Fashion Studio/}).click();
  await expect(page.locator("#creative-prompt")).toHaveValue(/fashion portrait/);
  await page.goBack();
  await page.getByRole("link",{name:/Cinema Studio/}).click();
  await expect(page.locator("#creative-prompt")).toHaveValue(/Track slowly/);
  await page.goto("/en/tools?section=video");
  await expect(page.locator(".tg-grid article")).toHaveCount(3);
  await expect(page.locator(".tg-grid article a")).toHaveCount(0);
  await page.setViewportSize({width:390,height:844});
  await page.goto("/ar/tools");
  await page.locator(".tg-bar").getByText("تصوير",{exact:true}).click();
  await expect(page.locator(".tg-grid")).toContainText("زوايا الكاميرا");
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
