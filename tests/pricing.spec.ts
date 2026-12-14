import { expect, test } from "@playwright/test";
import { estimate } from "../lib/selector";

test("pricing calculator uses plan balances and fixed cloud presets",async({page})=>{
  await page.goto("/en/pricing");
  await page.getByRole("link",{name:"Calculate Free"}).click();
  const panel=page.locator("#calculator");
  await panel.getByLabel("Cloud model").selectOption("wan-22");
  await panel.getByLabel("Total outputs").fill("3");
  await expect(panel.getByRole("alert")).toBeVisible();
  await panel.getByLabel("Total outputs").fill("1");
  await expect(panel).toContainText("5 credits left");
  await panel.getByLabel("Credit source").selectOption("lite");
  await panel.getByLabel("Cloud model").selectOption("wan-preset");
  await panel.getByLabel("Total outputs").fill("3");
  await expect(panel).toContainText("639 credits left");
  await expect(panel).toContainText("10 outputs");
  await panel.getByLabel("Credit source").selectOption("custom");
  await panel.getByLabel("Available credits").fill("75");
  await panel.getByLabel("Cloud model").selectOption("flux-edit");
  await panel.getByLabel("Total outputs").fill("3");
  await expect(panel).toContainText("0 credits left");
  await panel.getByLabel("Total outputs").fill("1.5");
  await expect(panel.getByRole("alert")).toBeVisible();
  expect(estimate("flux-edit",1,Number.MAX_SAFE_INTEGER)).toBeNull();
});

test("selector respects references, batch costs and free alternatives",async({page})=>{
  await page.goto("/en/models");
  const panel=page.getByRole("region",{name:"Smart model selector"});
  await panel.getByLabel("Restyle an existing photo").check();
  await panel.getByLabel("Credits to plan with").fill("15");
  await panel.getByLabel("Outputs").selectOption("3");
  await expect(panel).toContainText("Short by 60 credits");
  await panel.getByRole("button",{name:/text-only draft/}).click();
  await expect(panel).toContainText("15 credits");
  await expect(panel.getByRole("link",{name:"Use this model"})).toHaveAttribute("href",/count=3/);
  await panel.getByLabel("What are you making?").selectOption("resize");
  await expect(panel.getByRole("link",{name:"Open free tool"})).toHaveAttribute("href",/image-tools/);
});

test("pricing simulation updates resolution, reference and audio charges",async({page})=>{
  await page.goto("/en/pricing");
  const panel=page.locator("#calculator");
  await panel.getByLabel("Cloud model").selectOption("seedream");
  await panel.getByLabel("Reference images").selectOption("2");
  await panel.getByLabel("Total outputs").fill("4");
  await expect(panel.locator("h3")).toContainText("96 credits");
  await panel.getByLabel("Cloud model").selectOption("veo-fast");
  await panel.getByLabel("Resolution").selectOption("1080p");
  await panel.getByLabel("Audio").selectOption("1");
  await panel.getByLabel("Seconds").selectOption("8");
  await expect(panel.locator("h3")).toContainText("516 credits");
  await expect(panel.getByLabel("Seconds").locator("option")).toHaveCount(3);
  await panel.getByLabel("Credit source").selectOption("free");
  await expect(panel.getByLabel("Cloud model").locator("option")).toHaveCount(3);
  await expect(panel.getByText("Two-second reveal")).toBeVisible();
});


test("USD and historical EGP stay visible when switching the primary currency",async({page})=>{
  await page.goto("/en/pricing");
  const lite=page.locator('[data-plan="lite"] .pg-price bdi');
  await expect(lite).toHaveText(["$9","489 EGP"]);
  await page.getByRole("button",{name:"EGP",exact:true}).click();
  await expect(lite).toHaveText(["489 EGP","$9"]);
  await expect(page.locator(".pg-packs strong").first()).toContainText("652 EGP · $12");
  await page.goto("/ar/pricing");
  await expect(page.locator('[data-plan="studio"] .pg-price')).toContainText("$99");
  await expect(page.locator(".pg-packs strong").first()).toContainText("ج.م");
  await page.getByRole("button",{name:"EGP",exact:true}).click();
  await expect(page.locator('[data-plan="studio"] .pg-price bdi').first()).toHaveText((5376).toLocaleString("ar")+" ج.م");
});
