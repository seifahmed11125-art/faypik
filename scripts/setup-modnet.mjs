// Run from the project root with Node 22+, curl and tar. No install hooks.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const cache = "backups/modnet-review";
const dest = "public/modnet-assets";
mkdirSync(cache,{recursive:true});
mkdirSync(dest,{recursive:true});
function asset(name, url, hash, publish=true) {
  const file = join(cache,name);
  if (!existsSync(file)) execFileSync("curl",["-q","--proto","=https","--proto-redir","=https","-fsSL",url,"-o",file]);
  const sri = hash.startsWith("sha512-");
  const actual = createHash(sri?"sha512":"sha256").update(readFileSync(file)).digest(sri?"base64":"hex");
  if ((sri?"sha512-"+actual:actual) !== hash) throw Error("Integrity failure. Inspect and remove "+file+" before retrying.");
  if (publish) copyFileSync(file,join(dest,name));
}
const ort="https://raw.githubusercontent.com/microsoft/onnxruntime/v1.22.0/";
asset("LICENSE",ort+"LICENSE","2f07c72751aed99790b8a4869cf2311df85a860b22ded05fa22803587a48922c");
asset("ThirdPartyNotices.txt",ort+"ThirdPartyNotices.txt","e9e90971a8e75a9a8ac0c6412e29c1202d079998389915aa485f46c816c3b4cc");
asset("MODNet-LICENSE.txt","https://raw.githubusercontent.com/ZHKKKe/MODNet/master/LICENSE","c71d239df91726fc519c6eb72d318ec65820627232b2f796219e87dcf35d0ab4");
const archive="onnxruntime-web-1.22.0.tgz";
asset(archive,"https://registry.npmjs.org/onnxruntime-web/-/"+archive,"sha512-Ud/+EBo6mhuaQWt/OjaOk0iNWjXqJoeeMFr6xQEERZdIZH2OWpGzuujz7lfuOBjUa6TEE/sc4nb7Da5dNL34fg==",false);
execFileSync("tar",["-xf",join(cache,archive),"-C",dest,"--strip-components=2","package/dist/ort.wasm.min.mjs","package/dist/ort-wasm-simd-threaded.mjs","package/dist/ort-wasm-simd-threaded.wasm"]);
const model="https://huggingface.co/Xenova/modnet/resolve/fa2fa546052fba4c08921230a26cc69a333fca12/onnx/";
asset("model.onnx",model+"model.onnx","07c308cf0fc7e6e8b2065a12ed7fc07e1de8febb7dc7839d7b7f15dd66584df9");
if (process.argv.includes("--compare")) {
  asset("model_quantized.onnx",model+"model_quantized.onnx","92e49898c3e05a6d7a944fc67a8cb87c4aad754ffb6ebd949528c7d1105fee3a");
  asset("obama.jpg","https://upload.wikimedia.org/wikipedia/commons/8/8d/President_Barack_Obama.jpg","744dd848fbb0584229169e01c4944664957c62495fb9e8af514a088ebca43e19",false);
  asset("astronaut.png","https://raw.githubusercontent.com/scikit-image/scikit-image/v0.21.0/skimage/data/astronaut.png","88431cd9653ccd539741b555fb0a46b61558b301d4110412b5bc28b5e3ea6cb5",false);
}
