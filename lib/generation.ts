export const models = {
  "flux-schnell": {
    label: "FLUX.1 Schnell",
    kind: "Image",
    endpoint: "fal-ai/flux/schnell",
    ratios: ["1:1", "16:9", "9:16"],
    sandboxCredits: 4,
  },
  "wan-22": {
    label: "Wan 2.2",
    kind: "Video",
    endpoint: "fal-ai/wan/v2.2-a14b/text-to-video",
    ratios: ["16:9", "9:16"],
    sandboxCredits: 20,
  },
} as const;

export type ModelId = keyof typeof models;
export type Mode = "sandbox" | "live";
export type State = "reserved" | "submitting" | "queued" | "running" | "succeeded" | "failed" | "canceled" | "review";
export type ProjectSummary = { id: string; name: string };
export type JobSummary = {
  id: string; state: State; modelId: ModelId; projectId: string; credits: number; createdAt: string;
};
export type QuoteSummary = { id: string; credits: number; expiresAt: string };
export type WorkspaceSummary = {
  mode: Mode; credits: { available: number; reserved: number }; projects: ProjectSummary[]; jobs: JobSummary[];
};

export function isModel(value: unknown): value is ModelId {
  return typeof value === "string" && Object.hasOwn(models, value);
}

export const pendingStates: readonly State[] = ["reserved", "submitting", "queued", "running"];
