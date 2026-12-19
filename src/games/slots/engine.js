// Slots engine (docs/06-slots.md). Any grid from 3x3 to 8x5. Same contract as the other engines.
// Reel stops come from rng.stream('reels'). A machine's reel strips are fixed when it's created.

import { createReels, BASE_STRIP_COUNTS, buildStrip } from './reels.js';
import { settleWin, fireResult, fire } from '../shared/settle.js';

export const SESSION_DEFAULTS = { rounds: 20, minRounds: 10, maxRounds: 30 };
export const FREE_SPINS = 6;

/**
 * Pays × line bet, by run length 3..8 (index 0 = 3 in a row). Slot pays are "for one":
 * the amount returned, stake included. Items work on the part of a pull's return over its stake. Tuned in the sim (docs/15-balance-report.md):
 * 3x3 ≈ 89% RTP, 4x3 ≈ 92%, 5x3 ≈ 98%.
 */
export const PAYTABLE = {
  cherry: [6, 8, 15, 30, 60, 120],
  lemon: [7, 10, 20, 40, 80, 160],
  bell: [15, 25, 50, 100, 250, 500],
  bar: [25, 40, 80, 160, 400, 1000],
  doublebar: [40, 70, 150, 300, 750, 2000],
  seven: [100, 200, 1000, 3000, 10000, 50000],
};

// ---------- Lines: shapes that stretch to any width ----------

const scale = (i, reels, rows) => Math.round((i * (rows - 1)) / Math.max(1, reels - 1));

export const LINE_SHAPES = {
  row: (r) => (reels) => Array.from({ length: reels }, () => r),
  diagDown: () => (reels, rows) => Array.from({ length: reels }, (_, i) => scale(i, reels, rows)),
  diagUp: () => (reels, rows) => Array.from({ length: reels }, (_, i) => rows - 1 - scale(i, reels, rows)),
  v: () => (reels, rows) => Array.from({ length: reels }, (_, i) => {
    const half = (reels - 1) / 2;
    return Math.round(((rows - 1) * Math.abs(i - half)) / Math.max(1, half));
  }),
  zigzag: () => (reels, rows) => Array.from({ length: reels }, (_, i) => (i % 2 ? rows - 1 : 0)),
};

/** Every row plus both diagonals (3x3 = 5 lines). `extra` adds pattern lines by shape name. */
export function defaultLines(reels, rows, extra = []) {
  const lines = Array.from({ length: rows }, (_, r) => LINE_SHAPES.row(r)(reels, rows));
  lines.push(LINE_SHAPES.diagDown()(reels, rows), LINE_SHAPES.diagUp()(reels, rows));
  for (const name of extra) lines.push(LINE_SHAPES[name]()(reels, rows));
  return lines;
}

// ---------- Evaluation ----------

/** Best paying run from the left on one line. Wild substitutes for any paying symbol. */
export function evaluateLine(symbols, paytable = PAYTABLE, { cherryTwo = false } = {}) {
  let target = null;
  for (const sym of symbols) {
    if (sym === 'wild') continue;
    target = sym;
    break;
  }
  if (target === 'scatter') target = null;
  if (target === null) target = 'seven'; // an all-wild run pays as Sevens
  if (!paytable[target]) return null;
  let run = 0;
  while (run < symbols.length && (symbols[run] === target || symbols[run] === 'wild')) run++;
  if (run >= 3) return { symbol: target, run, pays: paytable[target][Math.min(run, 8) - 3] };
  if (cherryTwo && run === 2 && target === 'cherry') return { symbol: 'cherry', run: 2, pays: 1 };
  return null;
}

/** grid[row][reel] for the given stops. */
export function gridFromStops(reels, stops, rows) {
  return Array.from({ length: rows }, (_, r) => reels.map((strip, i) => strip[(stops[i] + r) % strip.length]));
}

export function evaluateGrid(grid, lines, paytable = PAYTABLE) {
  const reels = grid[0].length;
  const cherryTwo = reels === 3;
  const wins = [];
  lines.forEach((line, i) => {
    const w = evaluateLine(line.map((row, reel) => grid[row][reel]), paytable, { cherryTwo });
    if (w) wins.push({ line: i, ...w });
  });
  // Free spins count Scatters on the first three reels only, so a wider grid
  // doesn't make the bonus more frequent (docs/06-slots.md).
  let scatters = 0;
  for (const row of grid) for (let reel = 0; reel < Math.min(3, reels); reel++) if (row[reel] === 'scatter') scatters++;
  return { wins, pays: wins.reduce((a, w) => a + w.pays, 0), scatters };
}

