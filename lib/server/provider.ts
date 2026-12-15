import { executableRoute, providerRoute } from "./provider-route";
import { readFile } from "node:fs/promises";
import { models, type Mode, type ModelId } from "../generation";
import { authorizeDispatch } from "./financial-guard";
import { required } from "./config";
import { referenceImage } from "./files";
import { Problem } from "./config";

export type ProviderJob = { lease_token?: string; id: string; model_id: ModelId; prompt: string; ratio: string; provider_request_id: string | null; attempts: number; seed?: number | null; negative_prompt?: string | null; workspace_id?: string; reference_asset_id?: string | null };
type Poll = { state: "queued" | "running" } | { state: "succeeded"; bytes: Buffer; type: "image/png" | "image/webp" | "video/mp4"; extension: string; billableUnits?: string };
export class ProviderRejected extends Error {}

const queue = "https://queue.fal.run";
const providerId = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function falBody(job: ProviderJob, reference?: string): Record<string, unknown> {
  const {capabilities}=providerRoute("fal",job.model_id);
  if(!(capabilities.ratios as readonly string[]).includes(job.ratio) ||
    capabilities.reference!==Boolean(reference) || (job.seed!=null && !capabilities.seed) ||
    (job.negative_prompt && !capabilities.negative)) throw new ProviderRejected("unsupported_configuration");
  if (job.model_id === "wan-22") {
    return {
      prompt: job.prompt,
      ...(job.seed !== null && job.seed !== undefined ? { seed: job.seed } : {}),
      ...(job.negative_prompt ? { negative_prompt: job.negative_prompt } : {}),
      num_frames: 81, frames_per_second: 16, resolution: "480p", aspect_ratio: job.ratio,
      enable_safety_checker: true, enable_output_safety_checker: true, enable_prompt_expansion: false,
    };
  }
  if (job.model_id === "birefnet") {
    return { image_url: reference, model: "General Use (Light)", operating_resolution: "1024x1024", output_format: "png" };
  }
  if (job.model_id === "aura-sr") {
    return { image_url: reference, upscale_factor: 4, overlapping_tiles: false, checkpoint: "v2" };
  }
  if(job.model_id!=="flux-edit" && job.model_id!=="flux-schnell") throw new ProviderRejected("unsupported_configuration");
  const sizes = {
    "1:1": { width: 768, height: 768 },
    "16:9": { width: 1024, height: 576 },
    "9:16": { width: 576, height: 1024 },
    "4:5": { width: 880, height: 1100 },
  };
  const image = {
    prompt: job.prompt,
    ...(job.seed !== null && job.seed !== undefined ? { seed: job.seed } : {}),
    image_size: sizes[job.ratio as keyof typeof sizes], num_images: 1,
    output_format: "png", enable_safety_checker: true,
  };
  return job.model_id === "flux-edit"
    ? { ...image, image_url: reference, strength: 0.7 }
    : { ...image, num_inference_steps: 4 };
}

async function fal(path: string, body?: unknown) {
  const response = await fetch(queue + path, {
    method: body ? "POST" : "GET",
    headers: { Authorization: `Key ${required("FAL_KEY")}`, ...(body ? { "Content-Type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined,
    redirect: "error",
    signal: AbortSignal.timeout(15_000),
    cache: "no-store",
  });
  if (!response.ok) {
    if (body && [400, 401, 403, 404, 422].includes(response.status)) throw new ProviderRejected("submit_rejected");
    throw new Error("provider_unconfirmed");
  }
  return { data: await response.json(), billableUnits: response.headers.get("X-Fal-Billable-Units") };
}

export async function submitProvider(mode: Mode, job: ProviderJob): Promise<string> {
  let reference: string | undefined;
  if (models[job.model_id].reference) {
    if (!job.workspace_id || !job.reference_asset_id) throw new ProviderRejected("reference_unavailable");
    try { reference = await referenceImage(job.workspace_id, job.reference_asset_id); }
    catch (error) { throw new ProviderRejected(error instanceof Problem ? error.code : "reference_unavailable"); }
  }
  if (mode === "sandbox") return job.id;
  if (!job.lease_token) throw new ProviderRejected("dispatch_blocked");
  const route=executableRoute(job.model_id);
  const payload=falBody(job,reference);
  await authorizeDispatch(job.id,job.lease_token,job.model_id,job.ratio);
  const { data: result } = await fal(`/${route.providerModel}`,payload);
  if (typeof result.request_id !== "string" || !providerId.test(result.request_id)) throw new Error("missing_provider_id");
  return result.request_id;
}

async function mediaBytes(value: unknown, type: "image/png" | "video/mp4", maxOutputBytes: number) {
  if (typeof value !== "string") throw new Error("missing_media");
  const url = new URL(value);
  if (url.protocol !== "https:" || url.username || url.password || url.port
    || !(url.hostname === "fal.media" || url.hostname.endsWith(".fal.media"))
    || !url.pathname.startsWith("/files/")) throw new Error("invalid_media_host");

  const response = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(30_000), cache: "no-store" });
  if (!response.ok || !response.body || response.headers.get("content-type")?.split(";")[0] !== type
    || Number(response.headers.get("content-length")) > maxOutputBytes) throw new Error("invalid_media");
  let size = 0;
  const chunks: Buffer[] = [];
  const reader = response.body.getReader();
  while (true) {
    const chunk = await reader.read();
    if (chunk.done) break;
    size += chunk.value.length;
    if (size > maxOutputBytes) {
      await reader.cancel();
      throw new Error("media_too_large");
    }
    chunks.push(Buffer.from(chunk.value));
  }
  const bytes = Buffer.concat(chunks);
  const valid = type === "image/png"
    ? bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
    : bytes.subarray(4, 8).toString("ascii") === "ftyp";
  if (!valid) throw new Error("invalid_media_signature");
  return bytes;
}

export async function pollProvider(mode: Mode, job: ProviderJob): Promise<Poll> {
  const image = models[job.model_id].kind === "Image";
  if (mode === "sandbox") {
    if (job.attempts === 1) return { state: "running" };
    return image
      ? { state: "succeeded", bytes: await readFile("public/art/concept-4.webp"), type: "image/webp", extension: "webp" }
      : { state: "succeeded", bytes: await readFile("tests/fixtures/sandbox-video.mp4"), type: "video/mp4", extension: "mp4" };
  }
  if (!job.provider_request_id || !providerId.test(job.provider_request_id)) throw new Error("invalid_provider_id");
  const parent = models[job.model_id].endpoint.split("/").slice(0, 2).join("/");
  const path = `/${parent}/requests/${job.provider_request_id}`;
  const { data: status } = await fal(`${path}/status`);
  if (status.status === "IN_QUEUE") return { state: "queued" };
  if (status.status === "IN_PROGRESS") return { state: "running" };
  if (status.status !== "COMPLETED") throw new Error("provider_unconfirmed");
  const { data: result, billableUnits } = await fal(path);
  if (image && Array.isArray(result.has_nsfw_concepts) && result.has_nsfw_concepts.some(Boolean)) {
    throw new ProviderRejected("moderated_output");
  }
  const type = image ? "image/png" : "video/mp4";
  const media = image ? (result.images?.[0] ?? result.image) : result.video;
  const bytes = await mediaBytes(media?.url, type, models[job.model_id].outputBytes);
  return { state: "succeeded", bytes, type, extension: image ? "png" : "mp4",
    billableUnits: billableUnits && /^\d{1,10}(?:\.\d{1,6})?$/.test(billableUnits) ? billableUnits : undefined };
}
