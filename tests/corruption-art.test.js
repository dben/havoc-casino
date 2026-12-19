import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import manifest from '../src/assets/manifest.json';
import { assetStage, resolveAsset } from '../src/assets/assets.js';

const locations = Object.keys(manifest).filter((id) => id.startsWith('bg.'));
const glass = Object.keys(manifest).filter((id) => id.startsWith('glass.'));
const decks = ['card.backHavoc', 'card.backGaetano'];

describe('casino corruption artwork', () => {
  it.each([...locations, ...glass, ...decks])('%s has artwork for every preview stage', (id) => {
    const stages = [0, 1, 2, 3, 4, 5];
    const paths = stages.map((stage) => resolveAsset(id, stage));
    expect(new Set(paths).size).toBe(stages.length);
    for (const stage of stages) {
      expect(assetStage(id, stage)).toBe(stage);
      expect(existsSync(new URL('../public/' + resolveAsset(id, stage), import.meta.url))).toBe(true);
    }
  });
});