/**
 * Exact return to player for a machine by enumerating every stop combination.
 * Free spins (3+ scatters) are folded in, retriggers included.
 * Uses a fast path (precomputed columns, no per-combination allocation); it must
 * agree with evaluateGrid, which the tests check.
 */
export function exactRtp(reels, rows, lines, paytable = PAYTABLE) {
  const n = reels.length;
  const lens = reels.map((r) => r.length);
  // cols[reel][stop][row] -> symbol
  const cols = reels.map((strip) => strip.map((_, stop) => Array.from({ length: rows }, (_, r) => strip[(stop + r) % strip.length])));
  const scat = reels.map((strip, i) => strip.map((_, stop) => (i < 3 ? cols[i][stop].filter((x) => x === 'scatter').length : 0)));
  const cherryTwo = n === 3;
  const total = lens.reduce((a, b) => a * b, 1);
  const stops = new Array(n).fill(0);
  const syms = new Array(n);
  let lineReturn = 0;
  let triggers = 0;
  let hits = 0;
  for (let c = 0; c < total; c++) {
    let pays = 0;
    for (const line of lines) {
      for (let i = 0; i < n; i++) syms[i] = cols[i][stops[i]][line[i]];
      const w = evaluateLine(syms, paytable, { cherryTwo });
      if (w) pays += w.pays;
    }
    lineReturn += pays;
    if (pays > 0) hits++;
    let sc = 0;
    for (let i = 0; i < n; i++) sc += scat[i][stops[i]];
    if (sc >= 3) triggers++;
    for (let i = 0; i < n; i++) {
      if (++stops[i] < lens[i]) break;
      stops[i] = 0;
    }
  }
  const L = lineReturn / total / lines.length; // per unit of total bet
  const p = triggers / total;
  return { rtp: L / (1 - FREE_SPINS * p), lineRtp: L, triggerChance: p, hitRate: hits / total };
}

// ---------- Machines ----------

// Strip counts tuned so every machine sits near 89% RTP on 3x3 (docs/15-balance-report.md).
// `jackpot`: what pays a cabinet's meter (docs/18-slot-banks.md): the symbol across the whole
// middle row, Wilds counting only where `wild` is set. Each hits about once in 1,000–1,500 pulls on 3x3.
export const MACHINES = {
  standard: { name: 'Standard', counts: BASE_STRIP_COUNTS, jackpot: { symbol: 'seven', wild: true } },
  // Two Sevens per strip, fewer Cherries: same return, much higher variance.
  luckySevens: { name: 'Lucky Sevens', counts: { ...BASE_STRIP_COUNTS, seven: 2, cherry: 4, lemon: 6, bell: 4 }, jackpot: { symbol: 'seven', wild: false } },
  // Fruit pays double; no Sevens or Wilds: the low-variance machine.
  fruitStand: { name: 'Fruit Stand', counts: { ...BASE_STRIP_COUNTS, seven: 0, wild: 0, cherry: 7 }, fruitDouble: true, jackpot: { symbol: 'doublebar', wild: false } },
};

/** Share of each losing pull's stake that feeds the cabinet's meter. */
export const METER_FEED = 0.05;

/** Does this grid pay the meter: the jackpot symbol across the whole middle row? */
export function hitsJackpot(grid, machine) {
  const jp = machine.jackpot;
  if (!jp) return false;
  const row = grid[Math.floor(grid.length / 2)];
  return row.some((x) => x === jp.symbol) && row.every((x) => x === jp.symbol || (jp.wild && x === 'wild'));
}

/** The grid's return before item effects, including the cabinet's progressive jackpot. */
export function slotPayout(s, evaluation = evaluateGrid(s.grid, s.lines, s.paytable)) {
  return {
    linePay: Math.round(evaluation.pays * s.lineBet * (s.payScale ?? 1)),
    jackpot: s.meter != null && hitsJackpot(s.grid, MACHINES[s.machine]) ? s.meter : null,
  };
}

