import {expect,test,type Page} from "@playwright/test";
import sharp from "sharp";

async function fixture(width=320,height=320){
  const pixels=Buffer.alloc(width*height*4);
  for(let i=0;i<pixels.length;i+=4){
    pixels[i]=180;pixels[i+1]=40;pixels[i+2]=110;
    pixels[i+3]=i<pixels.length/2?0:128;
  }
  return {name:"alpha.png",mimeType:"image/png",buffer:await sharp(pixels,{raw:{width,height,channels:4}}).png().toBuffer()};
}
const button=(page:Page,name:string)=>page.getByRole("button",{name,exact:true});

for(const format of ["jpeg","webp"])test("independent transparent and half-alpha pixels against "+format,async({page})=>{
  await page.goto("/en/image-tools?tool=convert");
  await page.locator(".iw input[type=file]").setInputFiles(await fixture());
  await page.getByLabel("Output format").selectOption(format);
  await button(page,"Convert image").click();
  await button(page,"Actual size").click();
  const output=page.getByAltText("Output preview");
  await expect(output).toBeVisible();
  // Sample both halves well away from the divider and labels. Decode each
  // individual image independently, including the browser's lossy codec.
  for(const bg of ["Dark background","White background","Checkerboard"]){
    await button(page,bg).click();
    const frame=page.locator(".iw-frame");
    const points=[82,238].flatMap(y=>[71,82,227,238].map(x=>({x,y})));
    // Measure the browser's actual background at each sample (the conic
    // checker pattern can rasterize differently across display scales).
    const background=await sharp(await frame.screenshot({animations:"disabled",style:".iw-frame img{visibility:hidden!important}"})).removeAlpha().raw().toBuffer({resolveWithObject:true});
    const colors=points.map(({x,y})=>{
      const offset=(y*background.info.width+x)*3;
      return Array.from(background.data.subarray(offset,offset+3));
    });
    if(bg==="Checkerboard")expect(new Set(colors.map(c=>c[0])).size).toBeGreaterThan(1);
    const refs=await frame.evaluate(async(el,{points,colors})=>{
      const canvas=document.createElement("canvas");canvas.width=canvas.height=320;
      const ctx=canvas.getContext("2d")!;
      return Promise.all(Array.from(el.querySelectorAll("img")).map(async img=>{
        await img.decode();
        points.forEach(({x,y},i)=>{
          ctx.fillStyle="rgb("+colors[i].join(",")+")";
          ctx.fillRect(x,y,1,1);
        });
        ctx.drawImage(img,0,0);
        return points.map(({x,y})=>Array.from(ctx.getImageData(x,y,1,1).data.slice(0,3)));
      }));
    },{points,colors});
    for(const [name,split] of [["After",0],["Compare",50],["Before",100]] as const){
      await button(page,name).click();
      await expect(page.locator(".iw-wipe")).toHaveValue(String(split));
      const {data,info}=await sharp(await frame.screenshot({animations:"disabled"})).removeAlpha().raw().toBuffer({resolveWithObject:true});
      points.forEach(({x,y},i)=>{
        const expected=refs[x<320*split/100?1:0][i];
        for(let c=0;c<3;c++)expect(Math.abs(data[(y*info.width+x)*3+c]-expected[c]),[bg,name,x,y,c].join(" ")).toBeLessThanOrEqual(2);
      });
    }
  }
});

test("only geometrically exact resize comparisons survive Fit or Fill",async({page})=>{
  await page.goto("/en/image-tools");
  for(const [w,h,outW,outH,aligned] of [[2,2,1,2,false],[200,2,99,1,false],[200,2,100,1,true],[1200,800,600,401,false],[1200,800,600,400,true]] as const){
    await page.locator(".iw input[type=file]").setInputFiles(await fixture(w,h));
    await expect(page.getByLabel("Output width")).toHaveValue(String(w));
    await button(page,"Lock aspect ratio").click();
    await page.getByLabel("Output width").fill(String(outW));
    await page.getByLabel("Output height").fill(String(outH));
    for(const mode of ["Fit","Fill"]){
      await button(page,mode).click();
      await button(page,"Resize image").click();
      await expect(page.getByAltText("Output preview")).toHaveCount(1);
      await expect(page.locator(".iw-wipe")).toHaveCount(aligned?1:0);
      await expect(page.getByAltText("Original image")).toHaveCount(aligned?1:0);
      await button(page,"Edit original").click();
    }
  }
});

