// Sette e Mezzo, Gaetano's table at dawn (docs/07-more-games.md). No DOM.
// Same contract as the other engines (docs/14-expansion-points.md).
//
// A 40-card Italian deck: Coppe, Denari, Bastoni, Spade; 1–7 at face value,
// Fante, Cavallo and Re at ½. Il Re di Denari is wild: it counts as whatever
// value (½ or 1–7) brings the hand closest to 7½. Get closer to 7½ than
// Gaetano without going over. He deals himself one card face down and draws
// after you stand, by a fixed rule. Rules are data so the sim can compare them.
// The deck is reshuffled every round, from rng.stream('mazzo'). The player's Italian
// cards (Shoe Card twins and legendary cards, config.mazzoCards) join it each round.
// A card with `wild: true` is wild too; `sc` names the item it came from.

import { settleWin, fireResult, fire } from '../shared/settle.js';

export const DEFAULT_RULES = {
  bankerStands: 5, // Gaetano draws below this and stands on it or more
  naturalPays: 3, // a two-card 7½ (at 2:1 the house edge is 2.6%; at 3:1 the player is +0.8% standing on 5)
  tiesTo: 'push', // 'push', or 'banker' for the traditional banker's edge (about 13% at best play)
};

export const SESSION_DEFAULTS = { rounds: 8, minRounds: 4, maxRounds: 12 };

export const SUITS = ['coppe', 'denari', 'bastoni', 'spade'];
export const RANKS = [1, 2, 3, 4, 5, 6, 7, 'F', 'C', 'R'];
export const SUIT_NAMES = { coppe: 'Cups', denari: 'Coins', bastoni: 'Clubs', spade: 'Swords' };
export const RANK_NAMES = { 1: 'Ace', F: 'Jack', C: 'Knight', R: 'King' };
export const TARGET = 7.5;

export const isWild = (c) => !!c.wild || (c.rank === 'R' && c.suit === 'denari');
const WILD_VALUES = [0.5, 1, 2, 3, 4, 5, 6, 7];
export const cardValue = (c) => (typeof c.rank === 'number' ? c.rank : 0.5);
export const cardName = (c) => `${RANK_NAMES[c.rank] ?? c.rank} of ${SUIT_NAMES[c.suit]}`;

export function createDeck() {
  const deck = [];
  for (const suit of SUITS) for (const rank of RANKS) deck.push({ rank, suit });
  return deck;
}

/**
 * A hand's total. Wild cards take the best values they can: each is ½ or 1–7, and
 * together they bring the hand as close to 7½ as possible without going over
 * (½ each when nothing fits). Returns { total, wild, bust, natural }.
 */
export function handValue(cards) {
  const wilds = cards.filter(isWild).length;
  let total = cards.filter((c) => !isWild(c)).reduce((t, c) => t + cardValue(c), 0);
  if (wilds) {
    let sums = [0];
    for (let i = 0; i < wilds; i++) sums = [...new Set(sums.flatMap((x) => WILD_VALUES.map((v) => x + v)))];
    const fits = sums.filter((x) => total + x <= TARGET);
    total += fits.length ? Math.max(...fits) : wilds * 0.5;
  }
  return { total, wild: wilds > 0, bust: total > TARGET, natural: cards.length === 2 && total === TARGET };
}

export const totalText = (cards) => {
  const v = handValue(cards);
  const t = Math.floor(v.total) + (v.total % 1 ? '½' : '');
  return v.total < 1 && v.total > 0 ? '½' : t;
};

/**
 * @param {object} config { bankroll, minimum, maximum, rules?, rounds?, minRounds? }
 */
export function createSession(config) {
  return {
    game: 'settemezzo',
    rules: { ...DEFAULT_RULES, ...config.rules },
    bankroll: config.bankroll,
    minimum: config.minimum,
    maximum: config.maximum ?? config.minimum * 50,
    rounds: config.rounds ?? SESSION_DEFAULTS.rounds,
    minRounds: config.minRounds ?? SESSION_DEFAULTS.minRounds,
    roundsPlayed: 0,
    action: 0,
    net: 0,
    phase: config.bankroll < config.minimum ? 'over' : 'bet',
    deck: [],
    pos: 0,
    hand: [],
    banker: [],
    bet: 0,
    lastBet: 0,
    result: null,
    peeked: false,
    charges: { peek: 0 }, // the run reads this for every game with a Peek
    extra: (config.mazzoCards ?? []).map((c) => ({ ...c })),
  };
}

export const isOver = (s) => s.phase === 'over';

/** Bet ladder in table-minimum units, capped by the table max and bankroll (what bots choose from). */
export function betOptions(s) {
  const cap = Math.min(s.maximum, s.bankroll);
  return [1, 2, 3, 4, 5, 6, 8, 10, 15, 20, 25, 50].map((u) => u * s.minimum).filter((a) => a <= cap);
}

