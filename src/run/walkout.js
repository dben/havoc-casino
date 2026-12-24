// Also Sal's Last Stand at the Velvet Rope (docs/02-run-structure.md, "Last Stand"), at the end.
// Sal's Walk Out (docs/02-run-structure.md, "Scram"). Sal deals In-Between at the door:
// win W calls before losing L. No money changes hands; the whole stack rides on the result.

import { SPREADS, pBetween, pOutside, rankDiff } from '../games/inbetween/policies.js';

/**
 * Sal's moods, by take-home over the house price. Call Outside makes a call about a 70%
 * shot, so the formats run longer than a coin-flip game would need, and from Furious on
 * one miss ends it. Passes are Sal's, for the whole Walk Out (docs/17-sal-carmine-games.md).
 */
export const MOODS = [
  { id: 'annoyed', name: 'Annoyed', upTo: 1.5, wins: 3, losses: 2, passes: 2 },
  { id: 'sore', name: 'Sore', upTo: 2, wins: 5, losses: 2, passes: 2 },
  { id: 'furious', name: 'Furious', upTo: 4, wins: 4, losses: 1, passes: 2 },
  { id: 'upstairs', name: 'Calls upstairs', upTo: 8, wins: 5, losses: 1, passes: 1 },
  { id: 'gaetano', name: 'Calls Gaetano', upTo: Infinity, wins: 6, losses: 1, passes: 0, extra: 'gaetanoDeals' },
];

/** The In-Between rules Sal deals for a mood. */
export const walkRules = (mood) => ({ wins: mood.wins, losses: mood.losses, passes: mood.passes, lossShare: 0, outside: true });

/** Fresh-deck chance for each call on a pair (a pair of the same rank has nothing between). */
export function pairOdds(pair) {
  const d = rankDiff({ pair });
  return { between: pBetween(d), outside: pOutside(d) };
}

// V(n, m, p, k): chance to get out needing n more wins, with m losses left, p Passes and k Peeks,
// at the start of a new pair. Format-free, so one table serves every mood.
const memo = new Map();
function V(n, m, p, k) {
  if (n <= 0) return 1;
  if (m <= 0) return 0;
  const key = `${n},${m},${p},${k}`;
  if (memo.has(key)) return memo.get(key);
  let v = 0;
  for (const [d, q] of SPREADS) v += q * walkChoice(n, m, p, k, pBetween(d), pOutside(d)).value;
  memo.set(key, v);
  return v;
}

/**
 * The best move on a pair and the chance to get out after it. pb and po are the chances for
 * each call (1 or 0 once you've peeked). `canPeek` is false after a Peek on this pair.
 */
export function walkChoice(n, m, p, k, pb, po, canPeek = true) {
  const call = (pr) => pr * V(n - 1, m, p, k) + (1 - pr) * V(n, m - 1, p, k);
  let best = { type: 'call', value: call(pb) };
  const out = call(po);
  if (out > best.value) best = { type: 'callOutside', value: out };
  if (p > 0 && V(n, m, p - 1, k) > best.value) best = { type: 'pass', value: V(n, m, p - 1, k) };
  if (canPeek && k > 0) {
    // After a Peek you always make the right call, unless the card matches a post: then Pass if you can.
    const post = Math.max(0, 1 - pb - po);
    const stuck = p > 0 ? Math.max(V(n, m, p - 1, k - 1), V(n, m - 1, p, k - 1)) : V(n, m - 1, p, k - 1);
    const peek = (1 - post) * V(n - 1, m, p, k - 1) + post * stuck;
    if (peek > best.value) best = { type: 'peek', value: peek };
  }
  return best;
}

/** Chance to get out of a Walk Out from its start. */
export const walkChance = ({ wins, losses, passes = 0, peeks = 0 }) => V(wins, losses, passes, peeks);

/** Index of Sal's mood for an amount, before Turn Backs. Each band includes its top: 1.5× is still Annoyed. */
const moodIndex = (amount, housePrice) => {
  const i = MOODS.findIndex((m) => amount <= housePrice * m.upTo);
  return i < 0 ? MOODS.length - 1 : i;
};

/**
 * Sal's mood from what you carry out over the house price, moved by `steps`: each earlier
 * Turn Back is +1 (worse), Sal's Pen is -1 (calmer). Clamped to Annoyed and Calls Gaetano.
 */
export function moodFor(netWorth, housePrice, steps = 0) {
  return MOODS[Math.max(0, Math.min(MOODS.length - 1, moodIndex(netWorth, housePrice) + steps))];
}

/**
 * How much to carry out (docs/02-run-structure.md, "Take-home"). One option per mood at or
 * below the one your net worth earns: the top of each lower band, then everything. The rest
 * stays with the casino if you get out. Sorted from the smallest amount (easiest Sal) up.
 */
export function takeHomeOptions(netWorth, housePrice, steps = 0) {
  const top = moodIndex(netWorth, housePrice);
  const out = [];
  for (let i = 0; i <= top; i++) {
    const amount = i === top ? netWorth : Math.floor(housePrice * MOODS[i].upTo);
    const option = { amount, leave: netWorth - amount, mood: moodFor(amount, housePrice, steps) };
    // When steps clamp two amounts to the same mood, keep only the larger one.
    if (out.at(-1)?.mood === option.mood) out.pop();
    out.push(option);
  }
  return out;
}

/** Chance to get W more wins before L more losses with per-round win chance p. */
export function walkOutChance(p, winsNeeded, lossesLeft) {
  if (winsNeeded <= 0) return 1;
  if (lossesLeft <= 0) return 0;
  // Sum over the number of losses k taken before the final win.
  let total = 0;
  for (let k = 0; k < lossesLeft; k++) total += binom(winsNeeded - 1 + k, k) * p ** winsNeeded * (1 - p) ** k;
  return total;
}

function binom(n, k) {
  let r = 1;
  for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i;
  return r;
}

export function createWalkOut(mood) {
  return { mood: mood.id, wins: 0, losses: 0, need: mood.wins, limit: mood.losses, phase: 'play', result: null };
}

/** Record a round result: 'win' or 'loss'. */
export function record(w, result) {
  if (w.phase !== 'play') throw new Error('Walk Out is over');
  if (result === 'win') w.wins++;
  else w.losses++;
  if (w.wins >= w.need) {
    w.phase = 'over';
    w.result = 'out';
  } else if (w.losses >= w.limit) {
    w.phase = 'over';
    w.result = 'cutOff';
  }
  return w;
}

/** Give up between rounds: back to the floor with the money, +15 Heat, Sal one step worse next time. */
export function turnBack(w) {
  if (w.phase !== 'play') throw new Error('Walk Out is over');
  w.phase = 'over';
  w.result = 'turnedBack';
  return { heat: 15 };
}

// ---------- Last Stand ----------

/**
 * Sal's game at the Velvet Rope, for a night that beat the act's boss but can't cover the gap.
 * The further short you are (gap over the rope), the more calls you need, without a miss, plus
 * one for each house above the Starter Home. The charm he takes for it buys Passes by rarity.
 */
export const STAND = {
  bands: [{ upTo: 0.5, wins: 3 }, { upTo: 0.75, wins: 4 }, { upTo: Infinity, wins: 5 }],
  perTier: 1,
  losses: 1,
  passes: { common: 0, uncommon: 1, rare: 2, legendary: 3, made: 3 },
};

/** Calls to win for a gap at a rope, by house tier. */
export const standWins = (gap, rope, tier = 1) => STAND.bands.find((b) => gap / rope <= b.upTo).wins + STAND.perTier * (tier - 1);
