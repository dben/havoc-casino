// Blackjack engine (docs/04-blackjack.md). No DOM.
//
// Contract (docs/14-expansion-points.md):
//   createSession(config, env)  -> session (plain, JSON-serializable data)
//   legalActions(session)       -> list of actions
//   apply(session, action, env) -> events; updates the session in place
//   isOver(session)
// env = { rng, hooks?, run?, table? }. The shoe is drawn from rng.stream('shoe').

import { createShoe, cardValue, handValue, isBlackjack } from './cards.js';
import { settleWin, fireResult, fire } from '../shared/settle.js';

export const DEFAULT_RULES = {
  decks: 6,
  hitSoft17: false,
  blackjackPays: 1.5,
  doubleAfterSplit: false,
  maxHands: 2, // split once
  resplitAces: false,
  surrender: false,
  insurance: true,
  penetration: 0.75,
  charlie: 0, // 5 = five-card Charlie (5 cards without busting wins)
};

export const SESSION_DEFAULTS = { rounds: 8, minRounds: 4, maxRounds: 12 };

const HI_LO = { 2: 1, 3: 1, 4: 1, 5: 1, 6: 1, 7: 0, 8: 0, 9: 0, 10: -1, J: -1, Q: -1, K: -1, A: -1 };

/**
 * @param {object} config { bankroll, minimum, maximum, rules?, rounds?, minRounds?, stayTo?, shoe?, shoeCards?, charges? }
 *   rounds: Infinity gives an endless session (the sim's edge test).
 *   stayTo: hands you may stay for past `rounds` ("One more hand"), one at a time. Defaults to `rounds`.
 *   shoeCards: the player's Shoe Cards ({ rank, suit, sc }), shuffled into the top 40% of each new shoe.
 *   charges: Move charges for the session, e.g. { peek: 2, burn: 2 }.
 *   shoe: the act's pit shoe (see createPitShoe). Tables whose deck count or
 *   penetration differ from it deal from their own fresh shoe.
 */
export function createSession(config, env) {
  const s = {
    game: 'blackjack',
    rules: { ...DEFAULT_RULES, ...config.rules },
    bankroll: config.bankroll,
    minimum: config.minimum,
    maximum: config.maximum ?? config.minimum * 50,
    rounds: config.rounds ?? SESSION_DEFAULTS.rounds,
    minRounds: config.minRounds ?? SESSION_DEFAULTS.minRounds,
    stayTo: Math.max(config.stayTo ?? 0, config.rounds ?? SESSION_DEFAULTS.rounds),
    roundsPlayed: 0,
    action: 0, // total wagered, for comps
    net: 0,
    phase: 'bet',
    shoe: [],
    pos: 0,
    cut: 0,
    count: { running: 0, shuffles: 0 },
    hands: [],
    active: 0,
    dealer: [],
    insurance: 0,
    lastBet: 0,
    shoeCards: config.shoeCards ?? [],
    charges: { peek: 0, burn: 0, ...config.charges },
    peeked: false, // Peek used this round
    holeShown: false, // hole card face up this round (Dealer's Friend)
  };
  // Marked ranks (Marked Deck): while you play a hand, a marked card on top of the shoe is visible.
  if (config.marked?.length) s.marked = [...new Set(config.marked)];
  const pit = config.shoe;
  if (pit && pit.decks === s.rules.decks && pit.penetration === s.rules.penetration) {
    s.shoe = pit.shoe;
    s.pos = pit.pos;
    s.cut = pit.cut;
    s.count = { ...pit.count };
    s.pit = true;
    if (s.shoeCards.length) {
      s.shoe = s.shoe.slice();
      insertShoeCards(s, env, s.pos);
    }
  } else {
    shuffle(s, env);
  }
  return s;
}

// ---------- The pit shoe ----------
// One shoe per act, shared by every blackjack table in the pit. It keeps going
// between your visits (other players are dealt from it), so the count carries
// over and choosing when to sit down is part of counting.

export function createPitShoe(env, rules = DEFAULT_RULES) {
  const pit = { decks: rules.decks, penetration: rules.penetration, shoe: [], pos: 0, cut: 0, count: { running: 0, shuffles: 0 } };
  shuffle(pit, env);
  return pit;
}

/** The shoe as it stands after a session, to store back on the run. Your unseen Shoe Cards leave with you. */
export function takeShoe(s) {
  const shoe = s.shoe.filter((c, i) => i < s.pos || !c.sc);
  return { decks: s.rules.decks, penetration: s.rules.penetration, shoe, pos: s.pos, cut: Math.min(s.cut, shoe.length), count: { ...s.count } };
}

