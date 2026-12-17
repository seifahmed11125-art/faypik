import {test,expect} from "@playwright/test";
import sharp from "sharp";

const copy="اكتشف  عالم الإبداع!\n12,500,000 جنيه | خصم ٥٠٪ | FILUMA | ديسمبر 2027\nالسعر: 12,500,000 جنيه.\nFILUMA — تصميم عربي (2027)\nإطلالةٌ مُميّزة، وتجربة لا تُنسى!";
for(const ar of [true,false]) test("Canvas bilingual PNG "+(ar?"ar":"en"),async({page},info)=>{
  await page.route("**/*",route=>new URL(route.request().url()).hostname==="127.0.0.1" ? route.continue():route.abort());
  const runs:{text:string;dir:string}[]=[];
  await page.exposeFunction("captureLine",(text:string,dir:string)=>runs.push({text,dir}));
  await page.addInitScript(()=>{
    const draw=CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText=function(...args:Parameters<typeof draw>) {
      if(this.canvas.isConnected)
        (window as Window & {captureLine?:(text:string,dir:string)=>void}).captureLine?.(args[0],this.direction);
      draw.call(this,...args);
    };
  });
  await page.goto(ar?"/ar/canvas":"/en/canvas");
  const label=(en:string,arabic:string)=>page.getByRole(en==="Font"||en==="Local designs"?"combobox":en==="Design name"||en==="Text content"?"textbox":"spinbutton",{name:ar?arabic:en,exact:true});
  const button=(en:string,arabic:string)=>page.getByRole("button",{name:ar?arabic:en,exact:true});
  await label("Design name","اسم التصميم").fill("Fidelity");
  await button("Text","نص").click();
  const input=label("Text content","محتوى النص");
  await input.fill(copy);
  await label("Layer height","ارتفاع الطبقة").fill("760");
  await label("Font size","حجم الخط").fill("65");
  await label("Font","الخط").selectOption("Tahoma");
  await button("Right","يمين").click();
  const canvas=page.locator(".ad-paper canvas");
  const output=button("Export","تصدير");
  await expect(output).toBeEnabled();
  const [download]=await Promise.all([page.waitForEvent("download"),output.click()]);
  const file=info.outputPath("export.png");
  await download.saveAs(file);
  await page.screenshot({path:info.outputPath("editor.png")});
  const pixels=async()=>canvas.evaluate(c=>(c as HTMLCanvasElement).toDataURL().split(",")[1]);
  expect(runs).toContainEqual({text:"اكتشف  عالم الإبداع!",dir:"rtl"});
  expect(runs).toContainEqual({text:"ديسمبر 2027",dir:"rtl"});
  expect(runs.some(line=>line.text.includes("خصم ٥٠٪") && line.dir==="rtl")).toBe(true);
  const preview=await pixels();
  const raw=await sharp(file).removeAlpha().raw().toBuffer({resolveWithObject:true});
  expect([raw.info.width,raw.info.height]).toEqual([1080,1080]);
  // No visible ink touches the text layer clip. 
  let rows=0,last=-10;
  for(let y=160;y<920;y++) {
    let right=-1;
    for(let x=108;x<972;x++) if(raw.data[(y*1080+x)*3]>100) right=x;
    if(right<0) continue;
    if(y-last>10) rows++;
    last=y;
    if(right>=971 || y===160 || y===919) throw Error("ink at clip edge");
  }
  expect(rows).toBeGreaterThanOrEqual(5);
  expect(raw.data.equals(await sharp(Buffer.from(preview,"base64")).removeAlpha().raw().toBuffer())).toBe(true);
  await button("Save locally","حفظ محلي").click();
  await expect(page.locator(".ad-save")).toBeEnabled();
  await expect(label("Local designs","تصاميم محلية").locator("option")).toContainText(["Fidelity"]);
  await page.reload();
  await label("Local designs","تصاميم محلية").selectOption({label:"Fidelity"});
  await page.locator(".ad-layers button").first().click();
  await expect(input).toHaveValue(copy);
  await expect.poll(async()=>await pixels()===preview).toBe(true);
});

test("Canvas waits for font readiness and preserves isolated prices",async({page},info)=>{
  await page.goto("/en/canvas");
  await page.getByRole("button",{name:"Text",exact:true}).click();
  const input=page.getByRole("textbox",{name:"Text content"});
  const output=page.getByRole("button",{name:"Export",exact:true});
  await expect(output).toBeEnabled();
  await page.evaluate(()=>{
    const load=document.fonts.load.bind(document.fonts);
    const delay=new Promise<void>(resolve=>window.addEventListener("release-font",()=>resolve(),{once:true}));
    document.fonts.load=async(...args)=>{await delay;return load(...args);};
  });
  const price="السعر: \u206612,500,000\u2069 جنيه!";
  await input.fill(price);
  await expect(output).toBeDisabled();
  await page.evaluate(()=>window.dispatchEvent(new Event("release-font")));
  await expect(output).toBeEnabled();
  await expect(input).toHaveValue(price);
  const [download]=await Promise.all([page.waitForEvent("download"),output.click()]);
  await download.saveAs(info.outputPath("price.png"));
});
