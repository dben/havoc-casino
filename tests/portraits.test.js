import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import manifest from '../src/assets/manifest.json';
import { assetStage, resolveAsset } from '../src/assets/assets.js';

describe('portrait corruption stages', () => {
  const portraits = Object.keys(manifest).filter((id) => id.startsWith('portrait.'));
  const normal = ['regular', 'exdealer', 'nonna', 'frankie', 'stan'].map((name) => 'portrait.' + name);
  it.each(normal)('%s keeps its opening artwork and effects', (id) => {
    for (let stage = 0; stage <= 5; stage++) {
      expect(assetStage(id, stage)).toBe(0);
      expect(resolveAsset(id, stage)).toBe(manifest[id].default);
    }
  });

  // The alternate bosses (docs/10) only appear from stage 3: below it they show their stage-3 look.
  const late = ['biglou', 'twins', 'mama'].map((name) => 'portrait.' + name);
  it.each(portraits)('%s uses the expected square portrait variants', (id) => {
    const stages = [0, 1, 2, 3, 4, 5];
    const paths = stages.map((stage) => resolveAsset(id, stage));
    expect(new Set(paths).size).toBe(normal.includes(id) ? 1 : late.includes(id) ? 3 : stages.length);
    if (late.includes(id)) {
      for (const stage of stages) expect(resolveAsset(id, stage)).toBe(`img/portraits/${id.slice(9)}-stage${Math.max(3, stage)}.png`);
    } else if (!normal.includes(id)) {
      for (const stage of stages) expect(assetStage(id, stage)).toBe(stage);
    }
    for (const path of paths) {
      const png = readFileSync(new URL('../public/' + path, import.meta.url));
      expect(png.toString('ascii', 1, 4)).toBe('PNG');
      expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([256, 256]);
    }
  });
});
