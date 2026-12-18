import { describe, it, expect } from 'vitest';
import { createRng } from '../src/core/rng.js';
import { createHookBus } from '../src/core/hooks.js';
import { createSession, apply, hitsJackpot, MACHINES, METER_FEED } from '../src/games/slots/engine.js';

const env = (seed) => ({ rng: createRng(seed), hooks: createHookBus() });
const S = 'seven'; const W = 'wild'; const C = 'cherry';

describe('cabinet meters', () => {
  it('pay on the jackpot symbol across the middle row', () => {
    expect(hitsJackpot([[C, C, C], [S, W, S], [C, C, C]], MACHINES.standard)).toBe(true);
    expect(hitsJackpot([[C, C, C], [S, W, S], [C, C, C]], MACHINES.luckySevens)).toBe(false);
    expect(hitsJackpot([[S, S, S], [C, C, C], [C, C, C]], MACHINES.standard)).toBe(false);
    expect(hitsJackpot([[C, C, C], [W, W, W], [C, C, C]], MACHINES.standard)).toBe(false);
    expect(hitsJackpot([[C, C, C], ['doublebar', 'doublebar', 'doublebar'], [C, C, C]], MACHINES.fruitStand)).toBe(true);
  });

  it('grow on losing pulls and pay out, then restart', () => {
    const e = env('METER-1');
    const s = createSession({ bankroll: 100000, minimum: 50, rounds: 3000, minRounds: 1, meter: 1000, meterReset: 500 }, e);
    let fed = 0; let paid = null;
    for (let i = 0; i < 3000 && paid === null; i++) {
      const before = s.meter;
      const events = apply(s, { type: 'pull', lineBet: s.unit }, e);
      const jp = events.find((x) => x.type === 'jackpot');
      if (jp) { paid = jp.amount; expect(jp.amount).toBe(before); expect(s.meter).toBe(500); }
      else if (s.meter > before) { fed++; expect(s.meter - before).toBe(Math.round(s.unit * s.lines.length * METER_FEED)); }
    }
    expect(fed).toBeGreaterThan(100);
    expect(paid).not.toBeNull();
  });

  it('scale line pays by the setting', () => {
    const play = (payScale) => {
      const e = env('SCALE-1');
      const s = createSession({ bankroll: 1e6, minimum: 50, rounds: 2000, minRounds: 1, payScale }, e);
      for (let i = 0; i < 2000; i++) apply(s, { type: 'pull', lineBet: s.unit }, e);
      return s.bankroll;
    };
    expect(play(0.9)).toBeLessThan(play(1));
  });
});
