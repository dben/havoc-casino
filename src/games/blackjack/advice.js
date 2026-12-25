// Strategy help for players (docs/04-blackjack.md, "Strategy helper").
// Blunder warnings speak up only for clear mistakes; the Strategy Card is a
// basic-strategy chart for the table's rules. Neither knows about Shoe Cards.

import { handValue, cardValue } from './cards.js';
import { basicStrategy } from './policies.js';

/**
 * A short warning if the action is a clear mistake, otherwise null.
 * Clear means no reasonable strategy does it: hitting or doubling a hard 17+,
 * standing on a hard 11 or less, doubling a hard 12+, splitting 10s or 5s.
 */
export function blunder(s, action) {
  if (s.phase !== 'play') return null;
  const hand = s.hands[s.active];
  if (!hand || hand.splitAces) return null;
  const v = handValue(hand.cards);
  const hard = !v.soft;
  const t = v.total;
  switch (action.type) {
    case 'hit':
      if (hard && t >= 17) return `Hit a hard ${t}? Most cards bust it.`;
      break;
    case 'double':
      if (hard && t >= 12) return `Double on a hard ${t}? That's twice the money on a weak hand.`;
      break;
    case 'stand':
      if (hard && t <= 11) return `Stand on ${t}? No card can bust you.`;
      break;
    case 'split': {
      const p = cardValue(hand.cards[0].rank);
      if (p === 10) return 'Split a 20? Two 10s are already a strong hand.';
      if (p === 5) return 'Split 5s? A pair of 5s is a 10. Double or hit it.';
      break;
    }
    default:
  }
  return null;
}

const UPS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
const card = (rank) => ({ rank, suit: 'S' });
const rankOf = (v) => (v === 11 ? 'A' : v === 10 ? '10' : String(v));

// Two non-pair cards for each hard total.
const HARD = { 8: ['5', '3'], 9: ['6', '3'], 10: ['6', '4'], 11: ['7', '4'], 12: ['10', '2'], 13: ['10', '3'], 14: ['10', '4'], 15: ['10', '5'], 16: ['10', '6'], 17: ['10', '7'] };

/**
 * Basic-strategy chart for a rule set. Cells: H hit, S stand, D double (else hit),
 * Ds double (else stand), P split, R surrender (else hit; shown as H without surrender).
 */
export function strategyChart(rules) {
  const fix = (a) => (a === 'R' && !rules.surrender ? 'H' : rules.noDouble && a === 'D' ? 'H' : rules.noDouble && a === 'Ds' ? 'S' : a);
  const row = (label, cards, canPair = false) => ({
    label,
    cells: UPS.map((up) => fix(basicStrategy(cards.map(card), up, rules, { canPair }))),
  });
  const hard = [
    { label: '5–8', cells: UPS.map(() => 'H') },
    ...[9, 10, 11, 12, 13, 14, 15, 16].map((t) => row(String(t), HARD[t])),
    { label: '17+', cells: UPS.map(() => 'S') },
  ];
  const soft = [2, 3, 4, 5, 6, 7, 8, 9].map((k) => row(`A,${k}`, ['A', String(k)]));
  const pairs = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((p) => row(`${rankOf(p)},${rankOf(p)}`, [rankOf(p), rankOf(p)], true));
  return { ups: UPS.map((u) => (u === 11 ? 'A' : String(u))), hard, soft, pairs };
}
