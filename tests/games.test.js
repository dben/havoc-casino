import { describe, it, expect } from 'vitest';
import { createRng } from '../src/core/rng.js';
import { handValue, createShoe } from '../src/games/blackjack/cards.js';
import { createWheel, spin, AMERICAN_ORDER } from '../src/games/roulette/wheel.js';
import { createReels, spinGrid } from '../src/games/slots/reels.js';

const c = (rank) => ({ rank, suit: 'S' });

describe('blackjack hand values', () => {
  it('handles soft and hard aces', () => {
    expect(handValue([c('A'), c('6')])).toEqual({ total: 17, soft: true });
    expect(handValue([c('A'), c('6'), c('10')])).toEqual({ total: 17, soft: false });
    expect(handValue([c('A'), c('A'), c('9')])).toEqual({ total: 21, soft: true });
    expect(handValue([c('K'), c('Q'), c('5')]).total).toBe(25);
  });

  it('builds a 6-deck shoe of 312 cards', () => {
    expect(createShoe(createRng('S').stream('shoe'), 6)).toHaveLength(312);
  });
});

describe('roulette wheel', () => {
  it('has 38 pockets on an American wheel', () => {
    expect(new Set(AMERICAN_ORDER).size).toBe(38);
  });

  it('a magnet raises a pocket\'s hit rate', () => {
    const s = createRng('M').stream('wheel');
    const wheel = createWheel();
    wheel.find((p) => p.pocket === 17).weight += 10; // doubled weight
    let hits = 0;
    for (let i = 0; i < 38000; i++) if (spin(s, wheel) === 17) hits++;
    // expected ~ 20/390 = 5.1%
    expect(hits / 38000).toBeGreaterThan(0.045);
    expect(hits / 38000).toBeLessThan(0.058);
  });
});

describe('slots grid', () => {
  it('spins any grid size up to 8x5', () => {
    const s = createRng('G').stream('reels');
    const grid = spinGrid(s, createReels(s, 8), 5);
    expect(grid).toHaveLength(5);
    expect(grid[0]).toHaveLength(8);
  });
});
