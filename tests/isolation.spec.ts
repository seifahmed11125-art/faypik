import { expect, test, type Page } from "@playwright/test";
import { emptyBrandKit } from "../lib/brand-kit";

const a="a".repeat(64), b="b".repeat(64), otherWorkspace="c".repeat(64);
const recheck=(page:Page)=>page.evaluate(()=>window.dispatchEvent(new Event("focus")));

test("guest store ignores unowned legacy projects, brand media and Canvas without deleting them",async({page})=>{
  const response=await page.request.get("/api/browser-scope");
  expect(response.headers()["cache-control"]).toContain("no-store");
  expect(await response.json()).toEqual({owner:"guest"});
  await page.goto("/en/pricing");
  await page.evaluate(async kit=>{
    localStorage.setItem("filuma-projects-v1",JSON.stringify([{id:"1",name:"Legacy",drafts:[]}]));
    localStorage.setItem("filuma-brand-v1",JSON.stringify(kit));
    await new Promise<void>((resolve,reject)=>{
      const req=indexedDB.open("filuma-canvas",1);
      req.onupgradeneeded=()=>req.result.createObjectStore("names",{keyPath:"id"}).put({id:"x",name:"Legacy"});
      req.onsuccess=()=>{req.result.close(); resolve();};
      req.onerror=()=>reject(req.error);
    });
  },{...emptyBrandKit,name:"Legacy",media:{logo:"data:image/png;base64,AA=="}});
  await page.goto("/en/projects");
  await page.getByLabel("Project name").fill("Guest project");
  await page.getByRole("button",{name:"Create project"}).click();
  await expect(page.getByText("Guest project",{exact:true})).toBeVisible();
  await expect(page.getByText("Legacy",{exact:true})).toHaveCount(0);
  await page.goto("/en/brand");
  await expect(page.getByLabel("Brand name")).toHaveValue("");
  await expect(page.getByAltText("Brand logo")).toHaveCount(0);
  await page.goto("/en/canvas");
  await expect(page.getByLabel("Local designs")).toBeVisible();
  await expect(page.getByLabel("Local designs")).not.toContainText("Legacy");
  expect(await page.evaluate(async()=>[
    JSON.parse(localStorage.getItem("filuma-brand-v1")!).name,
    JSON.parse(localStorage.getItem("filuma-projects-v1")!)[0].name,
    await new Promise<string>(resolve=>{
      const req=indexedDB.open("filuma-canvas");
      req.onsuccess=()=>{
        const row=req.result.transaction("names").objectStore("names").get("x");
        row.onsuccess=()=>{req.result.close();resolve(row.result.name);};
      };
    })
  ])).toEqual(["Legacy","Legacy","Legacy"]);
});

test("same browser Canvas partitions guest, two accounts and a workspace switch, then locks on network loss",async({page})=>{
  let owner="guest";
  await page.route("**/api/browser-scope",r=>owner?r.fulfill({json:{owner}}):r.abort());
  await page.route("**/api/brand",r=>r.fulfill({json:{ready:true,kit:null}}));
  await page.goto("/en/canvas");
  const designs=page.getByLabel("Local designs");
  const name=page.getByLabel("Design name");
  async function save(title:string){
    await name.fill(title);
    await page.getByRole("button",{name:"Save locally"}).click();
    await expect(designs).toContainText(title);
  }
  await save("Guest design");
  for(const [id,title] of [[a,"First design"],[b,"Second design"],[otherWorkspace,"Third design"]]){
    owner=id;await recheck(page);
    await expect(name).toHaveValue("");
    await save(title);
    await expect(designs.locator("option")).toHaveCount(2);
  }
  owner=a;await recheck(page);
  await designs.selectOption({label:"First design"});
  await expect(name).toHaveValue("First design");
  await expect(designs).not.toContainText("Second design");
  owner="";await recheck(page);
  await expect(page.locator("main").getByRole("alert")).toContainText("verification failed");
  await expect(name).toHaveCount(0);
  owner="guest";await page.reload();
  await expect(designs).toContainText("Guest design");
  await expect(designs).not.toContainText("First design");
});

