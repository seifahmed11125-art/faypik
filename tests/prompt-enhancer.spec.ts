import { expect, test, type Page } from "@playwright/test";
import { enhancePrompt, type Template } from "../lib/prompt-enhancer";

test("preserve language, object assignments, quoted copy, numbers and negation",()=>{
  const result=enhancePrompt("woman holds hat, man holds sunglasses","photo","ar");
  expect(result).toBe("Action — woman holds hat,\nman holds sunglasses");
  const ar=enhancePrompt("ليلى تحمل قبعة، سامي يحمل نظارة، لا تغيّر الشعار","photo","en");
  expect(ar).toContain("ليلى تحمل قبعة،\nسامي يحمل نظارة،");
  expect(ar).toContain("شروط أساسية — لا تغيّر الشعار");
  const text='Brand No. 2; headline “A, B; 50%” — «ورد، أحمر»; use reference 2; no cats, dogs or birds';
  const organized=enhancePrompt(text,"campaign","en");
  for(const span of ['Brand No. 2','“A, B; 50%” — «ورد، أحمر»','use reference 2','no cats, dogs or birds'])
    expect(organized).toContain(span);
  expect(enhancePrompt(organized,"campaign","ar")).toBe(organized);
  expect(enhancePrompt("   ","photo","en")).toBe("   ");
});

test("template-specific details, preserved order and no invented settings",()=>{
  const cases:[Template,string,string][]=[
    ["photo","ISO 400","Camera"],["product","matte metal","Finish"],
    ["architecture","arched entrance; roof tiles","Structure"],["fashion","silk","Fabric"],
    ["campaign","copy space at top","Layout"],
  ];
  for(const [template,detail,heading] of cases){
    const original="Lumi; "+detail+"; soft light; no additions";
    const result=enhancePrompt(original,template,"en");
    expect(result).toContain(heading+" — ");
    expect(result.replace(/^[^\n]+? — /gm,"").replaceAll("\n"," ")).toEqual(original);
    expect(enhancePrompt(result,template,"en")).toBe(result);
  }
});

test("exclusion lists retain their exact scope across lines and semicolons",()=>{
  for(const list of [
    "No people;\nlogo; soft lighting\nstanding figures",
    "Negative prompt:\n- trees\n- signage; brand text; lighting",
    "Without:\npeople\ntext\nsoft light",
    "بلاش ناس؛شعار؛إضاءة خلفية\nأطفال",
    "من غير كتابة\nشعار «نور»؛ضوء قوي",
    "متغيرش الشعار؛إضاءة؛اللون ٢",
  ]){
    const result=enhancePrompt(list,"photo","en");
    expect(result).toMatch(/^(Required|شروط أساسية) — /);
    expect(result.slice(result.indexOf(" — ")+3)).toBe(list);
    expect(enhancePrompt(result,"product","ar")).toBe(result);
  }
  expect(enhancePrompt("Camera; no people; logo\nsoft light","photo","en"))
    .toBe("Composition — Camera;\nRequired — no people; logo\nsoft light");
});

test("Arabic boundaries separate placement from substrings",()=>{
  for(const text of ["تصوير لاعبين في الملعب","صور خلفية للمنتج","شارع المواقف","صورة جميلة"]){
    expect(enhancePrompt(text,"photo","ar")).toBe("الموضوع — "+text);
  }
  expect(enhancePrompt("كرة بين لاعبين","photo","ar")).toBe("الموقع — كرة بين لاعبين");
});

test("quoted content never supplies instructions or changes heading language",()=>{
  for(const text of ['logo “Standing Tall”','logo "No light; standing, behind"',"logo 'Sitting'",
    "logo «لا تقف خلف اللاعبين؛إضاءة»","logo “Don't move”"]){
    expect(enhancePrompt(text,"campaign","ar")).toBe("Brand & copy — "+text);
  }
  expect(enhancePrompt("الشعار «Standing Tall»؛إضاءة دافئة","photo","ar"))
    .toBe("العلامة والنص — الشعار «Standing Tall»؛\nالإضاءة — إضاءة دافئة");
  for(const text of ["logo “Standing Tall", "«لا تغيّر النص»", "Vase (blue; logo"]){
    expect(enhancePrompt(text,"photo","en")).toBe(text);
  }
});

test("Egyptian assignments, tight punctuation, quoted prices and names",()=>{
  const text="منى ماسكة قبعة،عمر ماسك نظارة؛دينا لابسة فستان،كريم لابس بدلة،إضاءة ناعمة،متغيرش «N° ٢،٤٠٠»";
  expect(enhancePrompt(text,"fashion","ar")).toBe(
    "الحركة — منى ماسكة قبعة،\nعمر ماسك نظارة؛\nدينا لابسة فستان،\nكريم لابس بدلة،\nالإضاءة — إضاءة ناعمة،\nشروط أساسية — متغيرش «N° ٢،٤٠٠»");
  expect(enhancePrompt("ليلى ماسكة قبعة وسامي ماسك نظارة","photo","ar"))
    .toBe("الحركة — ليلى ماسكة قبعة\nوسامي ماسك نظارة");
  expect(enhancePrompt("ليلى ماسكة ورد وسامي ماسك نظارة","photo","ar"))
    .toBe("الحركة — ليلى ماسكة ورد\nوسامي ماسك نظارة");
  expect(enhancePrompt("مجموعة،ورد،قماش","photo","ar")).toContain("مجموعة،ورد،قماش");
});

