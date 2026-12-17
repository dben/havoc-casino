// Three Card Poker, Carmine's game in the Back Office (docs/17-sal-carmine-games.md).
// Same contract as the other engines. Each hand is a fresh shuffle from rng.stream('threecard').
//
// You and Carmine get three cards each. You see yours, then Play or Fold. Carmine
// qualifies with Queen-high; if he doesn't, the hand is yours. Higher hand wins, ties
// replay. Win W hands before losing L; Folds are limited for the whole game, and each
// lost hand costs a share of the bankroll. Rules are data so the sim can compare formats.

import { createDeck } from '../blackjack/cards.js';

export const DEFAULT_RULES = {
  wins: 3,
  losses: 2,
  folds: 3,
  lossShare: 0.15,
  noQualifyWins: true, // Carmine without Queen-high: a win for you (false: the hand replays)
};

const RANK_VALUE = { 2: 2, 3: 3, 4: 4, 5: 5, 6: 6, 7: 7, 8: 8, 9: 9, 10: 10, J: 11, Q: 12, K: 13, A: 14 };
export const rankValue = (card) => RANK_VALUE[card.rank];

/** Hand categories, low to high. In three-card poker a straight beats a flush. */
export const CATEGORIES = ['high', 'pair', 'flush', 'straight', 'trips', 'straightFlush'];

/**
 * A comparable score for three cards: category, then tiebreak ranks.
 * Takes rank values and suits so the odds tables can call it without card objects.
 */
export function scoreOf(r0, r1, r2, s0, s1, s2) {
  // Sort ranks high to low.
  let a = r0, b = r1, c = r2, t;
  if (a < b) { t = a; a = b; b = t; }
  if (b < c) { t = b; b = c; c = t; }
  if (a < b) { t = a; a = b; b = t; }
  const flush = s0 === s1 && s1 === s2;
  let straight = a - b === 1 && b - c === 1;
  let top = a;
  if (a === 14 && b === 3 && c === 2) { straight = true; top = 3; }
  let cat;
  let tb;
  if (straight && flush) { cat = 5; tb = top * 225; }
  else if (a === c) { cat = 4; tb = a * 225; }
  else if (straight) { cat = 3; tb = top * 225; }
  else if (flush) { cat = 2; tb = a * 225 + b * 15 + c; }
  else if (a === b || b === c) { cat = 1; const p = b; const k = a === b ? c : a; tb = p * 225 + k * 15; }
  else { cat = 0; tb = a * 225 + b * 15 + c; }
  return cat * 4096 + tb;
}

export const handScore = (cards) => scoreOf(rankValue(cards[0]), rankValue(cards[1]), rankValue(cards[2]), cards[0].suit, cards[1].suit, cards[2].suit);
export const categoryOf = (score) => CATEGORIES[Math.floor(score / 4096)];

/** Queen-high, the least a dealer needs to qualify. */
export const QUALIFY = scoreOf(12, 3, 2, 'S', 'H', 'D');
export const qualifies = (cards) => handScore(cards) >= QUALIFY;

const NAME = { 2: '2', 3: '3', 4: '4', 5: '5', 6: '6', 7: '7', 8: '8', 9: '9', 10: '10', 11: 'Jack', 12: 'Queen', 13: 'King', 14: 'Ace' };
const PLURAL = { 6: '6es', 11: 'Jacks', 12: 'Queens', 13: 'Kings', 14: 'Aces' };
const plural = (v) => PLURAL[v] ?? `${NAME[v]}s`;

/** "Pair of 8s", "Queen high", "Straight to the 9". */
export function handName(cards) {
  const score = handScore(cards);
  const cat = categoryOf(score);
  const vals = cards.map(rankValue).sort((x, y) => y - x);
  const straightTop = vals[0] === 14 && vals[1] === 3 ? 3 : vals[0];
  switch (cat) {
    case 'straightFlush': return `Straight flush to the ${NAME[straightTop]}`;
    case 'trips': return `Three ${plural(vals[0])}`;
    case 'straight': return `Straight to the ${NAME[straightTop]}`;
    case 'flush': return `${NAME[vals[0]]}-high flush`;
    case 'pair': return `Pair of ${plural(vals[1])}`;
    default: return `${NAME[vals[0]]} high`;
  }
}

/**
 * Exact chances for a hand you play, over every hand Carmine could hold from the other 49 cards:
 * win (including Carmine not qualifying, when that counts), loss and push (a replay).
 */
export function handOdds(hand, rules = DEFAULT_RULES) {
  const mine = handScore(hand);
  const used = new Set(hand.map((c) => `${c.rank}${c.suit}`));
  const rest = createDeck().filter((c) => !used.has(`${c.rank}${c.suit}`));
  const rv = rest.map(rankValue);
  const sv = rest.map((c) => c.suit);
  let win = 0;
  let loss = 0;
  let push = 0;
  let total = 0;
  for (let i = 0; i < rest.length; i++) {
    for (let j = i + 1; j < rest.length; j++) {
      for (let k = j + 1; k < rest.length; k++) {
        const his = scoreOf(rv[i], rv[j], rv[k], sv[i], sv[j], sv[k]);
        total++;
        if (his < QUALIFY) { if (rules.noQualifyWins) win++; else push++; }
        else if (mine > his) win++;
        else if (mine < his) loss++;
        else push++;
      }
    }
  }
  return { win: win / total, loss: loss / total, push: push / total };
}

export function createSession(config, env) {
  const rules = { ...DEFAULT_RULES, ...config.rules };
  const s = {
    game: 'threecard',
    rules,
    bankroll: config.bankroll,
    wins: 0,
    losses: 0,
    foldsLeft: rules.folds + (config.extraFolds ?? 0),
    hand: null,
    dealer: null,
    lost: 0, // cash lost to Carmine
    phase: 'decide',
    won: null,
  };
  deal(s, env);
  return s;
}

function deal(s, env) {
  const d = env.rng.stream('threecard').shuffle(createDeck());
  s.hand = d.slice(0, 3);
  s.dealer = d.slice(3, 6);
}

export const isOver = (s) => s.phase === 'over';

export function legalActions(s) {
  if (s.phase !== 'decide') return [];
  const acts = [{ type: 'play' }];
  if (s.foldsLeft > 0) acts.push({ type: 'fold' });
  return acts;
}

export function apply(s, action, env) {
  if (!legalActions(s).some((a) => a.type === action.type)) throw new Error(`Illegal Three Card Poker action ${action.type}`);
  const events = [];
  if (action.type === 'fold') {
    s.foldsLeft--;
    events.push({ type: 'fold', hand: s.hand, dealer: s.dealer });
    deal(s, env);
    return events;
  }
  const mine = handScore(s.hand);
  const his = handScore(s.dealer);
  const qualified = his >= QUALIFY;
  let result;
  if (!qualified) result = s.rules.noQualifyWins ? 'win' : 'push';
  else result = mine > his ? 'win' : mine < his ? 'loss' : 'push';
  if (result === 'win') s.wins++;
  if (result === 'loss') {
    s.losses++;
    const cost = Math.floor(s.bankroll * s.rules.lossShare);
    s.bankroll -= cost;
    s.lost += cost;
  }
  events.push({ type: 'hand', hand: s.hand, dealer: s.dealer, result, qualified });
  if (s.wins >= s.rules.wins || s.losses >= s.rules.losses) {
    s.phase = 'over';
    s.won = s.wins >= s.rules.wins;
    events.push({ type: 'over', won: s.won });
  } else {
    deal(s, env);
  }
  return events;
}
