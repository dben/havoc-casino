// Three Card Poker on the floor (docs/17-sal-carmine-games.md, step 3). No DOM.
// Same contract as the other engines (docs/14-expansion-points.md).
//
// Each hand: Ante, and Pair Plus if you like. You see your three cards, then Play
// (a bet the size of the Ante) or Fold. The dealer needs Queen-high to qualify:
//   dealer doesn't qualify  Ante pays 1:1, Play pushes
//   you beat him            Ante and Play pay 1:1
//   he beats you            both lose
// The Ante Bonus pays on a straight or better whenever you play. Pair Plus pays on your
// hand alone, even if you fold. The deck is a fresh 52 each hand, plus your Shoe Cards
// (the shared deck), drawn from rng.stream('poker').
//
// Every winning bet of a round goes through the payout pipeline once, as one payout,
// so an item fires once per hand. Losing hands you played fire bet:lost with the Ante
// and Play; folds and Pair Plus losses don't.

import { createDeck, SUITS, RANKS } from '../blackjack/cards.js';
import { scoreOf, rankValue, CATEGORIES, handName as plainName } from '../threecard/engine.js';
import { settleWin, fireResult, fire } from '../shared/settle.js';

export const DEFAULT_RULES = {
  qualify: 12, // Queen-high (13: King-high, The Qualifier)
  pairPlus: { pair: 1, flush: 3, straight: 6, trips: 30, straightFlush: 40 },
  anteBonus: { straight: 1, trips: 4, straightFlush: 5 },
  strip: [], // ranks taken out of the deck (Stripped Deck)
  burnCost: 2, // Burn charges a swap uses: a redraw is worth far more here than at blackjack
};

export const SESSION_DEFAULTS = { rounds: 10, minRounds: 5, maxRounds: 15 };

/** The best play: Play with Queen-6-4 or better. */
export const PLAY_LINE = scoreOf(12, 6, 4, 'S', 'H', 'D');

// ---------- Hands ----------

const WILD_FACES = SUITS.flatMap((suit) => RANKS.map((rank) => ({ rank, suit })));

/** Score for three cards. A wild card (La Matta Nera) becomes whatever makes the best hand. */
export function pokerScore(cards) {
  const w = cards.findIndex((c) => c.wild);
  if (w < 0) return scoreOf(rankValue(cards[0]), rankValue(cards[1]), rankValue(cards[2]), cards[0].suit, cards[1].suit, cards[2].suit);
  let best = -1;
  for (const face of WILD_FACES) {
    const next = cards.map((c, i) => (i === w ? face : c));
    best = Math.max(best, pokerScore(next));
  }
  return best;
}

export const category = (cards) => CATEGORIES[Math.floor(pokerScore(cards) / 4096)];

/** The cards a wild hand plays as, for its name. */
function bestFaces(cards) {
  const w = cards.findIndex((c) => c.wild);
  if (w < 0) return cards;
  const target = pokerScore(cards);
  for (const face of WILD_FACES) {
    const next = cards.map((c, i) => (i === w ? face : c));
    if (pokerScore(next) === target) return bestFaces(next);
  }
  return cards;
}

/** "Pair of 8s", "Queen high", "Straight to the 9". */
export const handName = (cards) => plainName(bestFaces(cards));

/** Lowest score that qualifies: Queen-3-2 (or King-3-2). */
export const qualifyScore = (rules) => scoreOf(rules.qualify, 3, 2, 'S', 'H', 'D');

// ---------- Sessions ----------

/**
 * @param {object} config { bankroll, minimum, maximum, rules?, rounds?, minRounds?, shoeCards?, charges? }
 *   shoeCards: the player's Shoe Cards ({ rank, suit, sc, wild? }), shuffled into every deck.
 *   charges: Move charges for the session, e.g. { peek: 2, burn: 2 }.
 */
export function createSession(config) {
  const rules = { ...DEFAULT_RULES, ...config.rules };
  rules.pairPlus = { ...DEFAULT_RULES.pairPlus, ...config.rules?.pairPlus };
  rules.anteBonus = { ...DEFAULT_RULES.anteBonus, ...config.rules?.anteBonus };
  const s = {
    game: 'poker',
    rules,
    bankroll: config.bankroll,
    minimum: config.minimum,
    maximum: config.maximum ?? config.minimum * 50,
    rounds: config.rounds ?? SESSION_DEFAULTS.rounds,
    minRounds: config.minRounds ?? SESSION_DEFAULTS.minRounds,
    stayTo: config.rounds ?? SESSION_DEFAULTS.rounds,
    roundsPlayed: 0,
    action: 0,
    net: 0,
    phase: 'bet',
    deck: [],
    pos: 0,
    hand: [],
    dealer: [],
    shown: [false, false, false], // dealer cards face up before you decide
    bets: { ante: 0, pairPlus: 0, play: 0 },
    result: null,
    lastBet: 0,
    lastPairPlus: 0,
    peeked: false,
    shoeCards: config.shoeCards ?? [],
    charges: { peek: 0, burn: 0, ...config.charges },
  };
  // Can't cover an Ante and its Play bet: over before it starts.
  if (s.bankroll < roundCost(s.minimum)) s.phase = 'over';
  return s;
}

