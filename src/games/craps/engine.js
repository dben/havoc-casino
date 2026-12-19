// Craps, "Back Alley Dice" (docs/07-more-games.md). No DOM.
// Same contract as the other engines (docs/14-expansion-points.md).
//
// You are the shooter. Each roll is a round: set your bets (the layout), then throw.
//
//   Pass Line     come-out 7 or 11 wins, 2, 3 or 12 loses, anything else sets the point;
//                 then the point wins and a 7 loses (the seven-out)
//   Odds          behind the Pass Line once there's a point, up to `rules.odds` × the Pass bet.
//                 Pays true odds: no house edge
//   Don't Pass    the mirror of Pass; a come-out 12 pushes (bar 12)
//   Come          a Pass bet made while a point is on; it gets its own point
//   Field         one roll: 3, 4, 9, 10, 11 pay 1 to 1, 2 and 12 pay 2 to 1, the rest lose
//   Any 7         one roll: a 7 pays 4 to 1
//   Place 6 / 8   the number before a 7, 7 to 6; stays up after a win
//   Hardways      4, 6, 8 or 10 thrown as a pair before the easy way or a 7. Stays up after a win
//
// Place bets and Hardways are off on the come-out roll. Pass and Come bets with a point
// can't come down: while one is working the phase is 'point' and you can't leave.
//
// A session is one shooter's turn: it ends at the seven-out once `minRounds` rolls are
// thrown (before that the dice come back to you), at `stayTo` rolls, or when you Color Up.
// Chips still on the felt then come back to the bankroll.
//
// Money: `bankroll` excludes chips on the felt. A round's `net` is what it won or lost;
// a bet that stays up is still yours, so placing it isn't a loss.
// Every winning bet of a roll goes through the payout pipeline once, as one payout, so an
// item fires once per roll. Lost stakes fire bet:lost once, and refunds are capped by the
// roll's loss (refunds never make a roll profitable).

import { settleWin, fireResult, settleRefunds, fire } from '../shared/settle.js';

export const DEFAULT_RULES = {
  /** Field pays by total (missing totals lose). */
  field: { 2: 2, 3: 1, 4: 1, 9: 1, 10: 1, 11: 1, 12: 2 },
  /** Place 6 and 8 pay this many to 6. */
  place: 7,
  hard: { 4: 7, 6: 9, 8: 9, 10: 7 },
  any7: 4,
  /** Odds behind the Pass Line, as a multiple of the Pass bet. */
  odds: 2,
  oddsPay: { 4: 2, 10: 2, 5: 1.5, 9: 1.5, 6: 1.2, 8: 1.2 },
  /** What a come-out 11 pays the Pass Line (and a new Come bet). */
  eleven: 1,
  /** Don't Pass pushes on a come-out 12 (false: it wins). */
  barTwelve: true,
  /** Loaded faces on the first die: [{ face, weight }]. Each face weighs 1. */
  load: [],
  /** The second die is loaded like the first (Matched Pair). */
  matched: false,
};

export const SESSION_DEFAULTS = { rounds: 20, minRounds: 6, maxRounds: 20 };

export const POINTS = [4, 5, 6, 8, 9, 10];
export const PLACES = [6, 8];
export const HARDS = [4, 6, 8, 10];
/** Every betting spot in a layout, in table order. */
export const SPOTS = ['pass', 'odds', 'dontPass', 'come', 'field', 'any7', 'place6', 'place8', 'hard4', 'hard6', 'hard8', 'hard10'];
/** Spots that ride from roll to roll until they win or lose. */
const STANDING = ['pass', 'odds', 'dontPass', 'place6', 'place8', 'hard4', 'hard6', 'hard8', 'hard10'];
export const SPOT_NAMES = {
  pass: 'Pass Line', odds: 'Odds', dontPass: "Don't Pass", come: 'Come', field: 'Field', any7: 'Any 7',
  place6: 'Place 6', place8: 'Place 8', hard4: 'Hard 4', hard6: 'Hard 6', hard8: 'Hard 8', hard10: 'Hard 10',
};

// ---------- Dice ----------

/** Face weights for both dice: [die1[6], die2[6]]. */
export function faceWeights(rules) {
  const loaded = [1, 1, 1, 1, 1, 1];
  for (const l of rules.load ?? []) loaded[l.face - 1] += l.weight;
  return [loaded, rules.matched ? loaded.slice() : [1, 1, 1, 1, 1, 1]];
}

