import { expect, test } from "@playwright/test";

test("guest favorites survive reload without importing unowned legacy records", async ({ page }) => {
  await page.addInitScript(() => window.localStorage.setItem("faypik-saved", "[9]"));
  await page.goto("/en/explore");
  await expect(page.getByRole("heading", { name: "Create beyond vision." })).toBeVisible();
  await page.getByRole("searchbox", { name: "Search visual assets" }).fill("architecture");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await expect(page.getByText("Desert architecture")).toBeVisible();
  await expect(page.getByText("Editorial muse")).toHaveCount(0);
  await page.getByRole("button", { name: "Save to favorites · Desert architecture" }).click();
  await expect(page.getByRole("button", { name: "Remove from favorites · Desert architecture" })).toBeVisible();
  await page.locator("#workspace-nav").getByRole("button",{name:"Library",exact:true}).click();
  await page.locator("#workspace-nav").getByRole("link", { name: "My Assets" }).click();
  await expect(page).toHaveURL(/\/en\/saved$/);
  await page.reload();
  await expect(page.getByText("Editorial muse")).toHaveCount(0);
  expect(await page.evaluate(()=>localStorage.getItem("faypik-saved"))).toBe("[9]");
  await expect(page.getByText("Desert architecture")).toBeVisible();
  await page.getByRole("button", { name: "Remove from favorites · Desert architecture" }).click();
  await expect(page.getByText("Desert architecture")).toHaveCount(0);
});

test("video model opens a preselected studio with a persistent editable project draft", async ({ page }) => {
  await page.goto("/en/projects");
  await page.getByLabel("Project name").fill("Editorial campaign");
  await page.getByRole("button", { name: "Create project" }).click();
  await expect(page.getByRole("heading", { name: "Editorial campaign" })).toBeVisible();
  await page.locator("#workspace-nav").getByRole("button",{name:"Explore",exact:true}).click();
  await page.locator("#workspace-nav").getByRole("link", { name: "Model Hub" }).click();
  await page.getByRole("button", { name: "Video", exact: true }).click();
  await page.getByRole("searchbox", { name: "Search models" }).fill("Wan 2.2");
  await page.getByRole("link", { name: "Open in studio" }).click();
  await expect(page.getByRole("combobox", { name: "Model", exact: true })).toHaveValue("Wan 2.2");
  await page.getByRole("textbox", { name: "Prompt", exact: true }).fill("Slow camera track through a blue glass sculpture.");
  await page.getByRole("combobox", { name: "Duration", exact: true }).selectOption("10");
  await page.getByRole("button", { name: "Review draft" }).click();
  await expect(page.getByRole("heading", { name: "Draft review" })).toBeVisible();
  await page.getByRole("combobox", { name: "Project", exact: true }).selectOption({ label: "Editorial campaign" });
  await page.getByRole("button", { name: "Save draft" }).click();
  await expect(page.getByRole("status")).toHaveText("Draft saved to project.");
  await page.locator("#workspace-nav").getByRole("button",{name:"Library",exact:true}).click();
  await page.locator("#workspace-nav").getByRole("link", { name: "Projects", exact: true }).click();
  await page.getByRole("link", { name: "Slow camera track through a blue glass sculpture." }).click();
  await expect(page).toHaveURL(/\/en\/video\?.*draft=/);
  await page.reload();
  await expect(page.getByRole("combobox", { name: "Duration", exact: true })).toHaveValue("10");
  await expect(page.getByRole("textbox", { name: "Prompt", exact: true })).toHaveValue("Slow camera track through a blue glass sculpture.");
  await page.getByRole("textbox", { name: "Prompt", exact: true }).fill("Updated brief.");
  await page.getByRole("button", { name: "Review draft" }).click();
  await page.getByRole("button", { name: "Save draft" }).click();
  await page.locator("#workspace-nav").getByRole("button",{name:"Library",exact:true}).click();
  await page.locator("#workspace-nav").getByRole("link", { name: "Projects", exact: true }).click();
  await expect(page.getByRole("link", { name: "Updated brief." })).toBeVisible();
  await expect(page.getByRole("link", { name: "Slow camera track through a blue glass sculpture." })).toHaveCount(0);
});

