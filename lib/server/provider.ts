import { readFile } from "node:fs/promises";
import { models, type Mode, type ModelId } from "../generation";
import { required } from "./config";
import { maxOutputBytes } from "./storage";

export type ProviderJob = { id: string; model_id: ModelId; prompt: string; ratio: string; provider_request_id: string | null; attempts: number };
type Poll = { state: "queued" | "running" } | { state: "succeeded"; bytes: Buffer; type: "image/png" | "image/webp" | "video/mp4"; extension: string; billableUnits?: string };
export class ProviderRejected extends Error {}

const queue = "https://queue.fal.run";
const providerId = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function falBody(job: ProviderJob) {
  if (job.model_id === "flux-schnell") {
    const sizes = {
      "1:1": { width: 768, height: 768 },
      "16:9": { width: 1024, height: 576 },
      "9:16": { width: 576, height: 1024 },
    };
    return {
      prompt: job.prompt,
      image_size: sizes[job.ratio as keyof typeof sizes],
      num_images: 1,
      num_inference_steps: 4,
      output_format: "png",
      enable_safety_checker: true,
    };
  }
  return {
    prompt: job.prompt, num_frames: 81, frames_per_second: 16, resolution: "480p", aspect_ratio: job.ratio,
    enable_safety_checker: true, enable_output_safety_checker: true, enable_prompt_expansion: false,
  };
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
  if (mode === "sandbox") return job.id;
  const { data: result } = await fal(`/${models[job.model_id].endpoint}`, falBody(job));
  if (typeof result.request_id !== "string" || !providerId.test(result.request_id)) throw new Error("missing_provider_id");
  return result.request_id;
}

async function mediaBytes(value: unknown, type: "image/png" | "video/mp4") {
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
  const image = job.model_id === "flux-schnell";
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
  const bytes = await mediaBytes(image ? result.images?.[0]?.url : result.video?.url, type);
  return { state: "succeeded", bytes, type, extension: image ? "png" : "mp4",
    billableUnits: billableUnits && /^\d{1,10}(?:\.\d{1,6})?$/.test(billableUnits) ? billableUnits : undefined };
}
