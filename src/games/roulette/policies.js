// Roulette bot policies. decide(session, legal, stream) -> action.
// Roulette's skill gap comes from reading the rigged wheel and sizing bets.

import { BETS, betLimit, betEV, pocketChances, isInside } from './engine.js';

const OUTSIDE_EVEN = BETS.filter((b) => b.kind === 'even');

/** Largest whole multiple of the table minimum (or $1 units for inside bets) within a cap. */
function fit(s, bet, want) {
  const cap = Math.min(betLimit(s, bet), want);
  if (!isInside(bet)) return Math.floor(cap / s.minimum) * s.minimum;
  return Math.floor(cap);
}

function minimumOn(s, bet) {
  return { type: 'spin', bets: [{ id: bet.id, amount: s.minimum }] };
}

const edgeCache = new Map(); // wheel weights -> positive-EV bets

/** Bets with positive EV on this wheel, best first. */
function edgeBets(s) {
  const key = s.wheel.map((p) => p.weight).join(',');
  if (!edgeCache.has(key)) {
    const chances = pocketChances(s);
    edgeCache.set(key, BETS.map((b) => ({ bet: b, ev: betEV(s, b, chances) })).filter((x) => x.ev > 1e-9).sort((a, b) => b.ev - a.ev));
  }
  return edgeCache.get(key);
}

/** Least-bad bet when nothing has an edge (La Partage makes even money better). */
function safest(s) {
  if (s.rules.laPartage) return OUTSIDE_EVEN[0];
  const chances = pocketChances(s);
  return OUTSIDE_EVEN.map((b) => ({ b, ev: betEV(s, b, chances) })).sort((a, b) => b.ev - a.ev)[0].b;
}

/** Spread a budget over positive-EV bets, each up to its table limit. */
function edgeLayout(s, budget) {
  const layout = [];
  let left = Math.min(budget, s.bankroll);
  const used = new Set();
  for (const { bet } of edgeBets(s)) {
    if (left <= 0) break;
    // Don't stack bets that cover the same numbers twice; it adds variance, not edge per number.
    if (bet.numbers.some((n) => used.has(n)) && bet.numbers.length > 1) continue;
    const amount = fit(s, bet, left);
    if (amount <= 0) continue;
    layout.push({ id: bet.id, amount });
    bet.numbers.forEach((n) => used.add(n));
    left -= amount;
  }
  const total = layout.reduce((a, b) => a + b.amount, 0);
  if (!layout.length || total < s.minimum) return null;
  return { type: 'spin', bets: layout };
}

export const policies = {
  /** One to three random bets of random sizes. */
  random(s, legal, stream) {
    const pick = stream.pick(legal);
    if (pick.type === 'colorUp') return pick;
    for (let tries = 0; tries < 20; tries++) {
      const n = 1 + stream.int(3);
      const bets = [];
      for (let i = 0; i < n; i++) {
        const bet = stream.pick(BETS);
        const units = 1 + stream.int(5);
        const amount = Math.min(betLimit(s, bet), units * s.minimum);
        bets.push({ id: bet.id, amount });
      }
      const total = bets.reduce((a, b) => a + b.amount, 0);
      const outsideOk = bets.every((b) => isInside(BETS.find((x) => x.id === b.id)) || b.amount >= s.minimum);
      if (total >= s.minimum && total <= s.bankroll && outsideOk) return { type: 'spin', bets };
    }
    return minimumOn(s, OUTSIDE_EVEN[0]);
  },

  /** Red or black, flat minimum. */
  casual(s, legal, stream) {
    return minimumOn(s, OUTSIDE_EVEN[stream.int(2)]);
  },

  /** Reads the wheel: plays every positive-EV bet up to a share of bankroll, otherwise the minimum. */
  skilled(s) {
    return edgeLayout(s, Math.max(s.minimum, Math.floor(s.bankroll * 0.05))) ?? minimumOn(s, safest(s));
  },

  /** Same reading, sized closer to Kelly. Croupier-bias detection arrives with the bias mechanic. */
  expert(s) {
    const top = edgeBets(s)[0];
    const share = top ? Math.min(0.2, Math.max(0.05, top.ev / top.bet.pays)) : 0;
    return edgeLayout(s, Math.max(s.minimum, Math.floor(s.bankroll * share))) ?? minimumOn(s, safest(s));
  },
};
