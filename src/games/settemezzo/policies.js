// Sette e Mezzo bot policies. Gaetano draws below 5 and ties push, so standing
// on 5 is the best plain play (about −2.3% a hand). With a Peek at his card the
// Expert plays to beat it, which turns the edge slightly positive.

import { handValue } from './engine.js';

const has = (legal, type) => legal.some((a) => a.type === type);
const minBet = (legal) => legal.find((a) => a.type === 'bet') ?? legal[0];

/** Stand at `at` or more. */
const standOn = (s, at) => (handValue(s.hand).total >= at ? { type: 'stand' } : { type: 'hit' });

export const policies = {
  random(s, legal, stream) {
    return stream.pick(legal.filter((a) => a.type !== 'peek'));
  },

  /** Flat minimum bets; stands on 6, like a player afraid of the low cards. */
  casual(s, legal) {
    if (s.phase === 'bet') return minBet(legal);
    return standOn(s, 6);
  },

  /** Minimum bets (the run bot sizes them); stands on 5. */
  skilled(s, legal) {
    if (s.phase === 'bet') return minBet(legal);
    return standOn(s, 5);
  },

  /** Peeks when it may, then plays against Gaetano's card. */
  expert(s, legal) {
    if (s.phase === 'bet') return minBet(legal);
    if (has(legal, 'peek')) return { type: 'peek' };
    if (!s.peeked) return standOn(s, 5);
    const t = handValue(s.hand).total;
    const b = handValue([s.banker[0]]).total;
    if (t >= 6) return { type: 'stand' };
    if (t <= b) return { type: 'hit' };
    return t >= Math.min(5, Math.max(b + 0.5, 4)) ? { type: 'stand' } : { type: 'hit' };
  },
};

/** The plain play shown as a hint: stand on 5 or more. */
export const strategyPlay = (s) => (s.phase === 'play' ? standOn(s, 5) : null);