export const validBet = (s, amount) => Number.isInteger(amount) && amount >= s.minimum && amount <= Math.min(s.maximum, s.bankroll);

export function legalActions(s) {
  if (s.phase === 'bet') {
    const acts = betOptions(s).map((amount) => ({ type: 'bet', amount }));
    if (s.roundsPlayed >= s.minRounds) acts.push({ type: 'colorUp' });
    return acts;
  }
  if (s.phase === 'play') {
    const acts = [{ type: 'hit' }, { type: 'stand' }];
    if (s.cheats && !s.peeked) acts.push({ type: 'peek' });
    return acts;
  }
  return [];
}

function draw(s) {
  return s.deck[s.pos++];
}

export function apply(s, action, env) {
  const ok = action.type === 'bet'
    ? s.phase === 'bet' && validBet(s, action.amount)
    : legalActions(s).some((a) => a.type === action.type);
  if (!ok) throw new Error(`Illegal Sette e Mezzo action ${JSON.stringify(action)} in phase ${s.phase}`);
  const events = [];
  switch (action.type) {
    case 'colorUp':
      s.phase = 'over';
      events.push({ type: 'colorUp' });
      break;
    case 'bet':
      deal(s, action.amount, env, events);
      break;
    case 'peek':
      s.peeked = true;
      events.push({ type: 'peek', card: s.banker[0] });
      break;
    case 'hit': {
      const card = draw(s);
      s.hand.push(card);
      events.push({ type: 'card', card });
      fire(env, 'sm:card', { session: s, card });
      const v = handValue(s.hand);
      if (v.bust) settle(s, env, events, 'bust');
      else if (v.total === TARGET) bankerPlays(s, env, events);
      break;
    }
    case 'stand':
      bankerPlays(s, env, events);
      break;
    default:
      throw new Error(`Unknown action ${action.type}`);
  }
  return events;
}

function deal(s, amount, env, events) {
  s.deck = env.rng.stream('mazzo').shuffle([...createDeck(), ...(s.extra ?? []).map((c) => ({ ...c }))]);
  s.pos = 0;
  s.roundStart = s.bankroll;
  s.bankroll -= amount;
  s.action += amount;
  s.bet = amount;
  s.lastBet = amount;
  s.peeked = false;
  s.result = null;
  fire(env, 'round:start', { session: s });
  fire(env, 'bet:placed', { session: s, bet: { amount } });
  s.hand = [draw(s)];
  s.banker = [draw(s)];
  s.phase = 'play';
  events.push({ type: 'deal', player: s.hand.slice() });
  fire(env, 'sm:deal', { session: s });
}

/** Gaetano turns his card and draws below bankerStands. */
function bankerPlays(s, env, events) {
  while (handValue(s.banker).total < s.rules.bankerStands) s.banker.push(draw(s));
  const p = handValue(s.hand);
  const b = handValue(s.banker);
  let result;
  if (b.bust) result = p.natural ? 'natural' : 'win';
  else if (p.natural && !b.natural) result = 'natural';
  else if (p.total > b.total) result = 'win';
  else if (p.total === b.total && s.rules.tiesTo === 'push') result = 'push';
  else if (p.natural && b.natural) result = 'push';
  else result = 'lose';
  settle(s, env, events, result);
}

function settle(s, env, events, result) {
  s.result = result;
  // `hand` matches blackjack's shape, so card items read it the same way at both tables.
  const ctx = { session: s, hand: { cards: s.hand, bet: s.bet, result }, bet: { amount: s.bet, game: 'settemezzo' } };
  if (result === 'win' || result === 'natural') {
    const base = result === 'natural' ? s.bet * s.rules.naturalPays : s.bet;
    const won = settleWin(env, base, { ...ctx, kind: result, label: 'Hand' });
    s.bankroll += s.bet + won;
    fireResult(env, 'bet:won', ctx);
  } else if (result === 'push') {
    s.bankroll += s.bet;
    fireResult(env, 'bet:push', ctx);
  } else {
    s.bankroll += fireResult(env, 'bet:lost', ctx);
  }
  const net = s.bankroll - s.roundStart;
  s.net += net;
  s.roundsPlayed++;
  events.push({ type: 'settle', player: s.hand.slice(), banker: s.banker.slice(), result, net });
  fire(env, 'round:end', { session: s, net });
  s.phase = s.roundsPlayed >= s.rounds || s.bankroll < s.minimum ? 'over' : 'bet';
}

/** The chance the next card busts the hand, from the cards still in the deck (Gaetano's hidden card included). */
export function bustChance(s) {
  const unseen = s.deck.slice(s.pos).concat(s.peeked ? [] : s.banker.slice(0, 1));
  if (!unseen.length) return 0;
  return unseen.filter((c) => handValue([...s.hand, c]).bust).length / unseen.length;
}
