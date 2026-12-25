// Roulette engine (docs/05-roulette.md). Same contract as the blackjack engine.
// The ball is drawn from rng.stream('wheel') using each pocket's weight.

import { createWheel, colorOf, RED, MAGNET_WEIGHT, AMERICAN_ORDER } from './wheel.js';
import { settleParts, collectPayout, fireResult, settleRefunds, fire } from '../shared/settle.js';

export const SESSION_DEFAULTS = { rounds: 8, minRounds: 4, maxRounds: 12 };
// sectorMaxShare: a sector bet's limit per pocket, as a share of the table max (3 minimums at 50× tables).
export const DEFAULT_RULES = { laPartage: false, straightMaxShare: 0.02, sectorMaxShare: 0.06 };

// ---------- The betting layout ----------

// A sector bet is five straight-ups at once (a fifth of the stake on each), so it pays 31:5.
const PAYS = { straight: 35, split: 17, street: 11, trio: 11, corner: 8, topline: 6, line: 5, dozen: 2, column: 2, even: 1, sector: 31 / 5 };
const INSIDE = new Set(['straight', 'split', 'street', 'trio', 'corner', 'topline', 'line', 'sector']);
/** Pockets in a sector bet: the center and two neighbors either side on the wheel. */
export const SECTOR_SPAN = 2;

function makeBets() {
  const bets = [];
  const add = (kind, numbers, id) => bets.push({ id: id ?? `${kind}:${numbers.join('-')}`, kind, numbers, pays: PAYS[kind] });
  const nums = Array.from({ length: 36 }, (_, i) => i + 1);

  for (const n of [0, '00', ...nums]) add('straight', [n]);
  for (const n of nums) {
    if (n % 3 !== 0) add('split', [n, n + 1]);
    if (n <= 33) add('split', [n, n + 3]);
  }
  add('split', [0, '00']); add('split', [0, 1]); add('split', [0, 2]); add('split', ['00', 2]); add('split', ['00', 3]);
  for (let n = 1; n <= 34; n += 3) add('street', [n, n + 1, n + 2]);
  add('trio', [0, 1, 2]); add('trio', [0, '00', 2]); add('trio', ['00', 2, 3]);
  for (const n of nums) if (n % 3 !== 0 && n <= 32) add('corner', [n, n + 1, n + 3, n + 4]);
  add('topline', [0, '00', 1, 2, 3]);
  for (let n = 1; n <= 31; n += 3) add('line', [n, n + 1, n + 2, n + 3, n + 4, n + 5]);
  for (let d = 0; d < 3; d++) add('dozen', nums.slice(d * 12, d * 12 + 12), `dozen:${d + 1}`);
  for (let c = 1; c <= 3; c++) add('column', nums.filter((n) => n % 3 === c % 3), `column:${c}`);
  add('even', nums.filter((n) => RED.has(n)), 'red');
  add('even', nums.filter((n) => !RED.has(n)), 'black');
  add('even', nums.filter((n) => n % 2 === 1), 'odd');
  add('even', nums.filter((n) => n % 2 === 0), 'even');
  add('even', nums.slice(0, 18), 'low');
  add('even', nums.slice(18), 'high');
  // Racetrack sector bets: a number and its wheel neighbors, in wheel order.
  const n = AMERICAN_ORDER.length;
  AMERICAN_ORDER.forEach((center, i) => {
    const pockets = [];
    for (let d = -SECTOR_SPAN; d <= SECTOR_SPAN; d++) pockets.push(AMERICAN_ORDER[(i + d + n) % n]);
    add('sector', pockets, `sector:${center}`);
  });
  return bets;
}

/** Every legal bet on an American layout: id, kind, numbers, pays (x:1). */
export const BETS = makeBets();
export const BET_BY_ID = Object.fromEntries(BETS.map((b) => [b.id, b]));
export const isInside = (bet) => INSIDE.has(bet.kind);

