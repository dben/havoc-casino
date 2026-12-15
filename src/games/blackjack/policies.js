// Blackjack bot policies for the sim (docs/11-tech-architecture.md, "Skill levels").
// A policy is decide(session, legal, stream) -> action.

import { handValue, cardValue } from './cards.js';
import { trueCount } from './engine.js';

const has = (legal, type) => legal.some((a) => a.type === type);
const minBet = (legal) => legal.find((a) => a.type === 'bet');

/** Dealer up card as 2..11 (ace = 11). */
const upValue = (s) => cardValue(s.dealer[0].rank);

/**
 * Basic strategy for the base rules (multi-deck, dealer stands on soft 17).
 * Returns one of 'H', 'S', 'D' (double else hit), 'Ds' (double else stand), 'P', 'R' (surrender else hit).
 * Reads doubleAfterSplit and hitSoft17 from the rules.
 */
export function basicStrategy(cards, up, rules, { canPair = true } = {}) {
  const v = handValue(cards);
  const das = rules.doubleAfterSplit;
  const h17 = rules.hitSoft17;
  const inRange = (lo, hi) => up >= lo && up <= hi;

  if (canPair && cards.length === 2 && cardValue(cards[0].rank) === cardValue(cards[1].rank)) {
    const p = cardValue(cards[0].rank);
    const split = {
      11: true,
      10: false,
      9: inRange(2, 6) || up === 8 || up === 9,
      8: true,
      7: inRange(2, 7),
      6: das ? inRange(2, 6) : inRange(3, 6),
      5: false,
      4: das && inRange(5, 6),
      3: das ? inRange(2, 7) : inRange(4, 7),
      2: das ? inRange(2, 7) : inRange(4, 7),
    }[p];
    if (split) return 'P';
  }

  if (v.soft && v.total <= 21) {
    const t = v.total;
    if (t >= 20) return 'S';
    if (t === 19) return h17 && up === 6 ? 'Ds' : 'S';
    if (t === 18) return inRange(3, 6) || (h17 && up === 2) ? 'Ds' : inRange(2, 8) ? 'S' : 'H';
    if (t === 17) return inRange(3, 6) ? 'D' : 'H';
    if (t === 16 || t === 15) return inRange(4, 6) ? 'D' : 'H';
    return inRange(5, 6) ? 'D' : 'H'; // 13, 14
  }

  const t = v.total;
  if (t >= 17) return 'S';
  if (t === 16) return inRange(2, 6) ? 'S' : up >= 9 ? 'R' : 'H';
  if (t === 15) return inRange(2, 6) ? 'S' : up === 10 || (h17 && up === 11) ? 'R' : 'H';
  if (t >= 13) return inRange(2, 6) ? 'S' : 'H';
  if (t === 12) return inRange(4, 6) ? 'S' : 'H';
  if (t === 11) return up === 11 && !h17 ? 'H' : 'D';
  if (t === 10) return inRange(2, 9) ? 'D' : 'H';
  if (t === 9) return inRange(3, 6) ? 'D' : 'H';
  return 'H';
}

/** Turn a strategy letter into a legal action. */
function toAction(code, legal) {
  if (code === 'P' && has(legal, 'split')) return { type: 'split' };
  if (code === 'R' && has(legal, 'surrender')) return { type: 'surrender' };
  if (code === 'D' || code === 'Ds') {
    if (has(legal, 'double')) return { type: 'double' };
    return { type: code === 'Ds' ? 'stand' : 'hit' };
  }
  if (code === 'S' || !has(legal, 'hit')) return { type: 'stand' };
  return { type: 'hit' };
}

function strategyAction(s, legal) {
  const h = s.hands[s.active];
  const code = basicStrategy(h.cards, upValue(s), s.rules, { canPair: has(legal, 'split') });
  return toAction(code, legal);
}

// Index plays for the Expert (Hi-Lo "Illustrious 18" subset): [total, up, trueCount, play at or above, play below].
const DEVIATIONS = [
  [16, 10, 0, 'S', 'H'], [15, 10, 4, 'S', 'H'], [16, 9, 5, 'S', 'H'],
  [13, 2, -1, 'S', 'H'], [12, 2, 3, 'S', 'H'], [12, 3, 2, 'S', 'H'], [12, 4, 0, 'S', 'H'],
  [11, 11, 1, 'D', 'H'], [10, 10, 4, 'D', 'H'], [10, 11, 4, 'D', 'H'], [9, 2, 1, 'D', 'H'], [9, 7, 3, 'D', 'H'],
];

function expertPlay(s, legal) {
  const h = s.hands[s.active];
  const v = handValue(h.cards);
  if (!v.soft && !(has(legal, 'split') && basicStrategy(h.cards, upValue(s), s.rules) === 'P')) {
    const tc = trueCount(s);
    const dev = DEVIATIONS.find(([t, up]) => t === v.total && up === upValue(s));
    if (dev) return toAction(tc >= dev[2] ? dev[3] : dev[4], legal);
  }
  return strategyAction(s, legal);
}

export const policies = {
  /** Uniform over legal choices everywhere. */
  random(s, legal, stream) {
    return stream.pick(legal);
  },

  /** Flat minimum bets, hits to 16 whatever the dealer shows, never doubles or splits. */
  casual(s, legal) {
    if (s.phase === 'bet') return minBet(legal);
    if (s.phase === 'insurance') return { type: 'decline' };
    if (s.hands[s.active].splitAces) return { type: 'stand' };
    return handValue(s.hands[s.active].cards).total <= 16 ? { type: 'hit' } : { type: 'stand' };
  },

  /** Basic strategy, minimum bets (the base game has no positive edge to size into). */
  skilled(s, legal) {
    if (s.phase === 'bet') return minBet(legal);
    if (s.phase === 'insurance') return { type: 'decline' };
    return strategyAction(s, legal);
  },

  /** Basic strategy plus Hi-Lo counting: bet spread, index plays, insurance at +3, leaves cold shoes. */
  expert(s, legal) {
    const tc = trueCount(s);
    if (s.phase === 'bet') {
      // Leave a cold shoe as soon as the session allows it.
      if (tc <= -1 && has(legal, 'colorUp')) return { type: 'colorUp' };
      const units = Math.max(1, Math.min(8, Math.floor(1 + 2 * (tc - 1))));
      const bets = legal.filter((a) => a.type === 'bet');
      return bets.filter((a) => a.amount <= units * s.minimum).pop() ?? bets[0];
    }
    if (s.phase === 'insurance') return tc >= 3 && has(legal, 'insure') ? { type: 'insure' } : { type: 'decline' };
    return expertPlay(s, legal);
  },
};

/**
 * Whether a bot sits down at a blackjack table given the pit shoe's count
 * (shown on the map once the Count Book is owned). Only the Expert counts.
 */
export function wantsToSit(bot, pit) {
  return bot !== 'expert' || trueCount(pit) >= 1;
}

/** The basic-strategy play for the current hand, as a legal action (null outside the play phase). */
export function strategyPlay(s, legal) {
  if (s.phase === 'insurance') return { type: 'decline' };
  if (s.phase !== 'play' || !s.hands[s.active]) return null;
  if (s.hands[s.active].splitAces) return { type: 'stand' };
  return strategyAction(s, legal);
}
