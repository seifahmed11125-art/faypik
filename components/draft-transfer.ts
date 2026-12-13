import { models } from "../lib/generation";
import { href, type Locale } from "../lib/routes";

// Short-lived, same-tab handoff. Keep private campaign text out of URLs and server logs.
let pending: { token: string; prompt: string } | undefined;

export function imageDraft(locale: Locale, prompt: string, ratio: string, project?: string) {
  const token = crypto.randomUUID();
  pending = { token, prompt };
  return href(locale, "image", {
    model: models["flux-schnell"].label, view: "draft", ratio, transfer: token,
    ...(project ? { project } : {}),
  });
}

export function transferredPrompt(token: string | null) {
  return pending && pending.token === token ? pending.prompt : "";
}
