// Roulette bot policies. decide(session, legal, stream) -> action.
// Roulette's skill gap comes from reading the rigged wheel and sizing bets.

import { BETS, betLimit, betEV, pocketChances, isInside, tableSpins } from './engine.js';

const OUTSIDE_EVEN = BETS.filter((b) => b.kind === 'even');
/** Even-money bets worth placing: nobody bets on a color that pays nothing (Valentina's twist). */
const evenBets = (s) => OUTSIDE_EVEN.filter((b) => b.id !== s.rules.deadColor);

/** Largest whole multiple of the table minimum (or $1 units for inside bets) within a cap. */
function fit(s, bet, want) {
  const cap = Math.min(betLimit(s, bet), want);
  if (!isInside(bet)) return Math.floor(cap / s.minimum) * s.minimum;
  if (bet.kind === 'sector') return Math.floor(cap / bet.numbers.length) * bet.numbers.length;
  return Math.floor(cap);
}

function minimumOn(s, bet) {
  return { type: 'spin', bets: [{ id: bet.id, amount: s.minimum }] };
}

const edgeCache = new Map(); // wheel weights -> positive-EV bets

/**
 * Read a croupier's habit from the table's spins (the board and your own), knowing how
 * a habit works (a stretch of `sector` neighboring pockets with `weight` extra) but not
 * where it is. Returns each pocket's chance on the next spin.
 */
export function readCroupier(s, { sector, weight }) {
  const n = s.wheel.length;
  const half = (sector - 1) / 2;
  const base = s.wheel.map((p) => p.weight);
  const total = base.reduce((a, b) => a + b, 0) + sector * weight;
  const at = new Map(s.wheel.map((p, i) => [p.pocket, i]));
  const inSector = (i, c) => (i - c + half + n) % n <= 2 * half;
  const spins = tableSpins(s).map((x) => at.get(x));
  const ll = base.map((_, c) => spins.reduce((l, i) => l + Math.log(base[i] + (inSector(i, c) ? weight : 0)), 0));
  const top = Math.max(...ll);
  const q = ll.map((l) => Math.exp(l - top));
  const z = q.reduce((a, b) => a + b, 0);
  return new Map(s.wheel.map((p, i) => [p.pocket, q.reduce((t, qc, c) => t + (qc / z) * (base[i] + (inSector(i, c) ? weight : 0)), 0) / total]));
}

/**
 * Bets with positive EV on this wheel, best first. `chances`: a read of the wheel to use
 * instead of its weights; then bets rank by what they can win at their limit, so a
 * sector bet comes ahead of the capped straight-ups inside it.
 */
function edgeBets(s, chances) {
  if (chances) {
    return BETS.map((b) => ({ bet: b, ev: betEV(s, b, chances) })).filter((x) => x.ev > 1e-9)
      .sort((a, b) => b.ev * betLimit(s, b.bet) - a.ev * betLimit(s, a.bet));
  }
  const key = s.wheel.map((p) => p.weight).join(',') + (s.rules.deadColor ?? '');
  if (!edgeCache.has(key)) {
    const chances = pocketChances(s);
    edgeCache.set(key, BETS.map((b) => ({ bet: b, ev: betEV(s, b, chances) })).filter((x) => x.ev > 1e-9).sort((a, b) => b.ev - a.ev));
  }
  return edgeCache.get(key);
}

/** Least-bad bet when nothing has an edge (La Partage makes even money better). */
function safest(s) {
  if (s.rules.laPartage) return evenBets(s)[0];
  const chances = pocketChances(s);
  return OUTSIDE_EVEN.map((b) => ({ b, ev: betEV(s, b, chances) })).sort((a, b) => b.ev - a.ev)[0].b;
}

/** Spread a budget over positive-EV bets, each up to its table limit. */
function edgeLayout(s, budget, chances) {
  const layout = [];
  let left = Math.min(budget, s.bankroll);
  const used = new Set();
  for (const { bet } of edgeBets(s, chances)) {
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
    return minimumOn(s, evenBets(s)[0]);
  },

  /** Red or black, flat minimum. */
  casual(s, legal, stream) {
    const pick = OUTSIDE_EVEN[stream.int(2)]; // red or black
    return minimumOn(s, pick.id === s.rules.deadColor ? evenBets(s)[0] : pick);
  },

  /** Reads the wheel: plays every positive-EV bet up to a share of bankroll, otherwise the minimum. */
  skilled(s) {
    return edgeLayout(s, Math.max(s.minimum, Math.floor(s.bankroll * 0.05))) ?? minimumOn(s, safest(s));
  },

  /** Same reading, sized closer to Kelly. At a croupier's table, `s.read` is its read of the board. */
  expert(s) {
    const top = edgeBets(s, s.read)[0];
    const share = top ? Math.min(0.2, Math.max(0.05, top.ev / top.bet.pays)) : 0;
    return edgeLayout(s, Math.max(s.minimum, Math.floor(s.bankroll * share)), s.read) ?? minimumOn(s, safest(s));
  },
};
