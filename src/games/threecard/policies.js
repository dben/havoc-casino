// Three Card Poker bot policies for Carmine's Back Office. The skill is when to spend a Fold:
// Skilled and Expert solve the game over (wins needed, losses left, Folds) and play a hand
// when playing it beats saving the Fold.

import { HAND_BUCKETS } from './table.js';
import { handOdds } from './engine.js';

/**
 * V(n, m, f): chance to beat Carmine needing n more wins, with m losses left and f Folds,
 * at the start of a new hand. Pushes replay the same state, so each value is a fixed point.
 * Built from HAND_BUCKETS, which assume Carmine not qualifying counts as a win.
 */
const memo = new Map();
export function chanceFrom(n, m, f) {
  if (n <= 0) return 1;
  if (m <= 0) return 0;
  const key = `${n},${m},${f}`;
  if (memo.has(key)) return memo.get(key);
  const up = chanceFrom(n - 1, m, f);
  const down = chanceFrom(n, m - 1, f);
  const fold = f > 0 ? chanceFrom(n, m, f - 1) : -1;
  let v = 0.5;
  for (let it = 0; it < 40; it++) {
    let next = 0;
    for (const [q, win, loss, push] of HAND_BUCKETS) next += q * Math.max(win * up + loss * down + push * v, fold);
    v = next;
  }
  memo.set(key, v);
  return v;
}

/** The best move on a hand with these odds, and the chance to beat Carmine after it. */
export function bestMove(n, m, f, odds) {
  const play = odds.win * chanceFrom(n - 1, m, f) + odds.loss * chanceFrom(n, m - 1, f) + odds.push * chanceFrom(n, m, f);
  if (f > 0 && chanceFrom(n, m, f - 1) > play) return { type: 'fold', value: chanceFrom(n, m, f - 1) };
  return { type: 'play', value: play };
}

/** Chance to beat Carmine from the start of a game with these rules. */
export const startChance = (rules) => chanceFrom(rules.wins, rules.losses, rules.folds);

const solved = (s) => {
  const odds = handOdds(s.hand, s.rules);
  return { type: bestMove(s.rules.wins - s.wins, s.rules.losses - s.losses, s.foldsLeft, odds).type };
};

export const policies = {
  random(s, legal, stream) {
    return stream.pick(legal);
  },

  /** Careless: plays every hand. */
  casual() {
    return { type: 'play' };
  },

  /** Folds well: the solver's move on the exact odds of the hand. */
  skilled: solved,
  expert: solved,
};
