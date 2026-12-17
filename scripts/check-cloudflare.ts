import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { parseEnv } from "node:util";

function scan() {
  const file=".env.local";
  const git=(...args:string[])=>execFileSync("git",args,{stdio:["ignore","pipe","ignore"],maxBuffer:32*1024*1024});
  git("check-ignore","-q","--",file);
  if (git("ls-files","--",file,".credentials").length) throw Error();
  const env=parseEnv(readFileSync(file,"utf8"));
  const names=["CLOUDFLARE_ACCOUNT_ID","CLOUDFLARE_API_TOKEN"];
  const secrets=names.map(name=>env[name]).filter((value):value is string=>!!value);
  const markers=names.map(name=>process.env[name]).filter((value):value is string=>!!value);
  const changes=git("diff","HEAD","--binary");
  if ([...secrets,...markers].some(value=>changes.includes(value))) throw Error();
  const root=".next/static";
  const files=readdirSync(root,{recursive:true,withFileTypes:true}).filter(f=>f.isFile());
  if (!files.length) throw Error();
  for (const f of files) {
    const buffer=readFileSync(join(f.parentPath,f.name));
    if ([...names,...markers,...secrets].some(value=>buffer.includes(value))) throw Error();
  }
  if (markers.length===2) console.log("Environment markers absent from Git changes and client assets.");
  console.log("Git exclusions and",files.length,"client assets checked.",secrets.length===2?
    "Both credential values checked against tracked changes and client assets.":"Credential value check incomplete. Setup required.");
  if (secrets.length!==2) process.exitCode=2;
}
try { scan(); } catch { console.error("Secret check failed. Stop and inspect locally."); process.exitCode=1; }
