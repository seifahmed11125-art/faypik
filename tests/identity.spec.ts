import { expect, test, type Page } from "@playwright/test";
import { modelCredits } from "../lib/pricing";

async function identity(page: Page) {
  await page.goto("/en/brand");
  await page.getByLabel("Brand name").fill("Atelier Nile");
  await page.getByLabel("Tagline").fill("Quiet rituals");
  await page.getByLabel("Audience").fill("Designers in Cairo");
  await page.getByLabel("Heading font").fill("Georgia");
  await page.getByLabel("Primary HEX").fill("#E0AB71");
}

test("brand previews, palette, local images and prompt survive a save", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await identity(page);
  await page.getByRole("button", {name:"Copy Primary"}).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("#E0AB71");
  await page.getByLabel("Upload logo").setInputFiles("public/art/concept-1.webp");
  await expect(page.getByAltText("Brand logo").first()).toHaveAttribute("src", /^data:image/);
  await page.getByLabel("Add reference").setInputFiles("public/art/concept-2.webp");
  await expect(page.getByRole("button",{name:"Use visual 7"})).toHaveAttribute("aria-pressed","true");
  await page.getByRole("button", {name:"Save brand kit"}).click();
  await expect(page.getByRole("status")).toHaveText("Brand kit saved.");
  await page.reload();
  await expect(page.locator(".proof").first().locator(":scope > img")).toHaveAttribute("src", /^data:image/);
  await expect(page.getByAltText("Brand logo").first()).toBeVisible();
  await expect(page.getByLabel("Primary HEX")).toHaveValue("#E0AB71");
  await expect(page.locator(".proof-type strong").first()).toHaveCSS("font-family", /Georgia/);
  await page.getByRole("button", {name:"Remove reference 1"}).click();
  await page.getByRole("button", {name:"Remove logo"}).click();
  await expect(page.getByAltText("Brand logo")).toHaveCount(0);
  await page.getByRole("button", {name:"Save & open Studio"}).click();
  await expect(page.getByRole("textbox", {name:"Prompt",exact:true})).toHaveValue(/Atelier Nile.*#E0AB71/);
});

test("independent campaign mockups, accurate estimates, project saves and Studio transfer", async ({page}) => {
  await page.goto("/en/projects");
  await page.getByLabel("Project name").fill("Launch");
  await page.getByRole("button", {name:"Create project"}).click();
  await expect(page.getByRole("heading",{name:"Launch"})).toBeVisible();
  await identity(page);
  await page.getByRole("button",{name:"Save & start campaign"}).click();
  await page.getByLabel("Brief").fill("Evening collection");
  await page.getByLabel("Concepts").selectOption("1");
  await expect(page.locator(".id-cost")).toContainText(String(2 * modelCredits["flux-schnell"]));
  await page.getByRole("button",{name:"Build campaign"}).click();
  const cards = page.locator(".campaign-card");
  await expect(cards).toHaveCount(2);
  const story = cards.nth(1);
  await story.getByLabel("Headline").fill("After hours");
  await story.getByLabel("Concept").fill("Moonlight");
  await story.getByLabel("Prompt").fill("Coastal reflections");
  await story.getByRole("button",{name:"Change layout"}).click();
  await expect(story.locator(".proof")).toHaveAttribute("data-layout","1");
  await expect(cards.first().locator(".proof")).toHaveAttribute("data-layout","0");
  await expect(cards.first().locator(".proof-type")).toContainText("Evening collection");
  await expect(story.locator(".proof-type")).toContainText("After hours");
  await expect(story.locator(".proof-type span")).toHaveCSS("background-color","rgb(224, 171, 113)");
  await story.getByRole("button",{name:"Save as draft"}).click();
  await expect(page.getByRole("status")).toContainText("Launch");
  await page.getByRole("button",{name:"Save campaign"}).click();
  await expect(page.getByRole("status")).toContainText("2 drafts");
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("filuma:v2:guest:filuma-projects-v1")!)[0].drafts);
  expect(saved).toHaveLength(2);
  expect(saved[1].prompt).toContain("After hours");
  await story.getByRole("button",{name:"Open studio"}).click();
  await expect(page).toHaveURL(/\/en\/image\?/);
  await expect(page.getByRole("textbox",{name:"Prompt", exact:true})).toHaveValue(saved[1].prompt);
  await expect(page.getByRole("button",{name:"9:16"})).toHaveAttribute("aria-pressed","true");
  expect(page.url()).not.toContain("Coastal");
});

test("Arabic mobile campaign renders editable portrait and square proofs", async ({page}) => {
  await page.setViewportSize({width:360,height:800});
  await page.goto("/ar/brand");
  await page.getByLabel("اسم العلامة").fill("دار النيل");
  await page.getByLabel("الجمهور").fill("مصممون");
  await page.getByRole("button",{name:"حفظ وبدء حملة"}).click();
  await page.getByLabel("الفكرة",{exact:true}).fill("مجموعة الربيع");
  await page.getByRole("button",{name:"ابنِ الحملة"}).click();
  await expect(page.locator(".campaign-card")).toHaveCount(4);
  await expect(page.locator(".id-cards")).toHaveCSS("direction","rtl");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
});
