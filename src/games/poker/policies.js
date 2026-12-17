// Three Card Poker bot policies (floor tables). Best plain play is Queen-6-4 or better,
// about −3.4% of the Ante. Pair Plus costs about 7% unless items improve its paytable.

import { createDeck } from '../blackjack/cards.js';
import { scoreOf, rankValue } from '../threecard/engine.js';
import { pokerScore, PLAY_LINE, qualifyScore, anteBonusPays, category, lowestCard } from './engine.js';

const has = (legal, type) => legal.some((a) => a.type === type);
const minBet = (legal) => legal.find((a) => a.type === 'bet') ?? legal[0];

/** Return per unit of Pair Plus with these rules (exact over all 22,100 hands). */
const ppCache = new Map();
export function pairPlusEdge(rules) {
  const key = JSON.stringify([rules.pairPlus, rules.strip]);
  if (ppCache.has(key)) return ppCache.get(key);
  const strip = new Set(rules.strip ?? []);
  const deck = createDeck().filter((c) => !strip.has(c.rank));
  const r = deck.map(rankValue);
  const su = deck.map((c) => c.suit);
  let total = 0;
  let n = 0;
  for (let i = 0; i < deck.length; i++) {
    for (let j = i + 1; j < deck.length; j++) {
      for (let k = j + 1; k < deck.length; k++) {
        const cat = ['high', 'pair', 'flush', 'straight', 'trips', 'straightFlush'][Math.floor(scoreOf(r[i], r[j], r[k], su[i], su[j], su[k]) / 4096)];
        const pays = rules.pairPlus[cat] ?? 0;
        total += pays ? pays : -1;
        n++;
      }
    }
  }
  const edge = total / n;
  ppCache.set(key, edge);
  return edge;
}

/**
 * Expected result of playing, in Antes, given the dealer cards you can see. Folding is −1.
 * Counts every dealer hand left in a plain deck (your Shoe Cards aside).
 */
export function playValue(s) {
  const known = s.dealer.filter((_, i) => s.shown[i]);
  const used = new Set([...s.hand, ...known].map((c) => `${c.rank}${c.suit}`));
  const rest = createDeck().filter((c) => !used.has(`${c.rank}${c.suit}`) && !(s.rules.strip ?? []).includes(c.rank));
  const mine = pokerScore(s.hand);
  const q = qualifyScore(s.rules);
  const bonus = anteBonusPays(s.rules, category(s.hand));
  let sum = 0;
  let n = 0;
  const need = 3 - known.length;
  const visit = (start, picked) => {
    if (picked.length === need) {
      const his = pokerScore([...known, ...picked]);
      sum += his < q ? 1 : mine > his ? 2 : mine < his ? -2 : 0;
      n++;
      return;
    }
    for (let i = start; i < rest.length; i++) visit(i + 1, [...picked, rest[i]]);
  };
  visit(0, []);
  return sum / n + bonus;
}

const playOrFold = (s, legal, play) => (play || !has(legal, 'fold') ? { type: 'play' } : { type: 'fold' });

export const policies = {
  random(s, legal, stream) {
    if (s.phase === 'bet') {
      const bet = stream.pick(legal.filter((a) => a.type === 'bet')) ?? legal[0];
      return bet.type === 'bet' ? { ...bet, pairPlus: stream.next() < 0.5 && s.bankroll >= bet.amount * 3 ? bet.amount : 0 } : bet;
    }
    return stream.pick(legal.filter((a) => a.type === 'play' || a.type === 'fold'));
  },

  /** Minimum Ante with Pair Plus; plays anything Queen-high or better. */
  casual(s, legal) {
    if (s.phase === 'bet') {
      const bet = minBet(legal);
      return bet.type === 'bet' ? { ...bet, pairPlus: s.bankroll >= bet.amount * 3 ? bet.amount : 0 } : bet;
    }
    return playOrFold(s, legal, pokerScore(s.hand) >= scoreOf(12, 3, 2, 'S', 'H', 'D'));
  },

  /** Queen-6-4. Pair Plus only when items make it pay. Uses free Peeks and Burns on weak hands. */
  skilled(s, legal) {
    if (s.phase === 'bet') {
      const bet = minBet(legal);
      return bet.type === 'bet' ? { ...bet, pairPlus: pairPlusEdge(s.rules) > 0 && s.bankroll >= bet.amount * 3 ? bet.amount : 0 } : bet;
    }
    const strong = pokerScore(s.hand) >= PLAY_LINE;
    if (!strong && has(legal, 'burn')) return { type: 'burn', index: lowestCard(s.hand) };
    if (s.charges.peek > 0 && has(legal, 'peek')) return { type: 'peek' };
    if (s.shown.some(Boolean)) return playOrFold(s, legal, playValue(s) > -1);
    return playOrFold(s, legal, strong);
  },

  /**
   * Same as Skilled: free Peeks only. A Peek here is worth about 9% of an Ante, far less
   * than 5 Heat and the catch risk. Paying for them doubled the Expert's Back Office trips.
   */
  expert(s, legal, stream) {
    return policies.skilled(s, legal, stream);
  },
};

