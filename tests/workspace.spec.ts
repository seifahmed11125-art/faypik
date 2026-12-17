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

test("landing navigation, gallery, help and mobile layouts",async({page})=>{
  await page.emulateMedia({reducedMotion:"reduce"});
  for(const locale of ["en","ar"]){
    await page.goto("/"+locale);
    await expect(page.locator(".sidebar")).toHaveCount(0);
    await expect(page.locator("h1")).toBeVisible();
    await expect(page.locator("header .fr-enter")).toHaveAttribute("href","/"+locale+"/explore");
    await expect(page.locator("header a[href$='/pricing']")).toBeVisible();
    for(const width of [320,375,390,430,768,1024,1440]){
      await page.setViewportSize({width,height:800});
      expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);
    }
    const next=page.locator(".fr-heading button").last();
    await next.press("Enter");
    await expect(page.locator(".fr-scenes button").nth(1)).toHaveAttribute("aria-pressed","true");
    await page.locator(".fr-help summary").last().press("Space");
    await expect(page.locator(".fr-help a[href$='/account']")).toBeVisible();
    await expect(page.locator(".fr-grid a")).toHaveCount(4);
    await page.locator("header .fr-language").click();
    await expect(page.locator("html")).toHaveAttribute("dir",locale==="en"?"rtl":"ltr");
  }
  await page.locator(".fr-enter").click();
  await expect(page).toHaveURL(/\/en\/explore$/);
});

for(const locale of ["en","ar"]) for(const kind of ["image","video"]) {
  test("landing private draft "+locale+" "+kind,async({page})=>{
    const prompt="ضوءٌ ناعم — 12,500,000 جنيه\nFilm study: violet & glass";
    const writes:string[]=[];
    page.on("request",request=>{
      if(request.method()==="POST" || decodeURIComponent(request.url()).includes("Film study")) writes.push(request.method());
    });
    if(locale==="ar") await page.setViewportSize({width:375,height:810});
    await page.goto("/"+locale);
    await page.locator(".fr-composer textarea").fill(prompt);
    const mode=page.locator(".fr-composer [aria-pressed]").nth(kind==="image"?0:1);
    await mode.press("Space");
    await expect(mode).toHaveAttribute("aria-pressed","true");
    await page.locator(".fr-submit").press("Enter");
    await expect(page).toHaveURL(new RegExp("/"+locale+"/"+kind+"[?]view=draft&transfer=[a-f0-9-]+$"));
    await expect(page.locator("#creative-prompt")).toHaveValue(prompt);
    expect(writes).toEqual([]);
    expect(await page.evaluate(()=>JSON.stringify([localStorage,sessionStorage]))).not.toContain("Film study");
    await page.reload();
    await expect(page.locator("#creative-prompt")).toHaveValue("");
  });
}

test("landing clears the composer on identity change",async({page})=>{
  let owner="a".repeat(64);
  await page.route("**/api/browser-scope",r=>r.fulfill({json:{owner}}));
  await page.goto("/en");
  const field=page.locator(".fr-composer textarea");
  await field.fill("private text");
  owner="b".repeat(64);
  await page.evaluate(()=>window.dispatchEvent(new Event("filuma:identity")));
  await expect(field).toHaveValue("");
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