test("pricing defaults to USD with the four published plans and keeps Arabic direction", async ({ page }) => {
  await page.goto("/en/pricing");
  await expect(page.getByRole("heading", { name: "Free", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Starter", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Creator", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Studio", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "USD" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".pg-local")).toContainText("Browser tools · 0 credits");
  await expect(page.locator(".pg-local")).toContainText("40 one-time welcome credits · paused");
  await expect(page.locator(".pg-plans .pg-price > bdi")).toHaveText(["$9","$19","$39","$99"]);
  await page.getByRole("button", { name: "EGP" }).click();
  await expect(page.getByRole("button", { name: "EGP" })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("link", { name: /switch language/ }).click();
  await expect(page).toHaveURL(/\/ar\/pricing$/);
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.getByRole("heading", { name: "الباقات والأرصدة" })).toBeVisible();
});

test("mobile menu supports keyboard dismissal and navigation at 360 pixels", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/en/explore");
  const trigger = page.getByRole("button", { name: "Open menu" });
  await trigger.click();
  await expect(page.getByRole("dialog", { name: "Navigation" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "Navigation" })).toBeHidden();
  await expect(trigger).toBeFocused();
  await trigger.click();
  await page.getByRole("dialog").getByRole("button",{name:"Create",exact:true}).click();
  await page.getByRole("dialog").getByRole("link", { name: "Image Studio" }).click();
  await expect(page.getByRole("heading", { name: "Image Studio" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
});

test("workspace layouts avoid horizontal overflow in English and Arabic", async ({ page }) => {
  for (const width of [360, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const locale of ["en", "ar"]) {
      for (const route of ["", "/explore", "/image", "/video", "/models", "/pricing", "/projects", "/tools", "/library", "/prompts", "/brand", "/campaign", "/account", "/billing", "/files", "/privacy"]) {
        await page.goto(`/${locale}${route}`);
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
        expect(await page.evaluate(() => document.documentElement.scrollWidth), `${locale}${route} at ${width}px`).toBe(width);
      }
    }
  }
});

test("the studio uses the shared backend with the provider off by default", async ({ page, request }) => {
  await page.goto("/en/video");
  await expect(page.getByRole("heading", { name: "Video Studio" })).toBeVisible();
  await expect(page.getByRole("alert").filter({ hasText: "Generation is disabled" })).toBeVisible();
  const response = await request.get("/api/generation");
  expect(response.status()).toBe(503);
  expect(await response.json()).toEqual({ error: "generation_disabled" });
});

test("public landing page explains the product and opens the workspace", async ({ page }) => {
  await page.goto("/en");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Create beyond");
  await expect(page.getByRole("link", { name: "Explore free tools" })).toHaveAttribute("href","/en/tools?section=free");
  await expect(page.getByRole("heading", { name: "Connected today" })).toBeVisible();
  await expect(page.getByRole("slider", { name: "Compare before and after" })).toBeVisible();
  await expect(page.locator(".sidebar")).toHaveCount(0);
  await page.getByRole("link", { name: "Models", exact: true }).first().click();
  await expect(page).toHaveURL(/\/en\/models$/);
});

test("landing demo opens the matching Image and Video Studio previews", async ({ page }) => {
  await page.goto("/en");
  await page.getByRole("tab").last().click();
  await expect(page.getByRole("link", { name: "Open in studio" })).toHaveAttribute("href", "/en/video");
  await page.getByRole("button", { name: "EGP", exact: true }).click();
  await expect(page.locator(".landing-price strong").first()).toHaveText("0 EGP");
  const launch = page.getByRole("link", { name: "Try in studio" });
  await launch.click();
  await expect(page.getByRole("heading", { name: "Your canvas is ready" })).toBeVisible();
  await page.goto("/en");
  await page.getByRole("button", { name: /Wan 2.2/ }).click();
  await expect(page.locator(".wb-quote-bar")).toContainText("87 credits");
  await launch.click();
  await expect(page.getByRole("heading", { name: "Your shot starts here" })).toBeVisible();
});

test("smart model selector recommends connected models and labels unavailable upgrades", async ({ page }) => {
  await page.goto("/en/models");
  const selector = page.getByRole("region", { name: "Smart model selector" });
  await expect(selector.getByRole("heading", { name: "FLUX.1 Schnell" })).toBeVisible();
  await selector.getByLabel("What are you making?").selectOption("motion");
  await expect(selector.getByRole("heading", { name: "Wan 2.2" })).toBeVisible();
  await selector.getByLabel("Quality target").selectOption("final");
  await expect(selector.getByRole("heading", { name: "Veo 3.1" })).toBeVisible();
  await expect(selector.getByRole("button", { name: "Unavailable until verified" })).toBeDisabled();
});
test("brand kit saves locally and survives a reload", async ({ page }) => {
  await page.goto("/en/brand");
  await page.getByLabel("Brand name").fill("Nile Studio");
  await page.getByLabel("Audience").fill("young professionals in Cairo");
  await page.getByLabel("Call to action").fill("Shop the drop");
  await page.getByLabel("Tone").selectOption("premium");
  await page.getByRole("button", { name: "Save brand kit" }).click();
  await expect(page.getByRole("status")).toHaveText("Brand kit saved.");
  await page.reload();
  await expect(page.getByLabel("Brand name")).toHaveValue("Nile Studio");
  await expect(page.getByLabel("Audience")).toHaveValue("young professionals in Cairo");
  await expect(page.getByText("Saved on this browser.", { exact: false })).toBeVisible();
});

test("campaign generator builds consistent drafts for the chosen placements", async ({ page }) => {
  await page.addInitScript(() => window.localStorage.setItem("filuma:v2:guest:filuma-brand-v1", JSON.stringify({
    name: "Nile Studio", tagline: "Made for the city", audience: "young professionals in Cairo",
    tone: "premium", colors: { primary: "#B7A7FF", secondary: "#68E9F5", accent: "#090A10" },
    fonts: { heading: "Inter", body: "Inter" }, cta: "Shop the drop", keywords: ["linen"], avoid: ["neon"],
  })));
  await page.goto("/en/campaign");
  await page.getByLabel("Brief").fill("Ramadan gifting set for a home fragrance brand");
  await page.getByRole("button", { name: "Build campaign" }).click();
  const cards = page.locator(".campaign-card");
  await expect(cards).toHaveCount(4);
  await expect(cards.first().getByRole("textbox", { name: "Prompt" })).toHaveValue(/Nile Studio/);
  await expect(cards.first()).toContainText("Instagram feed");
  await expect(cards.first()).toContainText("1080 × 1080");
  await page.getByLabel(/Instagram portrait/).check();
  await page.getByRole("button", { name: "Build campaign" }).click();
  await expect(page.locator(".campaign-card")).toHaveCount(6);
  await expect(page.locator(".campaign-card").filter({ hasText: "1080 × 1350" }).first()).toBeVisible();
});

test("prompt library is free to browse and filter", async ({ page }) => {
  await page.goto("/en/prompts");
  await expect(page.getByRole("heading", { name: "Prompt library" })).toBeVisible();
  await expect(page.locator(".prompt-card")).toHaveCount(12);
  await page.getByRole("button", { name: "Product", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Skincare on wet stone" })).toBeVisible();
  await expect(page.locator(".prompt-card")).toHaveCount(2);
});
