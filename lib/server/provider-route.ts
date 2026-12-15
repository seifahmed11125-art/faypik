import { advancedCapabilities, isModel, models, type ModelId } from "../generation";
import { commercialGeneration, Problem } from "./config";

// This allowlist identifies existing fixed adapter contracts only. A catalogue
// name, simulation or enabled price cannot authorize a new destination.
const presets:Record<ModelId,string|null>={
  "flux-schnell":"png-4steps-v1",
  "flux-edit":"png-strength07-v1",
  "wan-22":"480p-81f-16fps-silent-v1",
  "birefnet":null,
  "aura-sr":null,
};

export function providerRoute(provider:string,id:string) {
  if(provider!=="fal" || !isModel(id)) throw new Problem(503,"provider_unavailable");
  const model=models[id];
  return {
    provider, modelId:id, providerModel:model.endpoint, preset:presets[id],
    capabilities:{ratios:model.ratios,reference:model.reference,...advancedCapabilities[id]},
    availability:presets[id]?"private":"sandbox",
    commercialAuthorized:false,
  } as const;
}

// Attach the exact fixed contract to the existing server price revision.
// Customer use stays closed pending licensing, retention and commercial review.
export function executableRoute(id:ModelId) {
  const route=providerRoute("fal",id);
  if(!route.preset || (commercialGeneration() && !route.commercialAuthorized))
    throw new Problem(503,"provider_unavailable");
  return route;
}

export function contractVersion(id:ModelId,revision:string) {
  const route=executableRoute(id);
  return [route.provider,route.providerModel,route.preset,revision].join(":");
}