export function machinePaytable(machine) {
  if (!machine.fruitDouble) return PAYTABLE;
  const t = { ...PAYTABLE };
  for (const f of ['cherry', 'lemon']) t[f] = t[f].map((x) => x * 2);
  return t;
}

// ---------- Session ----------

/**
 * @param {object} config { bankroll, minimum, machine?, reels?, rows?, extraLines?, stripAdds?, middleAdds?, nudges?, holds?, rounds?, payScale?, meter?, meterReset? }
 *   minimum is the slot node's minimum total bet.
 *   payScale: the cabinet's setting, applied to line pays (docs/18-slot-banks.md). Default 1.
 *   meter: the cabinet's progressive meter in dollars (none without it); meterReset is where it restarts after paying.
 *   stripAdds: symbols added to (or, if negative, removed from) every strip, e.g. { lemon: 2 }.
 *   middleAdds: symbols added to the middle reel only, e.g. { wild: 1 }. A Wild on every
 *   reel took a 3x3 machine from 89% to about 150%; on the middle reel it's about 106%.
 */
export function stripCounts(machine, adds = {}) {
  const counts = { ...machine.counts };
  for (const [sym, n] of Object.entries(adds)) counts[sym] = Math.max(0, (counts[sym] ?? 0) + n);
  return counts;
}

/** Each reel's fixed ordering; the middle reel gets middleAdds on top of stripAdds. */
function buildReels(stream, reelCount, machine, config) {
  const reels = createReels(stream, reelCount, buildStrip(stripCounts(machine, config.stripAdds)));
  const mid = config.middleAdds;
  if (mid && Object.values(mid).some((n) => n)) {
    const adds = { ...config.stripAdds };
    for (const [sym, n] of Object.entries(mid)) adds[sym] = (adds[sym] ?? 0) + n;
    reels[Math.floor(reelCount / 2)] = stream.shuffle(buildStrip(stripCounts(machine, adds)));
  }
  return reels;
}

// ---------- Parts Bin ----------
// After a pull settles you may stash one symbol you can see (it stays on the reel). On a
// later pull, before collecting, a swap charge puts it over a spot on the reel it came
// from, and what was there goes into the bin. The swapped symbol rides its strip stop,
// so a Nudge or Kick carries it along. Wilds, Coins and Sevens never go in the bin.

export const UNBINNABLE = new Set(['wild', 'scatter', 'seven']);
export const binnable = (sym) => !UNBINNABLE.has(sym);

/** The grid for the current stops, with a swapped-in symbol if one is on view. */
export function currentGrid(s) {
  const grid = gridFromStops(s.reels, s.stops, s.rows);
  const p = s.patch;
  if (p) {
    const len = s.reels[p.reel].length;
    const row = (p.idx - s.stops[p.reel] + len) % len;
    if (row < s.rows) grid[row][p.reel] = p.sym;
  }
  return grid;
}

const hasBin = (s) => s.charges.swap !== undefined;

export function canStash(s, reel, row) {
  const sym = s.grid?.[row]?.[reel];
  return hasBin(s) && s.phase === 'bet' && !!sym && binnable(sym) && !(s.bin?.sym === sym && s.bin.reel === reel);
}

export function canSwap(s, row) {
  if (s.phase !== 'adjust' || !s.bin || !(s.charges.swap > 0)) return false;
  const sym = s.grid?.[row]?.[s.bin.reel];
  return !!sym && binnable(sym) && sym !== s.bin.sym;
}

export function createSession(config, env) {
  const machine = MACHINES[config.machine ?? 'standard'];
  const reelCount = config.reels ?? 3;
  const rows = config.rows ?? 3;
  const lines = defaultLines(reelCount, rows, config.extraLines);
  const unit = Math.max(1, Math.ceil(config.minimum / lines.length));
  const s = {
    game: 'slots',
    machine: config.machine ?? 'standard',
    paytable: machinePaytable(machine),
    reels: config.strips ?? buildReels(env.rng.stream('machine'), reelCount, machine, config),
    rows,
    lines,
    unit,
    bankroll: config.bankroll,
    minimum: config.minimum,
    rounds: config.rounds ?? SESSION_DEFAULTS.rounds,
    minRounds: config.minRounds ?? SESSION_DEFAULTS.minRounds,
    roundsPlayed: 0,
    action: 0,
    net: 0,
    // Extra lines can make the cheapest pull cost a little more than the minimum.
    phase: config.bankroll < unit * lines.length ? 'over' : 'bet',
    charges: { nudge: config.nudges ?? 0, hold: config.holds ?? 0 },
    freeSpins: 0,
    lineBet: 0,
    stops: new Array(reelCount).fill(0),
    grid: null,
    pending: null,
    lastPaid: 0,
    payScale: config.payScale ?? 1,
  };
  if (config.meter != null) {
    s.meter = config.meter;
    s.meterReset = config.meterReset ?? 0;
  }
  if (config.swaps) {
    s.charges.swap = config.swaps;
    s.bin = null;
  }
  return s;
}