test("account tab logout and login reset projects and unsaved Studio references in other tabs",async({context,page})=>{
  let owner=a;
  await context.route("**/api/browser-scope",r=>r.fulfill({json:{owner}}));
  await context.route("**/api/account",r=>{
    if(r.request().method()==="POST"){
      owner=r.request().postDataJSON().action==="logout"?"guest":b;
      return r.fulfill({json:{ok:true}});
    }
    return owner==="guest"?r.fulfill({status:401,json:{error:"sign_in_required"}}):r.fulfill({json:{ready:true,email:"operator@example.org"}});
  });
  await context.route("**/api/workspace",r=>{
    const id=r.request().headers()["x-filuma-owner"];
    return r.fulfill({json:{ready:true,projects:[{id,name:id===a?"A only":"B only",drafts:[],archived:false}],favorites:[]}});
  });
  await context.route("**/api/brand",r=>r.fulfill({json:{ready:true,kit:null}}));
  await page.goto("/en/projects");
  await expect(page.getByText("A only",{exact:true})).toBeVisible();
  const studio=await context.newPage();
  await studio.addInitScript(()=>{
    const revoke=URL.revokeObjectURL;
    URL.revokeObjectURL=url=>{document.body.dataset.revoked="yes";revoke(url);};
  });
  await studio.goto("/en/image");
  const prompt=studio.locator("#creative-prompt");
  await prompt.fill("Confidential concept");
  await studio.getByLabel("Reference image").setInputFiles("public/art/concept-0.webp");
  await expect(studio.getByLabel("Remove reference")).toBeVisible();
  const account=await context.newPage();
  await account.goto("/en/account");
  await account.getByRole("button",{name:"Sign out"}).click();
  await expect(page.getByText("A only",{exact:true})).toHaveCount(0);
  await expect(prompt).toHaveValue("");
  await expect(studio.locator("body")).toHaveAttribute("data-revoked","yes");
  await expect(studio.getByLabel("Remove reference")).toHaveCount(0);
  await account.getByLabel("Email",{exact:true}).fill("second@example.org");
  await account.getByLabel("Password",{exact:true}).fill("mock-only-password");
  await account.getByRole("button",{name:"Sign in"}).click();
  await expect(page.getByText("B only",{exact:true})).toBeVisible();
  await expect(page.getByText("A only",{exact:true})).toHaveCount(0);
});

test("late brand response, cloud failure and rejected identity never load another kit",async({page})=>{
  let owner=a;
  let release!:()=>void;
  const wait=new Promise<void>(resolve=>{release=resolve;});
  await page.addInitScript(kit=>localStorage.setItem("filuma:v2:guest:filuma-brand-v1",JSON.stringify(kit)),{...emptyBrandKit,name:"Guest only"});
  await page.route("**/api/browser-scope",r=>owner?r.fulfill({json:{owner}}):r.fulfill({status:401,json:{error:"sign_in_required"}}));
  await page.route("**/api/brand",async r=>{
    const id=r.request().headers()["x-filuma-owner"];
    if(id===a) await wait;
    if(id===otherWorkspace) return r.abort();
    await r.fulfill({json:{ready:true,kit:{...emptyBrandKit,name:id===a?"Old kit":"Current kit"}}});
  });
  const started=page.waitForRequest("**/api/brand");
  await page.goto("/en/brand");await started;
  owner=b;await recheck(page);
  const field=page.getByLabel("Brand name");
  await expect(field).toHaveValue("Current kit");
  release();
  await expect(field).toHaveValue("Current kit");
  owner=otherWorkspace;await recheck(page);
  await expect(page.locator("main").getByRole("alert")).toContainText("Could not load");
  await expect(field).toHaveValue("");
  owner="";await recheck(page);
  await expect(page.locator("main").getByRole("alert")).toContainText("verification failed");
  await expect(field).toHaveCount(0);
});


test("rejected workspace binding hides drafts even with a guest cache",async({page})=>{
  await page.addInitScript(()=>localStorage.setItem("filuma:v2:guest:filuma-projects-v1",JSON.stringify([{id:"guest",name:"Guest cache",drafts:[]}])));
  await page.route("**/api/browser-scope",r=>r.fulfill({json:{owner:a}}));
  await page.route("**/api/workspace",r=>r.fulfill({status:409,json:{error:"workspace_changed"}}));
  await page.goto("/en/projects");
  await expect(page.locator("main").getByRole("alert")).toContainText("verification failed");
  await expect(page.getByText("Guest cache")).toHaveCount(0);
  await expect(page.getByLabel("Project name")).toHaveCount(0);
});