/** Shuffle the player's Shoe Cards into the next 40% of the shoe, starting at `from`. */
function insertShoeCards(s, env, from = 0) {
  const stream = env.rng.stream('shoe');
  const span = Math.floor((s.shoe.length - from) * 0.4);
  for (const card of s.shoeCards) s.shoe.splice(from + stream.int(span + 1), 0, { ...card });
  if (from > 0) s.cut = Math.min(s.shoe.length, s.cut + s.shoeCards.length);
}

/** Other players are dealt n cards while you're away (all seen, so they count). */
export function burnCards(pit, n, env) {
  for (let i = 0; i < n; i++) {
    if (pit.pos >= pit.cut) shuffle(pit, env);
    pit.count.running += HI_LO[pit.shoe[pit.pos++].rank];
  }
  return pit;
}

/** Hi-Lo true count for a pit shoe or a session. */
export function trueCount(s) {
  const decksLeft = Math.max(0.5, (s.shoe.length - s.pos) / 52);
  return s.count.running / decksLeft;
}

function shuffle(s, env) {
  const decks = s.rules?.decks ?? s.decks;
  const penetration = s.rules?.penetration ?? s.penetration;
  s.shoe = createShoe(env.rng.stream('shoe'), decks);
  s.pos = 0;
  if (s.shoeCards?.length) insertShoeCards(s, env);
  s.cut = Math.floor(s.shoe.length * penetration);
  s.count.running = 0;
  s.count.shuffles++;
}

function draw(s, env, faceUp = true) {
  if (s.pos >= s.shoe.length) shuffle(s, env); // emergency reshuffle mid-round
  const card = s.shoe[s.pos++];
  if (faceUp) s.count.running += HI_LO[card.rank];
  return card;
}


export const isOver = (s) => s.phase === 'over';

/**
 * The top card of the shoe, if it's marked and you can read it: only while you're
 * playing a hand (never while betting, so it can't size your bet). Otherwise null.
 */
export function markedNext(s) {
  if (!s.marked?.length || (s.phase !== 'play' && s.phase !== 'insurance') || s.pos >= s.shoe.length) return null;
  const card = s.shoe[s.pos];
  return s.marked.includes(card.rank) ? card : null;
}

/** Bet ladder in table-minimum units, capped by the table max and bankroll (what bots choose from). */
export function betOptions(s) {
  const cap = Math.min(s.maximum, s.bankroll);
  return [1, 2, 3, 4, 5, 6, 8, 10, 15, 20, 25, 50].map((u) => u * s.minimum).filter((a) => a <= cap);
}

/** Any whole-dollar bet from the table minimum up to the max (and your bankroll) is legal. */
export const validBet = (s, amount) => Number.isInteger(amount) && amount >= s.minimum && amount <= Math.min(s.maximum, s.bankroll);

const hand = (s) => s.hands[s.active];

/** Before a draw: if you could read the card coming, count it on the hand (Cold Read). */
function sawNext(s, h) {
  if (!markedNext(s)) return false;
  h.seen = (h.seen ?? 0) + 1;
  return true;
}
const pairValue = (c) => cardValue(c.rank);

export function canSplit(s, h = hand(s)) {
  if (h.cards.length !== 2 || s.hands.length >= s.rules.maxHands) return false;
  if (pairValue(h.cards[0]) !== pairValue(h.cards[1])) return false;
  if (h.splitAces && !s.rules.resplitAces) return false;
  return s.bankroll >= h.bet;
}

export function canDouble(s, h = hand(s)) {
  if (s.rules.noDouble || h.cards.length !== 2 || h.splitAces) return false;
  if (s.hands.length > 1 && !s.rules.doubleAfterSplit) return false;
  return s.bankroll >= h.bet;
}

export function legalActions(s) {
  switch (s.phase) {
    case 'bet': {
      const acts = betOptions(s).map((amount) => ({ type: 'bet', amount }));
      if (s.roundsPlayed >= s.minRounds) acts.push({ type: 'colorUp' });
      if (s.charges.burn > 0) acts.push({ type: 'burn' });
      return acts;
    }
    case 'insurance': {
      const acts = s.bankroll >= Math.floor(hand(s).bet / 2) ? [{ type: 'insure' }, { type: 'decline' }] : [{ type: 'decline' }];
      if ((s.charges.peek > 0 || s.cheats) && !s.peeked && !s.holeShown) acts.push({ type: 'peek' });
      return acts;
    }
    case 'play': {
      const moves = [];
      if ((s.charges.peek > 0 || s.cheats) && !s.peeked && !s.holeShown) moves.push({ type: 'peek' });
      if (s.charges.burn > 0) moves.push({ type: 'burn' });
      if (hand(s).splitAces) return [...(canSplit(s) ? [{ type: 'stand' }, { type: 'split' }] : [{ type: 'stand' }]), ...moves];
      if (s.cheats && !s.swapped) moves.push({ type: 'sleight' });
      const acts = [{ type: 'hit' }, { type: 'stand' }];
      if (canDouble(s)) acts.push({ type: 'double' });
      if (canSplit(s)) acts.push({ type: 'split' });
      if (s.rules.surrender && s.hands.length === 1 && hand(s).cards.length === 2) acts.push({ type: 'surrender' });
      return [...acts, ...moves];
    }
    default:
      return [];
  }
}