export const isOver = (s) => s.phase === 'over';

export function lineBetOptions(s) {
  if (s.freeSpins > 0) return [s.lineBet];
  return [1, 2, 3, 5, 10].map((u) => u * s.unit).filter((b) => b * s.lines.length <= s.bankroll);
}

export function legalActions(s) {
  if (s.phase === 'bet') {
    const acts = lineBetOptions(s).map((lineBet) => ({ type: 'pull', lineBet }));
    if (s.charges.hold > 0 && s.grid && s.freeSpins === 0) {
      for (const lineBet of lineBetOptions(s)) {
        // Hold any non-empty set of reels short of all of them.
        for (let mask = 1; mask < (1 << s.reels.length) - 1; mask++) {
          const hold = s.reels.map((_, i) => i).filter((i) => mask & (1 << i));
          acts.push({ type: 'pull', lineBet, hold });
        }
      }
    }
    if (s.roundsPlayed >= s.minRounds && s.freeSpins === 0) acts.push({ type: 'colorUp' });
    if (hasBin(s) && s.grid) {
      for (let row = 0; row < s.rows; row++) for (let reel = 0; reel < s.reels.length; reel++) if (canStash(s, reel, row)) acts.push({ type: 'stash', reel, row });
    }
    return acts;
  }
  if (s.phase === 'adjust') {
    const acts = [{ type: 'collect' }];
    if (s.cheats) acts.push({ type: 'kick' });
    for (let row = 0; row < s.rows; row++) if (canSwap(s, row)) acts.push({ type: 'swap', row });
    if (s.charges.nudge > 0) {
      for (let reel = 0; reel < s.reels.length; reel++) acts.push({ type: 'nudge', reel, dir: 1 }, { type: 'nudge', reel, dir: -1 });
    }
    return acts;
  }
  return [];
}

export function apply(s, action, env) {
  const events = [];
  switch (action.type) {
    case 'colorUp':
      if (s.phase !== 'bet' || s.roundsPlayed < s.minRounds) throw new Error('Too early to color up');
      s.phase = 'over';
      events.push({ type: 'colorUp' });
      break;
    case 'pull':
      pull(s, action, env, events);
      break;
    case 'kick': {
      if (!s.cheats || s.phase !== 'adjust') throw new Error('Kick only before collecting');
      const stream = env.rng.stream('cheats');
      const indices = stream.shuffle(s.reels.map((_, i) => i)).slice(0, 1 + stream.int(2));
      const moves = indices.map((reel) => {
        const dir = stream.pick([-1, 1]);
        const len = s.reels[reel].length;
        s.stops[reel] = (s.stops[reel] + dir + len) % len;
        return { reel, dir };
      });
      s.grid = currentGrid(s);
      events.push({ type: 'kick', moves, grid: s.grid });
      break;
    }
    case 'nudge': {
      if (s.phase !== 'adjust' || s.charges.nudge <= 0) throw new Error('No nudges left');
      const len = s.reels[action.reel].length;
      s.stops[action.reel] = (s.stops[action.reel] + (action.dir > 0 ? 1 : len - 1)) % len;
      s.charges.nudge--;
      s.grid = currentGrid(s);
      events.push({ type: 'nudge', reel: action.reel, dir: action.dir, grid: s.grid });
      break;
    }
    case 'stash': {
      if (!canStash(s, action.reel, action.row)) throw new Error('Nothing to stash there');
      s.bin = { sym: s.grid[action.row][action.reel], reel: action.reel };
      events.push({ type: 'stash', ...s.bin });
      break;
    }
    case 'swap': {
      if (!canSwap(s, action.row)) throw new Error('Nothing to swap there');
      const { reel, sym } = s.bin;
      const out = s.grid[action.row][reel];
      s.patch = { reel, idx: (s.stops[reel] + action.row) % s.reels[reel].length, sym };
      s.bin = { sym: out, reel };
      s.charges.swap--;
      s.grid = currentGrid(s);
      events.push({ type: 'swap', reel, row: action.row, sym, out, grid: s.grid });
      break;
    }
    case 'collect':
      if (s.phase !== 'adjust') throw new Error('Nothing to collect');
      settle(s, env, events);
      break;
    default:
      throw new Error(`Unknown action ${action.type}`);
  }
  return events;
}