/**
 * The chance of each total, and of each total thrown as a pair, for these dice.
 * Returns { total: [13], hard: [13] } (indices 2–12).
 */
export function diceOdds(weights) {
  const total = new Array(13).fill(0);
  const hard = new Array(13).fill(0);
  const sum = (w) => w.reduce((a, b) => a + b, 0);
  const [a, b] = weights;
  const sa = sum(a);
  const sb = sum(b);
  for (let i = 0; i < 6; i++) {
    for (let j = 0; j < 6; j++) {
      const p = (a[i] / sa) * (b[j] / sb);
      total[i + j + 2] += p;
      if (i === j) hard[i + j + 2] += p;
    }
  }
  return { total, hard };
}

/**
 * Expected result per unit staked of each bet under these rules and dice, before items' Mult.
 * `odds` is keyed by point. Place and Hardways are counted per decision (they're off on the come-out).
 */
export function betValues(rules, weights = faceWeights(rules)) {
  const { total: P, hard: H } = diceOdds(weights);
  const p7 = P[7];
  let pass = p7 + rules.eleven * P[11] - P[2] - P[3] - P[12];
  let dont = P[2] + P[3] + (rules.barTwelve ? 0 : P[12]) - p7 - P[11];
  const odds = {};
  for (const n of POINTS) {
    const decide = P[n] + p7;
    pass += P[n] * (P[n] - p7) / decide;
    dont += P[n] * (p7 - P[n]) / decide;
    odds[n] = (rules.oddsPay[n] * P[n] - p7) / decide;
  }
  let field = 0;
  for (let t = 2; t <= 12; t++) field += rules.field[t] ? rules.field[t] * P[t] : -P[t];
  const out = {
    pass, come: pass, dontPass: dont, odds, field,
    any7: rules.any7 * p7 - (1 - p7),
  };
  for (const n of PLACES) out[`place${n}`] = ((rules.place / 6) * P[n] - p7) / (P[n] + p7);
  for (const n of HARDS) out[`hard${n}`] = (rules.hard[n] * H[n] - (P[n] - H[n]) - p7) / (P[n] + p7);
  return out;
}

// ---------- Sessions ----------

const emptyBets = () => Object.fromEntries(STANDING.map((k) => [k, 0]));

/**
 * @param {object} config { bankroll, minimum, maximum?, rules?, rounds?, minRounds?, stayTo?, charges? }
 *   charges: { set, sticky }: Dice Control throws and Sticky Die saves for the session.
 */
export function createSession(config) {
  const rules = { ...DEFAULT_RULES, ...config.rules };
  for (const k of ['field', 'hard', 'oddsPay']) rules[k] = { ...DEFAULT_RULES[k], ...config.rules?.[k] };
  rules.load = [...(config.rules?.load ?? [])];
  const s = {
    game: 'craps',
    rules,
    bankroll: config.bankroll,
    minimum: config.minimum,
    maximum: config.maximum ?? config.minimum * 50,
    rounds: config.rounds ?? SESSION_DEFAULTS.rounds,
    minRounds: config.minRounds ?? SESSION_DEFAULTS.minRounds,
    stayTo: config.stayTo ?? config.rounds ?? SESSION_DEFAULTS.rounds,
    roundsPlayed: 0,
    action: 0,
    net: 0,
    phase: 'bet',
    point: null,
    bets: emptyBets(),
    come: [], // Come bets with their points: [{ amount, point }]
    shooter: { points: 0, rolls: 0 },
    shooters: 1,
    dice: null, // the last throw: [d1, d2]
    lastLayout: null,
    lastBet: 0,
    charges: { set: 0, sticky: 0, ...config.charges },
  };
  if (s.bankroll < s.minimum) s.phase = 'over';
  return s;
}

export const isOver = (s) => s.phase === 'over';

/** Chips on the felt: standing bets and Come bets. */
export const felt = (s) => STANDING.reduce((a, k) => a + s.bets[k], 0) + s.come.reduce((a, c) => a + c.amount, 0);

/** Pass or Come bets riding a point: they can't come down. */
export const locked = (s) => (s.point != null && s.bets.pass > 0) || s.come.length > 0;