test("same-tool via changes and history never reuse revoked previews or downloads",async({page})=>{
  await page.goto("/en/image-tools?tool=convert");
  const input=page.locator(".iw input[type=file]");
  await input.setInputFiles(await fixture());
  await button(page,"Convert image").click();
  const result=page.getByAltText("Output preview");
  await expect(result).toBeVisible();
  const url=await result.getAttribute("src");
  await page.evaluate(()=>history.pushState(null,"","?tool=convert&via=local"));
  await expect(page.locator(".iw [role=alert]")).toContainText("expired");
  await expect(page.locator(".iw-frame,.iw-next,.iw-action")).toHaveCount(0);
  expect(await page.evaluate(u=>fetch(u!).then(()=>true,()=>false),url)).toBe(false);
  await input.setInputFiles(await fixture(160,160));
  await button(page,"Convert image").click();
  const pending=page.waitForEvent("download");
  await button(page,"Download WEBP").click();
  expect(await sharp(await (await pending).path()).metadata()).toMatchObject({width:160,height:160});
  await page.goBack();
  await expect(page.locator(".iw-drop")).toBeVisible();
  await page.goForward();
  await expect(page.locator(".iw [role=alert]")).toContainText("expired");
  await expect(page.locator(".iw-frame,.iw-next,.iw-action")).toHaveCount(0);
});
test.describe("crop navigation",()=>{
  test.use({hasTouch:true});
  for(const touch of [false,true])test(touch?"touch pans without changing crop":"desktop pan and keyboard reset",async({page})=>{
    await page.setViewportSize(touch?{width:375,height:812}:{width:1320,height:850});
    await page.goto("/en/image-tools?tool=crop");
    await page.locator(".iw-sample").click();
    await page.locator(".iw-ratios button").nth(1).click();
    await page.getByText("Exact crop coordinates").click();
    const selection=()=>page.locator(".iw-info input").evaluateAll(inputs=>inputs.map(i=>(i as HTMLInputElement).value));
    const before=await selection();
    expect(before).toHaveLength(4);
    for(let i=0;i<5;i++)await button(page,"Zoom in").click();
    const pan=button(page,"Pan image");
    await pan.press("Space");
    await expect(pan).toHaveAttribute("aria-pressed","true");
    const stage=page.locator(".iw-stage");
    await stage.evaluate(el=>el.scrollIntoView({block:"center"}));
    const rect=(await stage.boundingBox())!;
    const x=rect.x+rect.width*.6,y=rect.y+rect.height*.6;
    if(touch){
      const session=await page.context().newCDPSession(page);
      await session.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x,y}]});
      await session.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[{x:x-85,y:y-73}]});
      await session.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
      await session.detach();
    }else{
      await page.mouse.move(x,y);await page.mouse.down();
      await page.mouse.move(x-85,y-73,{steps:5});await page.mouse.up();
    }
    await expect.poll(()=>stage.evaluate(el=>Math.min(el.scrollLeft,el.scrollTop))).toBeGreaterThan(40);
    expect(await selection()).toEqual(before);
    await button(page,"Fit to view").click();
    await button(page,"Reset").click();
    expect(await selection()).toEqual(["0","0","508","508"]);
  });
});

for(const locale of ["en","ar"])test("reachable mobile results and actions "+locale,async({page})=>{
  await page.goto("/"+locale+"/image-tools?tool=convert");
  await page.locator(".iw input[type=file]").setInputFiles(await fixture());
  await page.locator(".iw-frame").waitFor();
  await page.locator(".iw-action button").click();
  await page.locator(".iw-continue").waitFor();
  for(const width of [320,375,390,430]){
    await page.setViewportSize({width,height:812});
    await page.evaluate(()=>scrollTo(0,0));
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    expect(await page.locator(".iw-action").evaluate(el=>getComputedStyle(el).backgroundColor)).toBe("rgb(20, 21, 31)");
    for(const el of await page.locator(".iw-action button,.iw-revise button,.iw-continue,.iw-next button").all()){
      await el.evaluate(node=>node.scrollIntoView({block:"center"}));
      expect(await el.evaluate(node=>{
        const r=node.getBoundingClientRect();
        return r.left>=0&&r.right<=innerWidth&&r.bottom<=innerHeight&&r.top>=0&&[3,r.height-3].every(y=>node.contains(document.elementFromPoint(r.left+r.width/2,r.top+y)));
      }),locale+" "+width+" "+await el.innerText()).toBe(true);
    }
  }
});
