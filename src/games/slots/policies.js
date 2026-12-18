// Slots bot policies. Inside a pull the only decisions are nudges and holds,
// so slots skill comes from using those charges well (and from rig building later).

import { evaluateGrid, gridFromStops } from './engine.js';

const pays = (s, stops) => evaluateGrid(gridFromStops(s.reels, stops, s.rows), s.lines, s.paytable).pays;
const minPull = (legal) => legal.find((a) => a.type === 'pull' && !a.hold);

/** Best single nudge: [gain in line-bet units, action]. */
function bestNudge(s, legal) {
  const now = pays(s, s.stops);
  let best = [0, null];
  for (const a of legal) {
    if (a.type !== 'nudge') continue;
    const stops = s.stops.slice();
    const len = s.reels[a.reel].length;
    stops[a.reel] = (stops[a.reel] + (a.dir > 0 ? 1 : len - 1)) % len;
    const gain = pays(s, stops) - now;
    if (gain > best[0]) best = [gain, a];
  }
  return best;
}

const freshCache = new WeakMap(); // expected pays of an unheld pull, per machine

/** Average pays over every stop of the unheld reels. */
function holdValue(s, hold) {
  const free = s.reels.map((_, i) => i).filter((i) => !hold.includes(i));
  const stops = s.stops.slice();
  let total = 0;
  let n = 0;
  const walk = (k) => {
    if (k === free.length) {
      total += pays(s, stops);
      n++;
      return;
    }
    const reel = free[k];
    for (let st = 0; st < s.reels[reel].length; st++) {
      stops[reel] = st;
      walk(k + 1);
    }
  };
  walk(0);
  return total / n;
}

const holdCache = new WeakMap(); // machine -> (held stops -> expected pays)

/** holdValue depends only on the held reels' stops, so it's cached per machine. */
function cachedHoldValue(s, hold) {
  if (!holdCache.has(s.reels)) holdCache.set(s.reels, new Map());
  const cache = holdCache.get(s.reels);
  const key = hold.map((i) => `${i}:${s.stops[i]}`).join(',');
  if (!cache.has(key)) cache.set(key, holdValue(s, hold));
  return cache.get(key);
}

/** The two leftmost reels show the same high symbol on some line: worth holding. */
function promisingHold(s) {
  if (!s.grid || s.reels.length < 3) return null;
  for (const line of s.lines) {
    const a = s.grid[line[0]][0];
    const b = s.grid[line[1]][1];
    const high = ['seven', 'doublebar', 'bar', 'wild'];
    if ((a === b || b === 'wild' || a === 'wild') && high.includes(a) && high.includes(b)) return [0, 1];
  }
  return null;
}

export const policies = {
  random(s, legal, stream) {
    return stream.pick(legal);
  },

  /** Minimum bet, ignores nudges and holds. */
  casual(s, legal) {
    if (s.phase === 'adjust') return { type: 'collect' };
    return minPull(legal);
  },

  /** Minimum bet, takes any nudge that improves the pull, holds a promising pair. */
  skilled(s, legal) {
    if (s.phase === 'adjust') return bestNudge(s, legal)[1] ?? { type: 'collect' };
    const hold = s.charges.hold > 0 && s.freeSpins === 0 ? promisingHold(s) : null;
    if (hold) return { ...minPull(legal), hold };
    return minPull(legal);
  },

  /** Saves nudges for big gains, and holds only when the exact expected value beats a fresh pull. */
  expert(s, legal) {
    if (s.phase === 'adjust') {
      const [gain, act] = bestNudge(s, legal);
      const pullsLeft = Math.max(1, s.rounds - s.roundsPlayed);
      const worthIt = gain >= 15 || s.charges.nudge >= pullsLeft;
      return act && worthIt ? act : { type: 'collect' };
    }
    if (s.charges.hold > 0 && s.grid && s.freeSpins === 0 && s.reels.length <= 5) {
      if (!freshCache.has(s.reels)) freshCache.set(s.reels, holdValue(s, []));
      const fresh = freshCache.get(s.reels);
      let best = null;
      for (let held = 1; held < s.reels.length && held <= 2; held++) {
        // Hold the leftmost reels (runs pay from the left).
        const hold = Array.from({ length: held }, (_, i) => i);
        const v = cachedHoldValue(s, hold);
        if (v > fresh * 1.6 && (!best || v > best.v)) best = { v, hold };
      }
      if (best) return { ...minPull(legal), hold: best.hold };
    }
    return minPull(legal);
  },
};

/** Chance a pull pays the meter on 3x3, by machine (docs/18-slot-banks.md). */
export const JACKPOT_ODDS = { standard: 1 / 1000, luckySevens: 1 / 1521, fruitStand: 1 / 1000 };

/**
 * A careful read of a slot bank (the Expert's): for each cabinet, the expected pay scale given
 * its meter (each setting's meter starts uniform in its range, weighted by the table's `mix`),
 * times the base return, plus the meter's share of return at minimum pulls. `bank` is
 * [{ machine, meter }] with meters in dollars. Returns the best cabinet's index.
 */
export function readBank(bank, minimum, mix, settings, baseRtp = 0.89) {
  const value = (c) => {
    const m = c.meter / minimum;
    let w = 0;
    let pays = 0;
    for (const [k, set] of Object.entries(settings)) {
      const [lo, hi] = set.meter;
      const like = m >= lo && m <= hi ? (mix[k] ?? 0) / (hi - lo + 1) : 0;
      w += like;
      pays += like * set.pays;
    }
    // A meter past every range (it grew in play) reads as the tightest setting.
    const scale = w ? pays / w : Math.min(...Object.values(settings).map((x) => x.pays));
    return baseRtp * scale + m * (JACKPOT_ODDS[c.machine] ?? 0);
  };
  let best = 0;
  bank.forEach((c, i) => { if (value(c) > value(bank[best])) best = i; });
  return best;
}
