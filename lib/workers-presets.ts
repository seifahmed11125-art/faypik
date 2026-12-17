// Public identifiers only. Provider paths and authorization remain server-side.
export const SCHNELL="flux-schnell-4-v1";
export const KLEIN="flux-klein-4b-t2i-v1";
export type WorkersPreset=typeof SCHNELL | typeof KLEIN;
export function isWorkersPreset(value:unknown):value is WorkersPreset {
  return value===SCHNELL || value===KLEIN;
}
