// In-Between, Carmine's game in the Back Office (docs/07-more-games.md).
// Same contract as the other engines. Cards come from rng.stream('inbetween').
//
// Carmine deals two cards face up. Call if the third card lands strictly between
// them, Call Outside if it lands outside them, or Pass. A card matching either
// of Carmine's cards loses both calls. Win N calls before losing M. Each lost
// call costs a share of the bankroll. Rules are data so the sim can compare formats.
// Sal's Walk Out deals the same game with its own rules: no money, and Peek
// (config.peeks) shows the next card before you call.

import { createDeck } from '../blackjack/cards.js';

export const DEFAULT_RULES = {
  wins: 5,
  losses: 2,
  passes: 3,
  lossShare: 0.15,
  outside: true, // Call Outside: bet the third card lands outside the pair (added after the M0 sim)
};

const RANK_VALUE = { 2: 2, 3: 3, 4: 4, 5: 5, 6: 6, 7: 7, 8: 8, 9: 9, 10: 10, J: 11, Q: 12, K: 13, A: 14 };
export const rankValue = (card) => RANK_VALUE[card.rank];

export function createSession(config, env) {
  const s = {
    game: 'inbetween',
    rules: { ...DEFAULT_RULES, ...config.rules },
    bankroll: config.bankroll,
    wins: 0,
    losses: 0,
    passesLeft: (config.rules?.passes ?? DEFAULT_RULES.passes) + (config.extraPasses ?? 0),
    peeksLeft: config.peeks ?? 0,
    peeked: null, // the next card, once you Peek at it
    deck: [],
    pos: 0,
    pair: null,
    lost: 0, // cash lost to Carmine
    phase: 'decide',
    won: null,
  };
  dealPair(s, env);
  return s;
}

function draw(s, env) {
  if (s.pos >= s.deck.length) {
    s.deck = env.rng.stream('inbetween').shuffle(createDeck());
    s.pos = 0;
  }
  return s.deck[s.pos++];
}

/** The next card without drawing it: what a Peek shows. */
function nextCard(s, env) {
  if (s.pos >= s.deck.length) {
    s.deck = env.rng.stream('inbetween').shuffle(createDeck());
    s.pos = 0;
  }
  return s.deck[s.pos];
}

function dealPair(s, env) {
  s.peeked = null;
  // Reshuffle between pairs when fewer than three cards remain.
  if (s.deck.length - s.pos < 3) s.pos = s.deck.length;
  const a = draw(s, env);
  const b = draw(s, env);
  s.pair = rankValue(a) <= rankValue(b) ? [a, b] : [b, a];
}

/** Ranks strictly between the pair (0 for pairs and adjacent cards). */
export const spread = (pair) => Math.max(0, rankValue(pair[1]) - rankValue(pair[0]) - 1);

export const isOver = (s) => s.phase === 'over';

export function legalActions(s) {
  if (s.phase !== 'decide') return [];
  const acts = [{ type: 'call' }];
  if (s.rules.outside) acts.push({ type: 'callOutside' });
  if (s.passesLeft > 0) acts.push({ type: 'pass' });
  if (s.peeksLeft > 0 && !s.peeked) acts.push({ type: 'peek' });
  return acts;
}

/** Chance that a call wins, from the cards still unseen in Carmine's deck. */
export function callChance(s, outside = false) {
  const lo = rankValue(s.pair[0]);
  const hi = rankValue(s.pair[1]);
  if (s.peeked) {
    const v = rankValue(s.peeked);
    return (outside ? v < lo || v > hi : v > lo && v < hi) ? 1 : 0;
  }
  const rest = s.deck.length - s.pos >= 1 ? s.deck.slice(s.pos) : createDeck();
  let good = 0;
  for (const c of rest) {
    const v = rankValue(c);
    if (outside ? v < lo || v > hi : v > lo && v < hi) good++;
  }
  return good / rest.length;
}

export function apply(s, action, env) {
  const events = [];
  if (!legalActions(s).some((a) => a.type === action.type)) throw new Error(`Illegal In-Between action ${action.type}`);
  if (action.type === 'peek') {
    s.peeksLeft--;
    s.peeked = nextCard(s, env);
    events.push({ type: 'peek', card: s.peeked });
    return events;
  }
  if (action.type === 'pass') {
    s.passesLeft--;
    events.push({ type: 'pass', pair: s.pair });
    dealPair(s, env);
    return events;
  }
  const third = draw(s, env);
  const lo = rankValue(s.pair[0]);
  const hi = rankValue(s.pair[1]);
  const v = rankValue(third);
  const win = action.type === 'callOutside' ? v < lo || v > hi : v > lo && v < hi;
  if (win) {
    s.wins++;
  } else {
    s.losses++;
    const cost = Math.floor(s.bankroll * s.rules.lossShare);
    s.bankroll -= cost;
    s.lost += cost;
  }
  s.peeked = null;
  events.push({ type: 'call', outside: action.type === 'callOutside', pair: s.pair, third, win });
  if (s.wins >= s.rules.wins || s.losses >= s.rules.losses) {
    s.phase = 'over';
    s.won = s.wins >= s.rules.wins;
    events.push({ type: 'over', won: s.won });
  } else {
    dealPair(s, env);
  }
  return events;
}