export function apply(s, action, env) {
  const events = [];
  const legal = legalActions(s);
  const ok = action.type === 'bet'
    ? s.phase === 'bet' && validBet(s, action.amount)
    : legal.some((a) => a.type === action.type && (a.amount === undefined || a.amount === action.amount));
  if (!ok) throw new Error(`Illegal blackjack action ${JSON.stringify(action)} in phase ${s.phase}`);

  switch (action.type) {
    case 'colorUp':
      s.phase = 'over';
      events.push({ type: 'colorUp' });
      break;
    case 'bet':
      deal(s, action.amount, env, events);
      break;
    case 'peek':
      if (s.charges.peek > 0) s.charges.peek--;
      s.peeked = true;
      events.push({ type: 'peek', card: s.dealer[1] });
      break;
    case 'burn': {
      s.charges.burn--;
      if (s.phase === 'bet' && s.pos >= s.cut) {
        shuffle(s, env);
        events.push({ type: 'shuffle' });
      }
      const card = draw(s, env);
      events.push({ type: 'burn', card });
      break;
    }
    case 'insure':
    case 'decline':
      if (action.type === 'insure') {
        s.insurance = Math.floor(hand(s).bet / 2);
        s.bankroll -= s.insurance;
        s.action += s.insurance;
      }
      events.push({ type: action.type, amount: s.insurance });
      peek(s, env, events);
      break;
    case 'sleight':
    case 'hit': {
      const h = hand(s);
      if (action.type === 'sleight') {
        s.swapped = true;
        events.push({ type: 'sleight', card: h.cards.pop() });
      }
      const seen = sawNext(s, h);
      const card = draw(s, env);
      h.cards.push(card);
      events.push({ type: 'card', to: s.active, card, ...(seen ? { seen } : {}) });
      fire(env, 'bj:card', { session: s, hand: h, card });
      const v = handValue(h.cards).total;
      if (v > 21) finishHand(s, env, events, 'bust');
      else if (s.rules.charlie && h.cards.length >= s.rules.charlie) finishHand(s, env, events, 'charlie');
      else if (v === 21) finishHand(s, env, events);
      break;
    }
    case 'stand':
      finishHand(s, env, events);
      break;
    case 'double': {
      const h = hand(s);
      s.bankroll -= h.bet;
      s.action += h.bet;
      h.bet *= 2;
      h.doubled = true;
      const seen = sawNext(s, h);
      const card = draw(s, env);
      h.cards.push(card);
      events.push({ type: 'double', to: s.active, card, ...(seen ? { seen } : {}) });
      finishHand(s, env, events, handValue(h.cards).total > 21 ? 'bust' : null);
      break;
    }
    case 'split': {
      const h = hand(s);
      const aces = h.cards[0].rank === 'A';
      s.bankroll -= h.bet;
      s.action += h.bet;
      const second = { cards: [h.cards[1]], bet: h.bet, doubled: false, done: false, splitAces: aces, result: null };
      h.cards = [h.cards[0]];
      h.splitAces = aces;
      s.hands.splice(s.active + 1, 0, second);
      h.cards.push(draw(s, env));
      second.cards.push(draw(s, env));
      events.push({ type: 'split', hands: s.hands.length });
      // Split aces get one card each (they may only re-split, if the rules allow).
      if (aces) {
        if (!canSplit(s, h)) h.done = true;
        if (!canSplit(s, second)) second.done = true;
        advance(s, env, events);
      } else if (handValue(h.cards).total === 21) {
        finishHand(s, env, events);
      }
      break;
    }
    case 'surrender': {
      const h = hand(s);
      h.result = 'surrender';
      h.done = true;
      s.bankroll += Math.floor(h.bet / 2);
      events.push({ type: 'surrender' });
      advance(s, env, events);
      break;
    }
    default:
      throw new Error(`Unknown action ${action.type}`);
  }
  return events;
}

