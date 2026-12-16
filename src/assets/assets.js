// Every image is looked up by id (docs/11-tech-architecture.md).
// Lookup falls back from the current corruption stage to the nearest
// earlier stage that has a variant, then to "default".
import manifest from './manifest.json';

let currentStage = 0;

export function setStage(stage) {
  currentStage = stage;
}

export function getStage() {
  return currentStage;
}

export function assetStage(id, stage = currentStage, table = manifest) {
  const entry = table[id];
  if (!entry) throw new Error(`Unknown asset id: ${id}`);
  for (let s = stage; s >= 1; s--) {
    if (entry[`stage-${s}`]) return s;
  }
  return 0;
}

export function resolveAsset(id, stage = currentStage, table = manifest) {
  const resolved = assetStage(id, stage, table);
  return resolved ? table[id][`stage-${resolved}`] : table[id].default;
}

/** Full URL for use in src/url(), respecting Vite's base path. */
export function asset(id, stage) {
  return import.meta.env.BASE_URL + resolveAsset(id, stage);
}