/** Largest Odds bet behind a Pass bet. */
export const maxOdds = (s, pass = s.bets.pass) => (s.point == null ? 0 : pass * s.rules.odds);

/** The layout as it stands (one-roll spots and Come empty). */
export const standing = (s) => ({ ...s.bets, come: 0, field: 0, any7: 0 });

/**
 * Check a layout: what each spot should hold for the next roll. Returns
 * { ok, cost, added, reason }: `cost` is the bankroll it takes (negative when chips come
 * back), `added` the new chips it puts out.
 */
export function checkLayout(s, layout) {
  const want = { ...standing(s), ...layout };
  const bad = (reason) => ({ ok: false, reason, cost: 0, added: 0 });
  for (const k of SPOTS) {
    const v = want[k] ?? 0;
    if (!Number.isInteger(v) || v < 0) return bad(`${SPOT_NAMES[k]}: not a bet`);
    if (k === 'odds') continue;
    if (v && (v < s.minimum || v > s.maximum)) return bad(`${SPOT_NAMES[k]}: between the minimum and the maximum`);
  }
  if (s.point != null) {
    if (want.pass !== s.bets.pass) return bad('The Pass Line is set until the point is decided');
    if (want.dontPass !== s.bets.dontPass) return bad("Don't Pass is set until the point is decided");
  } else if (want.come) return bad('Come bets wait for a point');
  if (want.odds > maxOdds(s, want.pass)) return bad(s.point == null ? 'Odds go behind a Pass bet once there is a point' : `Odds: up to ${s.rules.odds}× the Pass Line`);
  let cost = 0;
  let added = 0;
  for (const k of SPOTS) {
    const now = STANDING.includes(k) ? s.bets[k] : 0;
    const d = (want[k] ?? 0) - now;
    cost += d;
    if (d > 0) added += d;
  }
  if (cost > s.bankroll) return bad('Not enough money');
  const after = felt(s) + cost;
  if (after <= 0) return bad('Put a bet down');
  return { ok: true, cost, added, want };
}

export const validLayout = (s, layout) => checkLayout(s, layout).ok;

export function legalActions(s) {
  if (s.phase === 'over') return [];
  const acts = [{ type: 'roll' }];
  if (s.phase === 'bet' && s.roundsPlayed >= s.minRounds) acts.push({ type: 'colorUp' });
  if (s.phase === 'bet' && s.point == null && s.rules.load.length) acts.push({ type: 'load' });
  return acts;
}

/**
 * Actions:
 *   { type: 'roll', layout, set? }  set: { die: 0|1, face: 1–6 }, a Dice Control throw
 *   { type: 'colorUp' }             leave: the felt comes back
 *   { type: 'load', face }          turn a Loaded Die to a new face (between points only)
 */
export function apply(s, action, env) {
  const events = [];
  if (s.phase === 'over') throw new Error('The session is over');
  switch (action.type) {
    case 'colorUp':
      if (s.phase !== 'bet' || s.roundsPlayed < s.minRounds) throw new Error('Too early to color up');
      clearTable(s);
      s.phase = 'over';
      events.push({ type: 'colorUp' });
      break;
    case 'load': {
      if (!legalActions(s).some((a) => a.type === 'load')) throw new Error('Load the dice between points');
      const face = action.face | 0;
      if (face < 1 || face > 6) throw new Error('A die has six faces');
      s.rules.load = s.rules.load.map((l) => ({ ...l, face }));
      events.push({ type: 'load', face });
      break;
    }
    case 'roll': {
      const check = checkLayout(s, action.layout ?? {});
      if (!check.ok) throw new Error(`Illegal craps layout: ${check.reason}`);
      if (action.set && !(s.charges.set > 0)) throw new Error('No Dice Control left');
      roll(s, check, action, env, events);
      break;
    }
    default:
      throw new Error(`Unknown action ${action.type}`);
  }
  return events;
}

/** Chips on the felt come back to the bankroll (Color Up, the session's end, leaving the table). */
export function clearTable(s) {
  s.bankroll += felt(s);
  s.bets = emptyBets();
  s.come = [];
  s.point = null;
}

function throwDice(s, env, set) {
  const weights = faceWeights(s.rules);
  fire(env, 'craps:weights', { session: s, weights });
  const stream = env.rng.stream('craps');
  const dice = [1 + stream.weighted(weights[0]), 1 + stream.weighted(weights[1])];
  if (set) dice[set.die] = set.face;
  return dice;
}

