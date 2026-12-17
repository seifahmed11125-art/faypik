import { models } from "../lib/generation";
import { href, type Locale } from "../lib/routes";

// Short-lived, same-tab handoff. Keep private campaign text out of URLs and server logs.
import type { BrowserScope } from "./browser-scope";
let pending: { owner:string; token: string; prompt: string } | undefined;

export function clearTransfer(){ pending=undefined; }

function transfer(scope:BrowserScope,prompt:string) {
  scope.signal.throwIfAborted();
  const token = crypto.randomUUID();
  pending = { owner:scope.owner, token, prompt };
  setTimeout(()=>{if(pending?.token===token) clearTransfer();},60000);
  return token;
}

export function studioDraft(scope:BrowserScope,locale:Locale,kind:"image"|"video",prompt:string) {
  return href(locale,kind,{view:"draft",transfer:transfer(scope,prompt)});
}

export function imageDraft(scope:BrowserScope, locale: Locale, prompt: string, ratio: string, project?: string) {
  const token=transfer(scope,prompt);
  return href(locale, "image", {
    model: models["flux-schnell"].label, view: "draft", ratio, transfer: token,
    ...(project ? { project } : {}),
  });
}

export function transferredPrompt(scope:BrowserScope, token: string | null) {
  if(pending && pending.owner!==scope.owner) clearTransfer();
  return pending && pending.token === token ? pending.prompt : "";
}