function deal(s, amount, env, events) {
  if (s.pos >= s.cut) {
    shuffle(s, env);
    events.push({ type: 'shuffle' });
  }
  s.roundStart = s.bankroll;
  s.bankroll -= amount;
  s.action += amount;
  s.lastBet = amount;
  s.insurance = 0;
  s.peeked = false;
  s.swapped = false;
  s.holeShown = false;
  fire(env, 'round:start', { session: s });
  fire(env, 'bet:placed', { session: s, bet: { amount } });
  const p1 = draw(s, env);
  const d1 = draw(s, env);
  const p2 = draw(s, env);
  const d2 = draw(s, env, false); // hole card
  s.hands = [{ cards: [p1, p2], bet: amount, doubled: false, done: false, splitAces: false, result: null }];
  s.active = 0;
  s.dealer = [d1, d2];
  events.push({ type: 'deal', player: [p1, p2], up: d1 });
  fire(env, 'bj:deal', { session: s });

  if (s.rules.insurance && d1.rank === 'A') {
    s.phase = 'insurance';
    return;
  }
  peek(s, env, events);
}

/** Dealer checks for blackjack under an ace or ten, then naturals are settled. */
function peek(s, env, events) {
  const up = cardValue(s.dealer[0].rank);
  const dealerBJ = (up === 11 || up === 10) && isBlackjack(s.dealer);
  const playerBJ = isBlackjack(s.hands[0].cards);
  if (dealerBJ) {
    if (s.insurance) {
      s.bankroll += s.insurance * 3;
      events.push({ type: 'insurancePaid', amount: s.insurance * 2 });
    }
    s.hands[0].result = playerBJ ? 'push' : 'lose';
    s.hands[0].done = true;
    return settle(s, env, events);
  }
  if (s.insurance) events.push({ type: 'insuranceLost', amount: s.insurance });
  if (playerBJ) {
    s.hands[0].result = 'blackjack';
    s.hands[0].done = true;
    return settle(s, env, events);
  }
  s.phase = 'play';
}

function finishHand(s, env, events, result = null) {
  const h = hand(s);
  h.done = true;
  if (result) h.result = result;
  advance(s, env, events);
}

function advance(s, env, events) {
  const next = s.hands.findIndex((h) => !h.done);
  if (next >= 0) {
    s.active = next;
    const h = s.hands[next];
    if (handValue(h.cards).total === 21) finishHand(s, env, events);
    return;
  }
  // Dealer plays only if a hand is still live.
  const live = s.hands.some((h) => !h.result);
  if (live) {
    for (;;) {
      const v = handValue(s.dealer);
      if (v.total < 17 || (v.total === 17 && v.soft && s.rules.hitSoft17)) s.dealer.push(draw(s, env));
      else break;
    }
  }
  const d = handValue(s.dealer).total;
  for (const h of s.hands) {
    if (h.result) continue;
    const p = handValue(h.cards).total;
    h.result = d > 21 || p > d ? 'win' : p === d ? 'push' : 'lose';
  }
  settle(s, env, events);
}

function settle(s, env, events) {
  s.count.running += HI_LO[s.dealer[1].rank]; // the hole card is turned over
  fire(env, 'bj:dealerReveal', { session: s });
  for (const h of s.hands) {
    const ctx = { session: s, hand: h, bet: { amount: h.bet, game: 'blackjack' } };
    if (h.result === 'win' || h.result === 'blackjack' || h.result === 'charlie') {
      const base = h.result === 'blackjack' ? Math.floor(h.bet * s.rules.blackjackPays) : h.bet;
      const won = settleWin(env, base, { ...ctx, kind: h.result, label: s.hands.length > 1 ? `Hand ${s.hands.indexOf(h) + 1}` : 'Hand' });
      s.bankroll += h.bet + won;
      fireResult(env, 'bet:won', ctx);
    } else if (h.result === 'push') {
      s.bankroll += h.bet;
      fireResult(env, 'bet:push', ctx);
    } else if (h.result !== 'surrender') {
      s.bankroll += fireResult(env, 'bet:lost', ctx);
    }
  }
  const roundNet = s.bankroll - s.roundStart;
  s.net += roundNet;
  s.roundsPlayed++;
  events.push({ type: 'settle', dealer: s.dealer.slice(), hands: s.hands.map((h) => ({ cards: h.cards.slice(), bet: h.bet, result: h.result })), net: roundNet });
  fire(env, 'bj:resolve', { session: s, net: roundNet });
  fire(env, 'round:end', { session: s, net: roundNet });
  s.phase = s.roundsPlayed >= (s.stayTo ?? s.rounds) || s.bankroll < s.minimum ? 'over' : 'bet';
}

/** Past the session's hands: each bet now is "one more hand", and you can color up any time. */
export const extraHand = (s) => s.phase === 'bet' && s.roundsPlayed >= s.rounds;
