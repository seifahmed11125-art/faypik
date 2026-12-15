import { expect, test } from "@playwright/test";
import { plans } from "../lib/pricing";
import { estimate } from "../lib/selector";

test("pricing calculator uses plan balances and fixed cloud presets",async({page})=>{
  await page.goto("/en/pricing");
  await page.getByRole("link",{name:"Simulate welcome credits"}).click();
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

test("pricing compares server configurations and keeps historical checkout closed",async({page})=>{
  await page.goto("/en/pricing");
  await expect(page.locator(".pg-fx")).toContainText("Historical CBE");
  await expect(page.locator(".pg a[href*='billing']")).toHaveCount(0);
  await expect(page.locator("#compare tbody tr").first()).toContainText("9001,9003,9009,900");
  const calc=page.locator("#calculator");
  await calc.getByRole("button",{name:"Pin for comparison"}).click();
  await calc.getByLabel("Cloud model").selectOption("recraft");
  await calc.getByLabel("Quality").selectOption("Pro");
  await expect(calc.locator(".pg-versus")).toContainText("129 credits / output");
  await expect(calc.locator(".pg-versus")).toContainText("Private operator test");
  await page.route("**/api/estimates",route=>route.fulfill({json:{credits:1,each:1,simulation:false}}));
  await calc.getByLabel("Quality").selectOption("standard");
  await expect(calc.getByRole("alert")).toBeVisible();
  await expect(calc.locator("h3")).toHaveCount(0);
});

test("mobile Arabic pricing stays within the viewport and supports keyboard navigation",async({page})=>{
  await page.setViewportSize({width:360,height:740});
  await page.goto("/ar/pricing");
  await expect(page.locator(".pg-total h3")).toBeVisible();
  await page.locator("[data-plan=studio] a").press("Enter");
  await expect(page.locator("#calculator select").first()).toHaveValue("studio");
  await page.locator(".pg-faq summary").first().press("Enter");
  await expect(page.locator(".pg-faq details[open]")).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(360);
});

test("sticky Studio actions leave focused mobile controls reachable in both directions",async({page})=>{
  await page.setViewportSize({width:390,height:680});
  for(const path of ["en/image","ar/video"]){
    await page.goto("/"+path);
    const prompt=page.locator("#creative-prompt");
    await prompt.click();
    await page.setViewportSize({width:390,height:440});
    await prompt.press("End");
    await page.keyboard.type("Studio");
    await expect(prompt).toHaveValue("Studio");
    await page.keyboard.press("Tab");
    const summary=page.locator(".studio-section summary").first();
    await summary.press("Enter");
    await page.keyboard.press("Tab");
    const select=page.locator(".studio-section select").first();
    await expect(select).toBeFocused();
    await select.click({trial:true,timeout:3000});
    await expect(page.locator(".studio-submit")).toBeInViewport();
    await page.setViewportSize({width:390,height:680});
  }
});

test("plan volumes match the two reference simulations and CTAs select the plan",async({page,request})=>{
  await page.goto("/en/pricing");
  const rate=async(id:string,resolution:string,seconds:number)=>{
    const response=await request.post("/api/estimates",{data:{id,resolution,seconds,quality:"standard",references:0,count:1,audio:false,trial:false}});
    expect(response.ok()).toBeTruthy();
    const result=await response.json();
    expect(result.simulation).toBe(true);
    return result.each as number;
  };
  const image=await rate("flux-schnell","1 MP",0);
  const video=await rate("wan-preset","480p",5);
  await expect(page.locator(".pg-total h3")).toBeVisible();
  for(const plan of plans.filter(p=>p.usd)){
    const card=page.locator('[data-plan="'+plan.id+'"]');
    const volume=(each:number)=>Math.floor(plan.credits/each).toLocaleString("en");
    await expect(card).toContainText(`≈ ${volume(image)} images or ${volume(video)} clips`);
    await expect(card).toContainText("Illustrative estimate");
    await card.getByRole("link",{name:/Estimate your usage/}).click();
    await expect(page.getByLabel("Credit source")).toHaveValue(plan.id);
  }
});

for(const locale of ["en","ar"]) test("mobile pricing scrolls only the comparison in "+locale,async({page})=>{
  await page.setViewportSize({width:360,height:780});
  await page.goto("/"+locale+"/pricing");
  const region=page.locator(".pg-scroll");
  await region.focus();
  const first=region.locator("thead th").first();
  const left=await first.evaluate(el=>el.getBoundingClientRect().left);
  expect(await first.evaluate(el=>parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(14);
  await region.press(locale==="ar"?"ArrowLeft":"ArrowRight");
  await expect.poll(()=>region.evaluate(el=>Math.abs(el.scrollLeft))).toBeGreaterThan(0);
  await region.evaluate(el=>el.scrollLeft=el.scrollWidth*(getComputedStyle(el).direction==="rtl"?-1:1));
  expect(await first.evaluate(el=>el.getBoundingClientRect().left)).toBeCloseTo(left,0);
  await expect(region.locator("thead th").last()).toBeInViewport();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(360);
  if(locale==="ar"){
    await page.locator("#calculator select[dir=ltr]").selectOption("veo-fast");
    await expect(page.locator(".pg-total h3")).toContainText("172 رصيدًا");
    await expect(page.locator(".pg-total")).toContainText("الحد اليومي: 30 طلبًا");
  }
});
