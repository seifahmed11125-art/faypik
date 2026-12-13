import catalogue from "../model-catalog.json";
import { models as integrated, type ModelId } from "./generation";

/**
 * One registry for every model the product can talk about.
 *
 * "available" means the server has a working adapter, a price revision path and a sandbox path.
 * Everything else is a documented candidate and must never be presented as usable. The UI reads
 * this module so a catalogue entry can never leak into a generation control.
 */

export type ModelStatus = "available" | "early" | "planned";

export type ModelEntry = {
  key: string;
  name: string;
  developer: string;
  kind: "Image" | "Video";
  status: ModelStatus;
  usage: string;
  docs: string;
  tier: string;
  operation?: "generate" | "transform" | "remove" | "upscale";
};

const developerByEndpoint: Record<string, string> = {
  "fal-ai/flux/schnell": "Black Forest Labs",
  "fal-ai/wan/v2.2-a14b/text-to-video": "Alibaba",
  "fal-ai/birefnet": "ZhengPeng7",
  "fal-ai/aura-sr": "ZhengPeng7",
  "fal-ai/flux/dev/image-to-image": "Black Forest Labs",
};

export const availableModels: ModelEntry[] = (Object.keys(integrated) as ModelId[]).map((id) => ({
  key: id,
  name: integrated[id].label,
  developer: developerByEndpoint[integrated[id].endpoint] ?? "fal",
  kind: integrated[id].kind,
  status: "available",
  usage: integrated[id].reference ? "Reference-based edit" : integrated[id].kind === "Video" ? "Text to video" : "Text to image",
  docs: `https://fal.ai/models/${integrated[id].endpoint}`,
  tier: integrated[id].kind === "Video" ? "Economy" : "Standard",
  operation: integrated[id].operation,
}));

export const catalogueModels: ModelEntry[] = catalogue.map((model) => ({
  key: model.name,
  name: model.name,
  developer: model.developer,
  kind: model.kind as "Image" | "Video",
  status: model.catalogStatus === "Early access" ? "early" : "planned",
  usage: model.useCase,
  docs: model.documentation,
  tier: model.editorialTier,
}));

export const allModels: ModelEntry[] = [...availableModels, ...catalogueModels];

export function statusLabel(status: ModelStatus, locale: "en" | "ar") {
  const labels = {
    available: ["Available now", "متاح الآن"],
    early: ["Early access · not connected", "وصول مبكر · غير متصل"],
    planned: ["Catalogue · not connected", "دليل · غير متصل"],
  } as const;
  return labels[status][locale === "ar" ? 1 : 0];
}

export function availableName(name: string) {
  const found = availableModels.find((model) => model.name === name || model.key === name);
  return found?.status === "available" ? found : undefined;
}
