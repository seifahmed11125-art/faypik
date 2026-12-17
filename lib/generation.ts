export const models = {
  "flux-schnell": {
    label: "FLUX.1 Schnell", kind: "Image", operation: "generate", endpoint: "fal-ai/flux/schnell",
    ratios: ["1:1", "4:5", "16:9", "9:16"], sandboxCredits: 4, outputBytes: 8 * 1024 ** 2, reference: false,
  },
  "wan-22": {
    label: "Wan 2.2", kind: "Video", operation: "generate", endpoint: "fal-ai/wan/v2.2-a14b/text-to-video",
    ratios: ["16:9", "9:16"], sandboxCredits: 20, outputBytes: 32 * 1024 ** 2, reference: false,
  },
  "birefnet": {
    label: "BiRefNet", kind: "Image", operation: "remove", endpoint: "fal-ai/birefnet",
    ratios: ["1:1"], sandboxCredits: 2, outputBytes: 16 * 1024 ** 2, reference: true,
  },
  "aura-sr": {
    label: "AuraSR", kind: "Image", operation: "upscale", endpoint: "fal-ai/aura-sr",
    ratios: ["1:1"], sandboxCredits: 5, outputBytes: 32 * 1024 ** 2, reference: true,
  },
  "flux-edit": {
    label: "FLUX.1 Dev", kind: "Image", operation: "transform", endpoint: "fal-ai/flux/dev/image-to-image",
    ratios: ["1:1", "4:5", "16:9", "9:16"], sandboxCredits: 8, outputBytes: 8 * 1024 ** 2, reference: true,
  },
} as const;

export type ModelId = keyof typeof models;
export type Operation = typeof models[ModelId]["operation"];
export type Mode = "sandbox" | "live";
export type State = "reserved" | "submitting" | "queued" | "running" | "succeeded" | "failed" | "canceled" | "review";
export type ProjectSummary = { id: string; name: string };
export type JobSummary = {
  id: string; state: State; modelId: ModelId; projectId: string; credits: number; createdAt: string;
  hasOutput: boolean;
};
export type QuoteSummary = { id: string; credits: number; expiresAt: string };
export type VariationSummary = {
  id:string; modelId:ModelId; projectId:string; accepted:number; recoverable:boolean; acceptedSlots:number[]|null; createdAt:string;
};
export type VariationBatch = {
  id:string; modelId:ModelId; projectId:string; ratio:string; prompt:string; negativePrompt:string|null;
  items:(QuoteSummary & { accepted:boolean; seed:number })[];
};
export type WorkspaceSummary = {
  batches?: VariationSummary[];
  mode: Mode; credits: { available: number; reserved: number }; projects: ProjectSummary[]; jobs: JobSummary[]; availableModels: ModelId[];
};

export function isModel(value: unknown): value is ModelId {
  return typeof value === "string" && Object.hasOwn(models, value);
}

export function needsPrompt(id: ModelId) {
  return models[id].operation === "generate" || models[id].operation === "transform";
}

export const referenceLimit = 2 * 1024 ** 2;
/** Which connected providers actually accept these advanced settings. */
export const advancedCapabilities: Record<ModelId, { seed: boolean; negative: boolean }> = {
  "flux-schnell": { seed: true, negative: false },
  "wan-22": { seed: true, negative: true },
  "birefnet": { seed: false, negative: false },
  "aura-sr": { seed: false, negative: false },
  "flux-edit": { seed: true, negative: false },
};
export const pendingStates: readonly State[] = ["reserved", "submitting", "queued", "running"];