export const isOver = (s) => s.phase === 'over';

/** What a round costs up front: the Ante, Pair Plus, and room for the Play bet. */
export const roundCost = (ante, pairPlus = 0) => ante * 2 + pairPlus;

/** An Ante from the minimum to the max, a Pair Plus of 0 or the same range, and money for the Play bet. */
export function validBet(s, ante, pairPlus = 0) {
  if (!Number.isInteger(ante) || !Number.isInteger(pairPlus)) return false;
  if (ante < s.minimum || ante > s.maximum) return false;
  if (pairPlus && (pairPlus < s.minimum || pairPlus > s.maximum)) return false;
  return roundCost(ante, pairPlus) <= s.bankroll;
}

/** Ante ladder in table-minimum units (what bots choose from). */
export function betOptions(s) {
  return [1, 2, 3, 4, 5, 6, 8, 10, 15, 20, 25, 50].map((u) => u * s.minimum).filter((a) => validBet(s, a));
}

const hidden = (s) => s.shown.findIndex((x) => !x);

export function legalActions(s) {
  if (s.phase === 'bet') {
    const acts = betOptions(s).map((amount) => ({ type: 'bet', amount }));
    if (s.roundsPlayed >= s.minRounds) acts.push({ type: 'colorUp' });
    return acts;
  }
  if (s.phase !== 'decide') return [];
  const acts = s.rules.noFold ? [{ type: 'play' }] : [{ type: 'play' }, { type: 'fold' }];
  if ((s.charges.peek > 0 || s.cheats) && !s.peeked && hidden(s) >= 0) acts.push({ type: 'peek' });
  if (s.charges.burn >= s.rules.burnCost && s.pos < s.deck.length) acts.push({ type: 'burn' });
  return acts;
}

export function apply(s, action, env) {
  const events = [];
  const ok = action.type === 'bet'
    ? s.phase === 'bet' && validBet(s, action.amount, action.pairPlus ?? 0)
    : legalActions(s).some((a) => a.type === action.type);
  if (!ok) throw new Error(`Illegal poker action ${JSON.stringify(action)} in phase ${s.phase}`);

  switch (action.type) {
    case 'colorUp':
      s.phase = 'over';
      events.push({ type: 'colorUp' });
      break;
    case 'bet':
      deal(s, action.amount, action.pairPlus ?? 0, env, events);
      break;
    case 'peek': {
      if (s.charges.peek > 0) s.charges.peek--;
      s.peeked = true;
      const i = hidden(s);
      s.shown[i] = true;
      events.push({ type: 'peek', index: i, card: s.dealer[i] });
      break;
    }
    case 'burn': {
      // Swap one of your cards for the next card in the deck. Default: your lowest card.
      s.charges.burn -= s.rules.burnCost;
      const i = action.index ?? lowestCard(s.hand);
      const out = s.hand[i];
      const card = s.deck[s.pos++];
      s.hand = s.hand.map((c, k) => (k === i ? card : c));
      events.push({ type: 'burn', index: i, out, card });
      break;
    }
    case 'fold':
      resolve(s, env, events, true);
      break;
    case 'play':
      s.bankroll -= s.bets.ante;
      s.action += s.bets.ante;
      s.bets.play = s.bets.ante;
      resolve(s, env, events, false);
      break;
    default:
      throw new Error(`Unknown action ${action.type}`);
  }
  return events;
}

/** The card a redraw would throw away: the one whose loss hurts least (never a wild or one of yours). */
export function lowestCard(hand) {
  let best = 0;
  let bestScore = -1;
  for (let i = 0; i < 3; i++) {
    if (hand[i].wild || hand[i].sc) continue;
    // Score the two cards you'd keep: a pair or suited connectors beat a lone high card.
    const keep = hand.filter((_, k) => k !== i);
    const v = keepValue(keep);
    if (v > bestScore) { bestScore = v; best = i; }
  }
  return best;
}

function keepValue([a, b]) {
  if (a.wild || b.wild) return 1000;
  const x = rankValue(a);
  const y = rankValue(b);
  let v = Math.max(x, y) * 2 + Math.min(x, y) / 10;
  if (x === y) v += 100;
  if (a.suit === b.suit) v += 20;
  if (Math.abs(x - y) <= 2) v += 15;
  return v;
}