function roll(s, check, action, env, events) {
  s.roundStart = s.bankroll + felt(s);
  const want = check.want;
  // Lay the chips down.
  s.bankroll -= check.cost;
  s.action += check.added;
  for (const k of STANDING) s.bets[k] = want[k];
  const oneRoll = { field: want.field, any7: want.any7, come: want.come };
  /** Everything riding on this roll (stakes.js reads it). */
  s.atRisk = felt(s) + oneRoll.field + oneRoll.any7 + oneRoll.come;
  s.lastLayout = { ...want };
  s.lastBet = check.added;
  fire(env, 'round:start', { session: s });
  fire(env, 'bet:placed', { session: s, bet: { amount: check.added } });

  // Throw.
  let set = null;
  if (action.set) {
    s.charges.set--;
    set = { die: action.set.die ? 1 : 0, face: Math.max(1, Math.min(6, action.set.face | 0)) };
  }
  let dice = throwDice(s, env, set);
  const comeOut = s.point == null;
  // Sticky Die: a seven-out is thrown again, once.
  if (!comeOut && dice[0] + dice[1] === 7 && s.charges.sticky > 0) {
    s.charges.sticky--;
    events.push({ type: 'sticky', dice });
    dice = throwDice(s, env, null);
  }
  s.dice = dice;
  const total = dice[0] + dice[1];
  const r = { dice, total, hard: dice[0] === dice[1], comeOut, point: s.point, set: !!set };
  fire(env, 'craps:roll', { session: s, roll: r });
  events.push({ type: 'roll', dice, total, comeOut, point: s.point, set });

  // Settle each bet. parts: winnings by spot; back: stakes coming off the felt to the bankroll.
  const rules = s.rules;
  const results = [];
  const parts = {};
  let back = 0;
  let lost = 0;
  let winStake = 0;
  const win = (spot, stake, profit, stays = false) => {
    parts[spot] = (parts[spot] ?? 0) + profit;
    winStake += stake;
    if (!stays) back += stake;
    results.push({ spot, result: 'win', stake, profit });
  };
  const lose = (spot, stake) => {
    lost += stake;
    results.push({ spot, result: 'lose', stake, profit: -stake });
  };
  const push = (spot, stake) => {
    back += stake;
    results.push({ spot, result: 'push', stake, profit: 0 });
  };
  const b = s.bets;
  const p = s.point;
  let pointSet = null;
  let pointMade = false;
  let sevenOut = false;

  if (comeOut) {
    if (b.pass) {
      if (total === 7) win('pass', b.pass, b.pass);
      else if (total === 11) win('pass', b.pass, b.pass * rules.eleven);
      else if (total === 2 || total === 3 || total === 12) lose('pass', b.pass);
    }
    if (b.dontPass) {
      if (total === 2 || total === 3) win('dontPass', b.dontPass, b.dontPass);
      else if (total === 12) { if (rules.barTwelve) push('dontPass', b.dontPass); else win('dontPass', b.dontPass, b.dontPass); }
      else if (total === 7 || total === 11) lose('dontPass', b.dontPass);
    }
    if ([2, 3, 7, 11, 12].includes(total)) { b.pass = 0; b.dontPass = 0; }
    else pointSet = total;
  } else {
    if (total === p) {
      pointMade = true;
      if (b.pass) win('pass', b.pass, b.pass);
      if (b.odds) win('odds', b.odds, Math.floor(b.odds * rules.oddsPay[p]));
      if (b.dontPass) lose('dontPass', b.dontPass);
    } else if (total === 7) {
      sevenOut = true;
      if (b.pass) lose('pass', b.pass);
      if (b.odds) lose('odds', b.odds);
      if (b.dontPass) win('dontPass', b.dontPass, b.dontPass);
    }
    if (pointMade || sevenOut) { b.pass = 0; b.odds = 0; b.dontPass = 0; }
  }

  // Come bets already on a number.
  const come = [];
  for (const c of s.come) {
    if (total === c.point) win('come', c.amount, c.amount);
    else if (total === 7) lose('come', c.amount);
    else come.push(c);
  }
  // A new Come bet acts like a come-out Pass bet.
  if (oneRoll.come) {
    const a = oneRoll.come;
    if (total === 7) win('come', a, a);
    else if (total === 11) win('come', a, a * rules.eleven);
    else if (total === 2 || total === 3 || total === 12) lose('come', a);
    else come.push({ amount: a, point: total });
  }
  s.come = come;

  // One-roll bets.
  if (oneRoll.field) {
    const pays = rules.field[total] ?? 0;
    if (pays) win('field', oneRoll.field, Math.floor(oneRoll.field * pays));
    else lose('field', oneRoll.field);
  }
  if (oneRoll.any7) {
    if (total === 7) win('any7', oneRoll.any7, oneRoll.any7 * rules.any7);
    else lose('any7', oneRoll.any7);
  }

  // Place bets and Hardways: off on the come-out.
  if (!comeOut) {
    for (const n of PLACES) {
      const k = `place${n}`;
      if (!b[k]) continue;
      if (total === n) win(k, b[k], Math.floor((b[k] * rules.place) / 6), true);
      else if (total === 7) { lose(k, b[k]); b[k] = 0; }
    }
    for (const n of HARDS) {
      const k = `hard${n}`;
      if (!b[k]) continue;
      if (total === n && r.hard) win(k, b[k], b[k] * rules.hard[n], true);
      else if (total === n || total === 7) { lose(k, b[k]); b[k] = 0; }
    }
  }

  // The payout pipeline: every winning bet of the roll as one payout.
  const pointsBefore = s.shooter.points;
  if (pointMade) s.shooter.points++;
  const base = Object.values(parts).reduce((a, x) => a + x, 0);
  const ctx = { session: s, roll: r, sevenOut, pointMade, points: pointsBefore };
  let won = 0;
  if (base > 0) {
    const label = Object.keys(parts).length === 1 ? SPOT_NAMES[Object.keys(parts)[0]] : 'Roll';
    won = settleWin(env, base, { ...ctx, parts, bet: { amount: winStake, game: 'craps' }, label });
  }
  s.bankroll += back + won;
  if (base > 0) fireResult(env, 'bet:won', { ...ctx, bet: { amount: winStake, game: 'craps' } });
  if (lost > 0) {
    const deferred = [];
    s.bankroll += fireResult(env, 'bet:lost', { ...ctx, bet: { amount: lost, game: 'craps' } }, deferred);
    s.bankroll += settleRefunds(env, deferred, Math.max(0, lost - won));
  }
  if (!base && !lost && results.some((x) => x.result === 'push')) fireResult(env, 'bet:push', { ...ctx, bet: { amount: 0, game: 'craps' } });

  // The point and the shooter.
  if (pointSet) s.point = pointSet;
  if (pointMade) s.point = null;
  if (sevenOut) {
    s.point = null;
    s.shooter = { points: 0, rolls: 0 };
  } else s.shooter.rolls++;

  const net = s.bankroll + felt(s) - s.roundStart;
  s.net += net;
  s.roundsPlayed++;
  events.push({
    type: 'settle', dice, total, hard: r.hard, comeOut, results, net, won: base > 0 ? won : 0,
    point: s.point, pointSet, pointMade, sevenOut, points: s.shooter.points, rolls: s.shooter.rolls,
  });
  fire(env, 'craps:resolve', { ...ctx, net, results });
  fire(env, 'round:end', { session: s, net });

  if (sevenOut && s.roundsPlayed < s.minRounds) {
    s.shooters++;
    events.push({ type: 'newShooter' });
  }
  const done = (sevenOut && s.roundsPlayed >= s.minRounds) || s.roundsPlayed >= s.stayTo
    || (felt(s) === 0 && s.bankroll < s.minimum);
  if (done) {
    clearTable(s);
    s.phase = 'over';
  } else s.phase = locked(s) ? 'point' : 'bet';
}

/** The next roll's layout if nothing changes: standing bets, and the one-roll bets again where money allows. */
export function repeatLayout(s) {
  const last = s.lastLayout ?? {};
  const want = { ...standing(s) };
  for (const k of ['field', 'any7']) want[k] = last[k] ?? 0;
  if (s.point == null) {
    // A fresh come-out: the line bets go back up.
    if (!want.pass && last.pass) want.pass = last.pass;
    if (!want.dontPass && last.dontPass) want.dontPass = last.dontPass;
  }
  return checkLayout(s, want).ok ? want : standing(s);
}