/**
 * Which payout handlers apply where. Roulette's own items (pocket mods, chips,
 * Red Dress, Déjà Vu) are tied to a bet or pocket and pay on each winning bet.
 * Everything else (any-game charms, drinks) pays once on the spin's net profit.
 */
export const isBetModifier = (owner) => owner?.game === 'roulette';
export const isSpinModifier = (owner) => !isBetModifier(owner);

/**
 * Table limits: a straight-up bet is capped at 2% of the table max. Other inside
 * bets are capped so they risk no more per number than a straight-up bet.
 */
export function betLimit(s, bet) {
  if (bet.kind === 'sector') {
    const perPocket = Math.max(s.minimum, Math.floor(s.maximum * (s.rules.sectorMaxShare ?? DEFAULT_RULES.sectorMaxShare)));
    return perPocket * bet.numbers.length;
  }
  const straightMax = Math.max(s.minimum, Math.floor(s.maximum * s.rules.straightMaxShare));
  return isInside(bet) ? straightMax * bet.numbers.length : s.maximum;
}

// ---------- Session ----------

/**
 * @param {object} config { bankroll, minimum, maximum?, rules?, wheel?, rounds?, minRounds?, chips?, bias?, board? }
 *   chips: special chip uses for the session, e.g. { rubber: 2, golden: 1 }.
 *   bias: the croupier's hidden habit, { pockets, weight }: extra weight on a stretch of
 *     the wheel. Never shown in the odds; only the board gives it away.
 *   board: the table's earlier spins (other players), oldest first.
 */
export function createSession(config) {
  return {
    game: 'roulette',
    rules: { ...DEFAULT_RULES, ...config.rules },
    wheel: config.wheel ?? createWheel(),
    bankroll: config.bankroll,
    minimum: config.minimum,
    maximum: config.maximum ?? config.minimum * 50,
    rounds: config.rounds ?? SESSION_DEFAULTS.rounds,
    minRounds: config.minRounds ?? SESSION_DEFAULTS.minRounds,
    roundsPlayed: 0,
    action: 0,
    net: 0,
    phase: 'bet',
    lastBets: [],
    history: [],
    bias: config.bias ?? null,
    board: config.board ?? [],
    charges: { ...config.chips },
  };
}

/**
 * This spin's pocket weights: the wheel's own weights, then rig items.
 * 'roulette:mods' lets items change how other mods work (The Physicist, Hot Sector);
 * 'roulette:weights' applies them. Handlers must only change ctx.weights,
 * since the UI calls this to show the odds.
 */
export function spinWeights(s, env) {
  const weights = s.wheel.map((p) => p.weight);
  if (!env?.hooks) return weights;
  const mods = { magnetWeight: MAGNET_WEIGHT, sectorBonus: 0 };
  const pockets = s.wheel.map((p) => p.pocket);
  fire(env, 'roulette:mods', { session: s, mods });
  fire(env, 'roulette:weights', { session: s, weights, pockets, mods });
  return weights;
}

/** Add the croupier's hidden sector to a spin's weights (in place). */
export function withBias(s, weights) {
  if (!s.bias) return weights;
  s.wheel.forEach((p, i) => { if (s.bias.pockets.includes(p.pocket)) weights[i] += s.bias.weight; });
  return weights;
}

/** Every spin this table has shown: the board from before you sat down, then yours. */
export const tableSpins = (s) => [...(s.board ?? []), ...s.history];

/**
 * Bump: where the ball ends up, in percent. Stays, one pocket either way, two either way
 * (the order of [pocket, ...wheelNeighbors(s, pocket, 2)]). Neighbors alternate colors,
 * so a lost red or black bet is rescued 20% of the time.
 */
export const BUMP_ODDS = [60, 10, 10, 10, 10];

/** Wheel neighbors of a pocket (left and right). */
export function wheelNeighbors(s, pocket, span = 1) {
  const i = s.wheel.findIndex((p) => p.pocket === pocket);
  const n = s.wheel.length;
  const out = [];
  for (let d = 1; d <= span; d++) out.push(s.wheel[(i - d + n) % n].pocket, s.wheel[(i + d) % n].pocket);
  return out;
}

