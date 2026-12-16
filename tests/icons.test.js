import { describe, expect, it } from 'vitest';
import { itemArt, venueArt } from '../src/ui/icons.js';
import { ITEMS } from '../src/content/items/index.js';
import { drinks } from '../src/content/drinks.js';
import { GAMES, tutorialMap, WEIGHTS } from '../src/run/map.js';

describe('casino artwork', () => {
  it('provides a distinct illustration for every item and drink', () => {
    const ids = [...ITEMS, ...drinks].map((entry) => entry.id);
    expect(Object.keys(itemArt).sort()).toEqual(ids.sort());
    expect(new Set(Object.values(itemArt)).size).toBe(ids.length);
  });

  it('covers all stops and distinguishes high rollers by game', () => {
    const regular = Object.keys(WEIGHTS).filter((type) => !['table', 'highroller'].includes(type));
    for (const stop of [...Object.values(tutorialMap().nodes), ...regular.map((type) => ({ type })), { type: 'boss' }]) {
      expect(venueArt(stop)).toBeTruthy();
    }
    for (const game of GAMES) {
      const table = venueArt({ type: 'table', game });
      expect(table).toBeTruthy();
      expect(venueArt({ type: 'highroller', game })).toContain(table);
      expect(venueArt({ type: 'highroller', game })).not.toEqual(table);
    }
  });
});