function pull(s, action, env, events) {
  if (s.phase !== 'bet') throw new Error('Not ready to pull');
  const free = s.freeSpins > 0;
  const lineBet = free ? s.lineBet : action.lineBet;
  if (!lineBetOptions(s).includes(lineBet)) throw new Error(`Bad line bet ${lineBet}`);
  const bet = free ? 0 : lineBet * s.lines.length;
  const hold = action.hold ?? [];
  if (hold.length) {
    if (free || s.charges.hold <= 0 || !s.grid) throw new Error('Hold not available');
    s.charges.hold--;
  }
  s.roundStart = s.bankroll;
  s.bankroll -= bet;
  s.action += bet;
  s.lineBet = lineBet;
  s.pending = { bet, free };
  if (free) s.freeSpins--;
  fire(env, 'round:start', { session: s });
  if (bet) fire(env, 'bet:placed', { session: s, bet: { amount: bet, game: 'slots' } });

  const stream = env.rng.stream('reels');
  s.stops = s.stops.map((stop, i) => (hold.includes(i) ? stop : stream.int(s.reels[i].length)));
  s.grid = gridFromStops(s.reels, s.stops, s.rows);
  events.push({ type: 'pull', grid: s.grid, held: hold, free });
  fire(env, 'slots:stop', { session: s });

  if (s.charges.nudge > 0 || (s.charges.swap > 0 && s.bin) || (s.cheats && action.review)) s.phase = 'adjust';
  else settle(s, env, events);
}

function settle(s, env, events) {
  const e = evaluateGrid(s.grid, s.lines, s.paytable);
  fire(env, 'slots:lines', { session: s, evaluation: e });
  const { linePay, jackpot } = slotPayout(s, e);
  const ctx = { session: s, evaluation: e, bet: { amount: s.pending.bet, game: 'slots' }, free: s.pending.free, label: 'Pull' };
  let won = 0;
  if (e.pays > 0) {
    // Like the tables, the payout pipeline works on winnings: only the part over the stake.
    const gross = linePay;
    const stake = s.pending.bet;
    won = gross > stake ? stake + settleWin(env, gross - stake, ctx) : gross;
    s.bankroll += won;
    fireResult(env, 'bet:won', ctx);
  } else if (s.pending.bet) {
    s.bankroll += fireResult(env, 'bet:lost', ctx);
  }
  if (s.meter != null) {
    if (jackpot !== null) {
      // The meter pays as it stands, outside the item pipeline, then restarts.
      s.bankroll += jackpot;
      won += jackpot;
      s.meter = s.meterReset;
      events.push({ type: 'jackpot', amount: jackpot });
    } else if (s.pending.bet && won < s.pending.bet) {
      s.meter += Math.round(s.pending.bet * METER_FEED);
    }
  }
  if (e.scatters >= 3) {
    s.freeSpins += FREE_SPINS;
    events.push({ type: 'freeSpins', added: FREE_SPINS });
  }
  const net = s.bankroll - s.roundStart;
  s.net += net;
  if (!s.pending.free) s.roundsPlayed++;
  s.lastPaid = won;
  events.push({ type: 'settle', wins: e.wins, paid: won, net });
  fire(env, 'round:end', { session: s, net });
  s.pending = null;
  delete s.patch; // a swapped-in symbol only lasts for its pull
  const broke = s.freeSpins === 0 && s.bankroll < s.unit * s.lines.length;
  s.phase = (s.roundsPlayed >= s.rounds && s.freeSpins === 0) || broke ? 'over' : 'bet';
}
