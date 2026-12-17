import { expect, test } from "@playwright/test";
import { modelCredits } from "../lib/pricing";

test("image composition, local reference, model pricing and demo history", async ({ page }) => {
  const writes: string[] = [];
  page.on("request", request => {
    if (request.method() !== "GET" && request.url().includes("/api/")) writes.push(request.url());
  });
  await page.goto("/en/image");
  const prompt = page.getByRole("textbox", { name: "Prompt", exact: true });
  await prompt.fill("Amber glass");
  await page.getByRole("combobox", { name: "Camera", exact: true }).selectOption("Low angle");
  await page.getByRole("combobox", { name: "Lighting", exact: true }).selectOption("Golden hour");
  await page.getByRole("combobox", { name: "Lens", exact: true }).selectOption("50mm prime");
  await expect(prompt).toHaveValue("Amber glass\nLow angle\nGolden hour\n50mm prime");
  const model = page.getByRole("combobox", { name: "Model", exact: true });
  const estimate = page.locator(".creative-total strong");
  await expect(estimate).toHaveText(modelCredits["flux-schnell"] + " credits");
  await model.selectOption("FLUX.1 Dev");
  await page.getByLabel("Outputs").selectOption("3");
  await expect(estimate).toHaveText(3 * modelCredits["flux-edit"] + " credits");
  await page.getByRole("button", { name: "9:16" }).click();
  const frame = page.locator(".creative-frame");
  await expect.poll(() => frame.evaluate(el => Math.round(100 * el.clientWidth / el.clientHeight))).toBe(56);
  await page.getByLabel("Reference image").setInputFiles("public/art/concept-1.webp");
  const ref = page.getByAltText("Local reference");
  await expect(ref).toHaveAttribute("src", /^blob:/);
  await expect.poll(() => ref.evaluate((el: HTMLImageElement) => el.naturalWidth)).toBeGreaterThan(0);
  await page.getByRole("button", { name: "Remove reference" }).click();
  await expect(ref).toHaveCount(0);
  await page.getByRole("button", { name: "Local demo" }).click();
  await expect(page.locator(".creative-strip button")).toHaveCount(3);
  await model.selectOption("BiRefNet");
  await expect(page.getByLabel("Outputs")).toHaveCount(0);
  await expect(page.getByLabel("Seed")).toHaveCount(0);
  await expect(estimate).toHaveText(modelCredits.birefnet + " credits");
  await page.locator(".creative-strip button").last().click();
  await expect(model).toHaveValue("FLUX.1 Dev");
  await expect(page.getByRole("button", { name: "9:16", exact: true })).toHaveAttribute("aria-pressed", "true");
  expect(writes).toEqual([]);
});

test("video brand direction and advanced settings persist in a project", async ({ page }) => {
  await page.goto("/en/projects");
  await page.evaluate(() => localStorage.setItem("filuma:v2:guest:filuma-brand-v1", JSON.stringify({
    name: "Nile Studio", tagline: "Made for the city", audience: "young professionals in Cairo",
    tone: "premium", colors: { primary: "#B7A7FF", secondary: "#68E9F5", accent: "#090A10" },
    fonts: { heading: "Inter", body: "Inter" }, cta: "Shop the drop", keywords: ["linen"], avoid: ["neon"],
  })));
  await page.getByLabel("Project name").fill("Film");
  await page.getByRole("button", { name: "Create project" }).click();
  await expect(page.getByRole("heading", { name: "Film" })).toBeVisible();
  await page.goto("/en/video");
  const prompt = page.getByRole("textbox", { name: "Prompt", exact: true });
  await prompt.fill("Slow pan");
  await page.getByRole("button", { name: "Add Nile Studio" }).click();
  await expect(prompt).toHaveValue(/Nile Studio/);
  await page.getByLabel("Negative prompt").fill("blur");
  await page.getByLabel("Seed").fill("101");
  await page.getByLabel("Outputs").selectOption("3");
  await expect(page.locator(".creative-total strong")).toHaveText(3 * modelCredits["wan-22"] + " credits");
  await page.getByRole("button", { name: "Review draft" }).click();
  await page.getByRole("combobox", { name: "Project" }).selectOption({ label: "Film" });
  await page.getByRole("button", { name: "Save draft" }).click();
  await expect(page.getByText("Draft saved to project.")).toBeVisible();
  await page.goto("/en/projects");
  await page.getByRole("link", { name: /Slow pan/ }).click();
  await expect(page).toHaveURL(/\/en\/video\?.*draft=/);
  await page.reload();
  await expect(page.getByLabel("Negative prompt")).toHaveValue("blur");
  await expect(page.getByLabel("Seed")).toHaveValue("101");
  await expect(page.getByLabel("Outputs")).toHaveValue("3");
});

test("Arabic mobile studios resize without clipping controls", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  for (const path of ["image", "video"]) {
    await page.goto("/ar/" + path);
    await page.getByRole("button", { name: "9:16" }).click();
    await expect(page.locator(".creative")).toHaveCSS("direction", "rtl");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
    await page.getByRole("textbox", { name: "الوصف", exact: true }).fill("ضوء الصباح");
    await page.getByRole("button", { name: "عرض محلي" }).click();
    await expect(page.locator(".creative-strip button")).toHaveCount(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
  }
});