async function studio(page:Page,generate=false,ar=false){
  let owner="a".repeat(64);
  let submissions=0;
  await page.route("**/api/**",route=>{
    const path=new URL(route.request().url()).pathname;
    if(path==="/api/browser-scope")return route.fulfill({json:{owner}});
    if(generate && path==="/api/generation"){
      if(route.request().method()==="GET")return route.fulfill({json:{
        mode:"sandbox",credits:{available:100,reserved:0},projects:[{id:"p",name:"Studio"}],
        availableModels:["flux-schnell"],jobs:[],batches:[],
      }});
      submissions++;
      expect(route.request().postDataJSON().action).toBe("quote");
      return route.fulfill({json:{id:"q",credits:4,expiresAt:new Date(Date.now()+300000).toISOString()}});
    }
    return route.fulfill({status:404,json:{}});
  });
  await page.goto("/"+(ar?"ar":"en")+"/image?view="+(generate?"generate":"draft"));
  return {
    prompt:page.locator('textarea[name="prompt"]').first(),
    open:page.getByRole("button",{name:ar?"تحسين الوصف":"Enhance Prompt"}),
    preview:page.locator(".prompt-preview textarea"),
    apply:page.getByRole("button",{name:ar?"تطبيق":"Apply",exact:true}),
    submissions:()=>submissions,
    switchAccount:async()=>{owner="b".repeat(64);await page.evaluate(()=>window.dispatchEvent(new Event("focus")));},
  };
}

test("preview, template changes, cancel, manual edit, repeat, restore and safe length",async({page})=>{
  const {prompt,open,preview,apply}=await studio(page);
  const input="Vega, matte metal, soft light, no text";
  await prompt.fill(input);
  await open.click();
  await page.getByRole("combobox",{name:"Template",exact:true}).selectOption("product");
  expect(await preview.inputValue()).toContain("Finish — matte metal");
  await page.getByRole("button",{name:"Cancel",exact:true}).click();
  await expect(prompt).toHaveValue(input);
  await open.click();
  await preview.fill("Product — Vega, matte metal, no text");
  await apply.click();
  await expect(prompt).toHaveValue("Product — Vega, matte metal, no text");
  await open.click();
  await expect(apply).toBeDisabled();
  await page.keyboard.press("Escape");
  await page.getByRole("button",{name:"Restore Original"}).click();
  await expect(prompt).toHaveValue(input);
  await prompt.fill("x".repeat(1800));
  await open.click();
  await expect(apply).toBeDisabled();
  expect(await preview.inputValue()).toContain("x".repeat(1800));
  await preview.fill("x".repeat(1799));
  await expect(apply).toBeEnabled();
});

test("only applying or restoring invalidates active Image Studio quotes",async({page})=>{
  const {prompt,open,preview,apply,submissions}=await studio(page,true);
  await prompt.fill("Glass, soft light");
  const review=page.getByRole("button",{name:"Review quote"});
  const confirm=page.getByRole("button",{name:"Confirm and queue"});
  await review.click();
  await expect(confirm).toBeVisible();
  await open.click();
  await preview.fill("new draft");
  await page.keyboard.press("Escape");
  await expect(confirm).toBeVisible();
  await open.click();
  await apply.click();
  await expect(confirm).toHaveCount(0);
  await review.click();
  await expect(confirm).toBeVisible();
  await page.getByRole("button",{name:"Restore Original"}).click();
  await expect(confirm).toHaveCount(0);
  await expect(prompt).toHaveValue("Glass, soft light");
  expect(submissions()).toBe(2);
});

test("Arabic mobile preview and undo disappear on account change",async({page})=>{
  await page.setViewportSize({width:375,height:812});
  const {prompt,open,preview,apply,switchAccount}=await studio(page,false,true);
  const text="ليلى تحمل قبعة، سامي يحمل نظارة، إضاءة دافئة";
  await prompt.fill(text);
  await open.click();
  await expect(page.locator(".prompt-preview")).toHaveAttribute("dir","rtl");
  expect(await preview.inputValue()).toContain("ليلى تحمل قبعة،\nسامي يحمل نظارة");
  expect(await page.locator(".prompt-preview").evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
  await apply.click();
  await expect(page.getByRole("button",{name:"استعادة الأصل"})).toBeVisible();
  await open.click();
  await switchAccount();
  await expect(preview).toHaveCount(0);
  await expect(prompt).toHaveValue("");
  await expect(page.getByRole("button",{name:"استعادة الأصل"})).toHaveCount(0);
});
