/**
 * Provider contract check for advanced settings. No network, no paid call, no credentials.
 * Run: npm run test:provider
 */
import { falBody, type ProviderJob } from "../lib/server/provider";

const base: ProviderJob = {
  id: "00000000-0000-0000-0000-000000000000",
  model_id: "wan-22",
  prompt: "test prompt",
  ratio: "16:9",
  provider_request_id: null,
  attempts: 0,
};

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error("ASSERTION FAILED: " + message);
}

const video = falBody({ ...base, seed: 42, negative_prompt: "blur, watermark" }) as Record<string, unknown>;
assert(video.seed === 42, "Wan2.2 payload carries the seed");
assert(video.negative_prompt === "blur, watermark", "Wan2.2 payload carries the negative prompt");

const videoPlain = falBody(base) as Record<string, unknown>;
assert(!("seed" in videoPlain) && !("negative_prompt" in videoPlain), "Wan2.2 payload omits unset advanced fields");

const image = falBody({ ...base, model_id: "flux-schnell", seed: 7 }) as Record<string, unknown>;
assert(image.seed === 7, "FLUX payload carries the seed");
assert(!("negative_prompt" in image), "FLUX payload never sends an unsupported negative prompt");

const edit = falBody({ ...base, model_id: "flux-edit", seed: 9 }, "data:image/png;base64,AAAA") as Record<string, unknown>;
assert(edit.seed === 9 && typeof edit.image_url === "string", "image-to-image keeps seed and the reference input");

const upscale = falBody({ ...base, model_id: "aura-sr" }, "data:image/png;base64,AAAA") as Record<string, unknown>;
assert(!("seed" in upscale), "upscaling never sends a seed");

console.log("PROVIDER CONTRACT PASSED: advanced fields are sent only where supported.");