function buildDeck(s, env) {
  const strip = new Set(s.rules.strip ?? []);
  const deck = createDeck().filter((c) => !strip.has(c.rank));
  for (const c of s.shoeCards) deck.push({ ...c });
  s.deck = env.rng.stream('poker').shuffle(deck);
  s.pos = 0;
}

function deal(s, ante, pairPlus, env, events) {
  s.roundStart = s.bankroll;
  s.bankroll -= ante + pairPlus;
  s.action += ante + pairPlus;
  s.bets = { ante, pairPlus, play: 0 };
  s.lastBet = ante;
  s.lastPairPlus = pairPlus;
  s.peeked = false;
  s.shown = [false, false, false];
  s.result = null;
  fire(env, 'round:start', { session: s });
  fire(env, 'bet:placed', { session: s, bet: { amount: ante + pairPlus } });
  buildDeck(s, env);
  const d = s.deck;
  s.hand = [d[0], d[2], d[4]];
  s.dealer = [d[1], d[3], d[5]];
  s.pos = 6;
  s.phase = 'decide';
  fire(env, 'poker:deal', { session: s, hand: roundHand(s) });
  events.push({ type: 'deal', hand: s.hand.slice(), shown: s.dealer.map((c, i) => (s.shown[i] ? c : null)) });
}

/** The hand as item hooks see it: { cards, bet, result, category, seen }. */
function roundHand(s) {
  return { cards: s.hand, bet: s.bets.ante + s.bets.play, result: s.result, category: category(s.hand), seen: s.shown.filter(Boolean).length };
}

/** Pair Plus and Ante Bonus multiples for a hand category (0 when it pays nothing). */
export const pairPlusPays = (rules, cat) => rules.pairPlus[cat] ?? 0;
export const anteBonusPays = (rules, cat) => rules.anteBonus[cat] ?? 0;

function resolve(s, env, events, folded) {
  const { ante, pairPlus, play } = s.bets;
  const mine = pokerScore(s.hand);
  const his = pokerScore(s.dealer);
  const cat = CATEGORIES[Math.floor(mine / 4096)];
  const qualified = his >= qualifyScore(s.rules);
  let result;
  if (folded) result = 'fold';
  else if (!qualified) result = 'noqualify';
  else result = mine > his ? 'win' : mine < his ? 'lose' : 'push';
  s.result = result;

  // Winnings by bet, and the stakes that come back.
  const parts = { ante: 0, play: 0, bonus: 0, pairPlus: 0 };
  let back = 0;
  if (result === 'win') { parts.ante = ante; parts.play = play; back += ante + play; }
  if (result === 'noqualify') { parts.ante = ante; back += ante + play; }
  if (result === 'push') back += ante + play;
  if (!folded) parts.bonus = ante * anteBonusPays(s.rules, cat);
  const pp = pairPlus ? pairPlusPays(s.rules, cat) : 0;
  if (pp) { parts.pairPlus = pairPlus * pp; back += pairPlus; }

  const hand = roundHand(s);
  const ctx = { session: s, hand, bet: { amount: ante + play, game: 'poker' } };
  const base = parts.ante + parts.play + parts.bonus + parts.pairPlus;
  let won = 0;
  if (base > 0) {
    const label = result === 'win' || result === 'noqualify' ? 'Hand' : parts.pairPlus ? 'Pair Plus' : 'Ante Bonus';
    won = settleWin(env, base, { ...ctx, bet: { amount: ante + play + (pp ? pairPlus : 0), game: 'poker' }, kind: result, category: cat, parts, label });
  }
  s.bankroll += back + won;
  if (result === 'win' || result === 'noqualify') fireResult(env, 'bet:won', ctx);
  else if (result === 'push') fireResult(env, 'bet:push', ctx);
  else if (result === 'lose') s.bankroll += fireResult(env, 'bet:lost', ctx);

  const net = s.bankroll - s.roundStart;
  s.net += net;
  s.roundsPlayed++;
  s.shown = [true, true, true];
  events.push({
    type: 'settle', hand: s.hand.slice(), dealer: s.dealer.slice(), result, qualified, category: cat,
    name: handName(s.hand), dealerName: handName(s.dealer),
    ante, play, pairPlus, pairPlusWon: parts.pairPlus, bonus: parts.bonus, net,
  });
  fire(env, 'poker:resolve', { session: s, hand, net });
  fire(env, 'round:end', { session: s, net });
  s.phase = s.roundsPlayed >= s.stayTo || s.bankroll < roundCost(s.minimum) ? 'over' : 'bet';
}