/**
 * Index of the layout's designated straight-up bet: the first straight-up entry with
 * a positive amount, in layout (placement) order, or -1. Chosen before the spin, so
 * it never depends on the result. Neighbors pays only on this bet.
 */
export function designatedStraight(bets) {
  return bets.findIndex((b) => BET_BY_ID[b.id]?.kind === 'straight' && b.amount > 0);
}

export const isOver = (s) => s.phase === 'over';

/** Probability of each pocket from the current weights. */
export function pocketChances(s) {
  const total = s.wheel.reduce((a, p) => a + p.weight, 0);
  return new Map(s.wheel.map((p) => [p.pocket, p.weight / total]));
}

/** Expected value per $1 on a bet with the current wheel (ignores La Partage refunds). */
export function betEV(s, bet, chances = pocketChances(s)) {
  let p = 0;
  for (const n of bet.numbers) if (!isDead(s, n)) p += chances.get(n) ?? 0;
  return p * (bet.pays + 1) - 1;
}

/** A pocket whose color pays nothing here (rules.deadColor, one of Valentina's twists). */
export const isDead = (s, pocket) => !!s.rules.deadColor && colorOf(pocket) === s.rules.deadColor;

/** Check a layout. Returns an error string or null. */
export function validateBets(s, bets) {
  if (!bets.length) return 'No bets';
  let total = 0;
  for (const { id, amount } of bets) {
    const bet = BET_BY_ID[id];
    if (!bet) return `Unknown bet ${id}`;
    if (!Number.isInteger(amount) || amount <= 0) return `Bad amount on ${id}`;
    if (amount > betLimit(s, bet)) return `Over the limit on ${id}`;
    if (!isInside(bet) && amount < s.minimum) return `Outside bets need the table minimum (${id})`;
    if (bet.kind === 'sector' && amount % bet.numbers.length) return `A sector bet splits evenly over ${bet.numbers.length} pockets (${id})`;
    total += amount;
  }
  const used = {};
  for (const { chip } of bets) if (chip) used[chip] = (used[chip] ?? 0) + 1;
  for (const [chip, n] of Object.entries(used)) if (n > (s.charges?.[chip] ?? 0)) return `No ${chip} chips left`;
  if (total < s.minimum) return 'Below the table minimum';
  if (total > s.bankroll) return 'Not enough bankroll';
  return null;
}

const POCKETS = [0, '00', ...Array.from({ length: 36 }, (_, i) => i + 1)];

/**
 * What a valid layout adds to the comp rating. Real wagers (s.action) are unchanged.
 * Subtract the base return (stakes included) the layout is sure to get back on every
 * numbered pocket 1–36, so Red against Black or three equal dozens count nothing, an
 * uneven pair counts the difference, and a lone 0 or 00 bet counts in full. A layout
 * that can't make money on any of the 38 pockets (all 38 straight-ups) earns nothing.
 * Integer dollars: a sector bet's amount is a multiple of its 5 pockets.
 */
export function compAction(bets) {
  let staked = 0;
  const back = new Map(POCKETS.map((p) => [p, 0]));
  for (const { id, amount } of bets) {
    const bet = BET_BY_ID[id];
    staked += amount;
    const ret = bet.kind === 'sector' ? (amount / bet.numbers.length) * 36 : amount * (bet.pays + 1);
    for (const n of bet.numbers) back.set(n, back.get(n) + ret);
  }
  if (Math.max(...back.values()) <= staked) return 0;
  let sure = Infinity;
  for (let n = 1; n <= 36; n++) sure = Math.min(sure, back.get(n));
  return staked - sure;
}

/**
 * Roulette has one real action per round: spin with a layout. legalActions
 * describes it instead of listing every possible layout.
 */
