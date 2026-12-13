import { expect, test } from "@playwright/test";
import { estimate } from "../lib/selector";

test("pricing calculator uses plan balances and fixed cloud presets",async({page})=>{
  await page.goto("/en/pricing");
  await page.getByRole("link",{name:"Calculate Free"}).click();
  const panel=page.locator("#calculator");
  await panel.getByLabel("Cloud model").selectOption("wan-22");
  await panel.getByLabel("Total outputs").fill("3");
  await expect(panel).toContainText("Short by 50 credits");
  await panel.getByLabel("Credit source").selectOption("lite");
  await expect(panel).toContainText("750 credits left");
  await expect(panel).toContainText("18 outputs");
  await panel.getByLabel("Credit source").selectOption("custom");
  await panel.getByLabel("Available credits").fill("75");
  await panel.getByLabel("Cloud model").selectOption("flux-edit");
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
