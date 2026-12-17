// In-Between bot policies. The skill is when to spend a Pass (and, in the
// Call Outside variant, which call to make). Skilled and Expert play the
// optimal policy from a small dynamic program over (wins, losses, passes).

import { spread, callChance } from './engine.js';

/** Distribution of pair spreads from a fresh deck: spread -1 means a pair. */
function spreadDistribution() {
  const dist = new Map();
  const pPair = 3 / 51;
  dist.set(-1, pPair);
  // Distinct ranks: each unordered rank pair is equally likely.
  const pEach = (1 - pPair) / 78;
  for (let lo = 2; lo <= 14; lo++) {
    for (let hi = lo + 1; hi <= 14; hi++) {
      const s = hi - lo - 1;
      dist.set(s, (dist.get(s) ?? 0) + pEach);
    }
  }
  return [...dist];
}
export const SPREADS = spreadDistribution();

export const pBetween = (s) => (s <= 0 ? 0 : (4 * s) / 50);
export const pOutside = (s) => (s < 0 ? 48 / 50 : (4 * (11 - s)) / 50);

/** Value table V(wins, losses, passes) = chance to win the game from the start of a new pair. */
export function solve(rules) {
  const memo = new Map();
  const V = (w, l, p) => {
    if (w >= rules.wins) return 1;
    if (l >= rules.losses) return 0;
    const key = `${w},${l},${p}`;
    if (memo.has(key)) return memo.get(key);
    let v = 0;
    for (const [s, q] of SPREADS) v += q * best(w, l, p, pBetween(s), pOutside(s)).value;
    memo.set(key, v);
    return v;
  };
  const best = (w, l, p, pb, po) => {
    const call = (pr) => pr * V(w + 1, l, p) + (1 - pr) * V(w, l + 1, p);
    let choice = { type: 'call', value: call(pb) };
    if (rules.outside) {
      const o = call(po);
      if (o > choice.value) choice = { type: 'callOutside', value: o };
    }
    if (p > 0) {
      const pass = V(w, l, p - 1);
      if (pass > choice.value) choice = { type: 'pass', value: pass };
    }
    return choice;
  };
  return { V, best };
}

const cache = new Map();
function solverFor(rules) {
  const key = JSON.stringify(rules);
  if (!cache.has(key)) cache.set(key, solve(rules));
  return cache.get(key);
}

export const policies = {
  random(s, legal, stream) {
    return stream.pick(legal);
  },

  /**
   * Careless: never passes, just makes whichever call covers more ranks.
   * Without Call Outside it calls everything except pairs and adjacent cards.
   */
  casual(s, legal) {
    const sp = rankDiff(s);
    if (s.rules.outside) return { type: sp > 11 - sp ? 'call' : 'callOutside' };
    if (sp <= 0 && legal.some((a) => a.type === 'pass')) return { type: 'pass' };
    return { type: 'call' };
  },

  /** Optimal play with fresh-deck odds. */
  skilled(s) {
    const sp = rankDiff(s);
    const { best } = solverFor(s.rules);
    return { type: best(s.wins, s.losses, s.passesLeft, pBetween(sp), pOutside(sp)).type };
  },

  /** Optimal play using the cards actually left in Carmine's deck. */
  expert(s) {
    const { best } = solverFor(s.rules);
    return { type: best(s.wins, s.losses, s.passesLeft, callChance(s), callChance(s, true)).type };
  },
};

/** Spread with pairs as -1 (spread() folds pairs and adjacent cards into 0). */
export function rankDiff(s) {
  const d = s.pair[1].rank === s.pair[0].rank ? -1 : spread(s.pair);
  return d;
}