export function legalActions(s) {
  if (s.phase === 'review') return [{ type: 'keep' }, { type: 'bump' }];
  if (s.phase !== 'bet') return [];
  const acts = [{ type: 'spin' }];
  if (s.roundsPlayed >= s.minRounds) acts.push({ type: 'colorUp' });
  return acts;
}

/**
 * Generic bonuses (any-game charms, drinks) for a spin that made money. They fire once
 * per spin, only when the net after losing bets, pushes and capped refunds is above $0.
 * Applied per winning bet they let a covered wheel turn a sure loss into a sure profit
 * (Sal's Pen on all 38 straight-ups).
 *
 * The bonus is worked out as if the generic pieces joined each winning bet's own
 * pipeline. With multiple winners, a flat bonus gets only generic multipliers,
 * so bet order cannot change the payout. Scale the bonus by net ÷ winnings. So a spin with no losing bets pays exactly
 * what the single combined pipeline would, and a hedge gets the same rate on its
 * net only. Neighbors' payouts count toward the net but don't earn bonuses.
 */
function spinBonus(s, env, { pocket, start, staked, net, winners }) {
  // Items that read the bankroll (The Big Score, Comeback Kid) see it with the stakes
  // down, as a single winning bet always has. `payout.base` (Pinky Ring, Loaded Dice)
  // is the spin's base winnings before any item.
  const after = s.bankroll;
  s.bankroll = start - staked;
  const spinBet = { id: 'spin', kind: 'spin', numbers: [], amount: staked, game: 'roulette' };
  const gross = winners.reduce((a, w) => a + w.base, 0);
  const p = collectPayout(env, gross, { session: s, pocket, bet: spinBet, label: 'Spin', scope: 'spin' }, isSpinModifier);
  s.bankroll = after;
  if (!p.sources.length) return 0;
  const flat = p.flat.reduce((a, b) => a + b, 0);
  const plus = p.plus.reduce((a, b) => a + b, 0);
  const times = p.times.reduce((a, b) => a * b, 1);
  let full = winners.length > 1 ? flat * (1 + plus) * times : 0;
  let own = 0;
  for (const w of winners) {
    full += (w.subtotal + (winners.length === 1 ? flat : 0)) * (w.plus + plus) * w.times * times;
    own += w.total;
  }
  const extra = Math.round(full) - own;
  const bonus = own > 0 ? Math.round(extra * Math.min(1, net / own)) : 0;
  env.log?.push({ type: 'payout', base: net, total: net + bonus, plus: 1 + plus, times, sources: p.sources, label: 'Spin' });
  return bonus;
}

export function apply(s, action, env) {
  const events = [];
  if (s.phase === 'review') {
    if (!['bump', 'keep'].includes(action.type)) throw new Error('Resolve the pending spin first');
    let { pocket, start } = s.pendingSpin;
    if (action.type === 'bump') {
      if (!s.cheats || s.bumped) throw new Error('Bump unavailable');
      // Usually stays put. Next door is likelier than two over (BUMP_ODDS).
      const options = [pocket, ...wheelNeighbors(s, pocket, 2)];
      pocket = options[env.rng.stream('cheats').weighted(BUMP_ODDS)];
      s.bumped = true;
    }
    delete s.pendingSpin;
    return settleSpin(s, env, start, pocket);
  }
  if (s.phase !== 'bet') throw new Error('Session is over');
  if (action.type === 'colorUp') {
    if (s.roundsPlayed < s.minRounds) throw new Error('Too early to color up');
    s.phase = 'over';
    events.push({ type: 'colorUp' });
    return events;
  }
  if (action.type !== 'spin') throw new Error(`Unknown action ${action.type}`);
  const err = validateBets(s, action.bets);
  if (err) throw new Error(err);

  const start = s.bankroll;
  const staked = action.bets.reduce((a, b) => a + b.amount, 0);
  s.bankroll -= staked;
  // Counted once, here, when the layout is paid. Saves from before compAction start from action.
  s.compAction = (s.compAction ?? s.action) + compAction(action.bets);
  s.action += staked;
  s.lastBets = action.bets.map((b) => ({ ...b }));
  fire(env, 'round:start', { session: s });
  for (const b of action.bets) fire(env, 'bet:placed', { session: s, bet: { ...b, game: 'roulette' } });

  for (const b of action.bets) if (b.chip) s.charges[b.chip]--;

  const weights = withBias(s, spinWeights(s, env));
  const pocket = s.wheel[env.rng.stream('wheel').weighted(weights)].pocket;
  // Interactive runs can inspect the result. Lock the paid layout and settle it exactly once.
  if (s.cheats && action.review && !s.bumped) {
    s.phase = 'review';
    s.pendingSpin = { start, pocket };
    return [{ type: 'land', pocket }];
  }
  return settleSpin(s, env, start, pocket);
}

