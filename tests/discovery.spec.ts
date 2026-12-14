import { test, expect } from "@playwright/test";

test("Explore filters unique artwork, saves favorites and carries the displayed prompt into Studio", async ({ page }) => {
  await page.goto("/en/explore");
  const wall = page.locator(".edit-wall");
  const images = await wall.locator("img").evaluateAll(nodes => nodes.map(node => node.getAttribute("src")));
  expect(new Set(images).size).toBe(6);
  for (const category of ["Fashion", "Cinematic", "Architecture", "Advertising", "Digital art", "Product photography"]) {
    await page.getByRole("button", { name: category, exact: true }).click();
    await expect(wall.locator("article")).toHaveCount(2);
  }
  await wall.getByRole("button", { name: "Save to favorites · Product ritual" }).click();
  await expect(wall.getByRole("button", { name: "Remove from favorites · Product ritual" })).toBeVisible();
  const preview = wall.getByRole("button", { name: "Preview · Product ritual" });
  await preview.click();
  const dialog = page.getByRole("dialog", { name: "Product ritual" });
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(preview).toBeFocused();
  await preview.click();
  const prompt = await dialog.locator("p").innerText();
  await dialog.getByRole("link", { name: "Use in Studio" }).click();
  await expect(page).toHaveURL(/\/en\/image\?/);
  await expect(page.getByRole("textbox", { name: "Prompt", exact: true })).toHaveValue(prompt);
  await expect(page.getByRole("button", { name: "4:5" })).toHaveAttribute("aria-pressed", "true");
});

test("Arabic mobile art opens a motion draft", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto("/ar/explore");
  await page.getByRole("button", { name: "سينمائي", exact: true }).click();
  await page.getByRole("button", { name: "معاينة · أفق هادئ" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toHaveCSS("direction","rtl");
  const prompt = await dialog.locator("p").innerText();
  await dialog.getByRole("link").click();
  await expect(page).toHaveURL(/\/ar\/video\?/);
  await expect(page.getByRole("textbox", { name: "الوصف", exact: true })).toHaveValue(prompt);
});

test("Hub separates planned and live listings and preserves model, framing and outputs", async ({ page }) => {
  await page.goto("/en/models");
  const wall = page.locator(".engine-wall");
  const scope = page.getByRole("combobox", { name: "Availability" });
  await scope.selectOption("planned");
  await expect(wall.locator("article").first()).toBeVisible();
  await expect(wall.getByRole("link", { name: "Open in studio" })).toHaveCount(0);
  await scope.selectOption("live");
  await expect(page.getByText("No live models confirmed for this workspace.")).toBeVisible();
  await page.getByRole("button", { name: "Reset filters" }).click();
  await page.getByRole("button", { name: "Image", exact: true }).click();
  await page.getByRole("searchbox", { name: "Search models" }).fill("FLUX.1 Dev");
  await expect(wall.locator("article")).toHaveCount(1);
  await wall.getByLabel("Ratio").selectOption("4:5");
  await wall.getByLabel("Outputs").selectOption("3");
  await wall.getByRole("link", { name: "Open in studio" }).click();
  await expect(page.getByRole("combobox", { name: "Model", exact: true })).toHaveValue("FLUX.1 Dev");
  await expect(page.getByLabel("Outputs")).toHaveValue("3");
  await expect(page.getByRole("button", { name: "4:5" })).toHaveAttribute("aria-pressed", "true");
});

test("selector calculates the selected model budget and links to the video draft", async ({ page }) => {
  await page.goto("/en/models");
  const selector = page.getByRole("region", { name: "Smart model selector" });
  await selector.getByLabel("What are you making?").selectOption("motion");
  await selector.getByLabel("Credits to plan with").fill("180");
  await expect(selector.getByText(/2 runs within budget/)).toBeVisible();
  await selector.getByLabel("Ratio").selectOption("9:16");
  await selector.getByRole("link", { name: "Use this model" }).click();
  await expect(page).toHaveURL(/\/en\/video\?/);
  await expect(page.getByRole("button", { name: "9:16" })).toHaveAttribute("aria-pressed", "true");
});
