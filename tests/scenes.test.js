import { describe, it, expect } from 'vitest';
import { scenes, SCENE_BY_ID, SPEAKERS, sceneFor, sceneContext, pageView } from '../src/content/scenes.js';
import { createRun } from '../src/run/run.js';
import { loadProfile } from '../src/meta/profile.js';
import { sfx, SOUND_NAMES } from '../src/ui/sound.js';

function storage() {
  const data = new Map();
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, String(v)), removeItem: (k) => data.delete(k) };
}

describe('character scenes', () => {
  it('have 3 to 5 pages, known speakers and text that resolves for any sucker', () => {
    const run = createRun(null);
    run.start('SCENES-1');
    for (const where of ['shrine', 'offer', 'walkout', 'table']) {
      const ctx = sceneContext({ ...run.state, stage: 1 }, where);
      for (const sc of scenes) {
        expect(sc.pages.length).toBeGreaterThanOrEqual(3);
        expect(sc.pages.length).toBeLessThanOrEqual(5);
        expect(SPEAKERS[sc.cast]).toBeTruthy();
        for (const p of sc.pages) {
          if (p.by) expect(SPEAKERS[p.by]).toBeTruthy();
          const v = pageView(p, ctx);
          expect(typeof v.text).toBe('string');
          expect(v.text).not.toMatch(/undefined|null|\$\{/);
        }
      }
    }
  });

  it('plays each first meeting once, on the screen where you meet them', () => {
    const seen = new Set();
    expect(sceneFor({ screen: 'map', tutorial: true }, seen)?.id).toBe('arrival');
    expect(sceneFor({ screen: 'map', tutorial: false }, seen)).toBeNull();
    expect(sceneFor({ screen: 'shrine' }, seen)?.id).toBe('gaetano');
    expect(sceneFor({ screen: 'offer' }, new Set(['gaetano']))).toBeNull();
    expect(sceneFor({ screen: 'bar' }, seen)?.id).toBe('stan');
    expect(sceneFor({ screen: 'walkout' }, seen)?.id).toBe('sal');
    const boss = (act) => sceneFor({ screen: 'table', node: { type: 'boss' }, run: { act } }, seen)?.id;
    expect([boss(1), boss(2), boss(3)]).toEqual(['sal', 'valentina', 'gaetano_dawn']);
    expect(sceneFor({ screen: 'table', node: { type: 'table' }, run: { act: 1 } }, seen)).toBeNull();
    // Once shown tonight, not again tonight (replays on).
    expect(sceneFor({ screen: 'bar' }, seen, ['stan'])).toBeNull();
  });

  it('Carmine has a scene on every Back Office visit: the long one first, then short ones', () => {
    const first = sceneFor({ screen: 'office', stats: { offices: 1 } }, new Set());
    expect(first).toEqual({ id: 'carmine', key: 'office:1' });
    expect(sceneFor({ screen: 'office', stats: { offices: 1 } }, new Set(), ['office:1'])).toBeNull();
    const later = [2, 3, 4].map((n) => sceneFor({ screen: 'office', stats: { offices: n } }, new Set(['carmine'])).id);
    for (const id of later) expect(SCENE_BY_ID[id].repeat).toBe(true);
    expect(new Set(later).size).toBe(3);
    // The warm office waits for Stage 1.
    const stage0 = Array.from({ length: 8 }, (_, n) => sceneFor({ screen: 'office', stats: { offices: n } }, new Set(['carmine'])).id);
    expect(stage0).not.toContain('carmine_warm');
  });

  it('marks a scene seen in the profile and tonight; repeat scenes stay out of the profile', () => {
    const store = storage();
    const run = createRun(store);
    run.start('SCENES-2');
    run.markScene('gaetano', 'gaetano');
    run.markScene('office:1', 'carmine_again');
    expect(loadProfile(store).scenes).toEqual(['gaetano']);
    expect(run.state.scenesShown).toEqual(['gaetano', 'office:1']);
  });
});

describe('sound', () => {
  it('does nothing without Web Audio, and knows every sound the screens ask for', () => {
    expect(() => sfx('card')).not.toThrow();
    expect(() => sfx('nope')).not.toThrow();
    for (const name of ['card', 'chip', 'chips', 'lever', 'reelStop', 'ding', 'ballRoll', 'cash', 'page']) expect(SOUND_NAMES).toContain(name);
  });
});