function settleSpin(s, env, start, pocket) {
  const events = [];
  const staked = start - s.bankroll;
  const picked = designatedStraight(s.lastBets);
  fire(env, 'roulette:land', { session: s, pocket });

  const results = [];
  const refunds = [];
  const winners = []; // each winning bet's payout pieces, roulette items only
  for (const [i, b] of s.lastBets.entries()) {
    const bet = BET_BY_ID[b.id];
    const ctx = { session: s, pocket, bet: { ...b, kind: bet.kind, numbers: bet.numbers, game: 'roulette', designated: i === picked }, label: b.id };
    // Items can make a bet count as covering the pocket, or hand an uncovered bet back
    // instead of losing it (Zero Tolerance). A returned bet is neither a win nor a loss.
    const check = { covered: bet.numbers.includes(pocket), push: false };
    fire(env, 'roulette:covers', { ...ctx, check });
    if (check.covered) {
      const part = settleParts(env, bet.kind === 'sector' ? (b.amount * 31) / 5 : b.amount * bet.pays, ctx, isBetModifier);
      const won = part.total;
      winners.push(part);
      s.bankroll += b.amount + won;
      results.push({ id: b.id, result: 'win', amount: won });
      fireResult(env, 'bet:won', ctx);
    } else if (check.push) {
      s.bankroll += b.amount;
      results.push({ id: b.id, result: 'push', amount: 0 });
    } else if (s.rules.laPartage && bet.kind === 'even' && colorOf(pocket) === 'green') {
      s.bankroll += Math.floor(b.amount / 2);
      results.push({ id: b.id, result: 'half', amount: -Math.ceil(b.amount / 2) });
    } else {
      // Payouts (Neighbors) and extra losses (Long Island) land now; refunds wait.
      s.bankroll += fireResult(env, 'bet:lost', ctx, refunds);
      results.push({ id: b.id, result: 'lose', amount: -b.amount });
    }
  }
  // Refunds together can't lift the spin above $0, and a one-use refund (Rabbit's
  // Foot) is only spent when the spin really lost: a hedge can't farm it.
  if (refunds.length) s.bankroll += settleRefunds(env, refunds, Math.max(0, start - s.bankroll));
  let net = s.bankroll - start;
  let bonus = 0;
  if (net > 0 && winners.length && env?.hooks) {
    bonus = spinBonus(s, env, { pocket, start, staked, net, winners });
    s.bankroll += bonus;
    net += bonus;
  }
  // A ceiling on the whole spin, after every bet and bonus (The Fix).
  const spin = { net };
  fire(env, 'roulette:net', { session: s, pocket, spin });
  if (spin.net < net) {
    s.bankroll -= net - spin.net;
    net = spin.net;
  }
  s.net += net;
  s.roundsPlayed++;
  s.history.push(pocket);
  events.push({ type: 'spin', pocket, results, net, bonus });
  fire(env, 'round:end', { session: s, net });
  s.phase = s.roundsPlayed >= s.rounds || s.bankroll < s.minimum ? 'over' : 'bet';
  return events;
}
