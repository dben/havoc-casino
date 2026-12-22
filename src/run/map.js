// Act maps (docs/02-run-structure.md, "Map generation"). No DOM.
//
// A 7-column, 10-row grid. Six paths climb from row 1, each step moving to the
// same column or a neighbor, never crossing an earlier edge. Nodes no path
// reaches are dropped. Row 1 is tables only, row 5 is Gaetano's Booth and
// row 10 is Stan's Bar; the boss sits above row 10. Other rows are weighted.
// The Penthouse (Act 4 at the Estate) is a 5-row map: row 1 tables, row 5 the Bar,
// High Rollers from row 2, and fewer tables required.
// The tutorial night has its own fixed six-row map (tutorialMap).
//
// A node: { id, row, col, type, next: [ids], game?, quirk?, bounty?, bank?, machines?, minimum? }
// bank: a slots table's cabinets, [{ machine, setting, meter }] (meter in slot minimums).
// machines: the bank of older saves and the tutorial, machine ids only.

import { quirks, QUIRK_BY_ID } from '../content/quirks.js';
import { bounties } from '../content/bounties.js';
import { ITEM_BY_ID, layerOf, forGame } from '../content/items/index.js';
import { bossFor, rowsOf, HARSH_CHANCE, CASH_TABLE, BANK } from './economy.js';

export const COLS = 7;
export const ROWS = 10;
export const PATHS = 6;
export const GAMES = ['blackjack', 'roulette', 'slots', 'poker', 'craps'];
/** Base weight of each game at a table node; poker and craps are newer and a little rarer. */
export const GAME_BASE = { blackjack: 1, roulette: 1, slots: 1, poker: 0.75, craps: 0.75 };
/** Games open on one night (docs/02-run-structure.md, "Tonight's games"). */
export const GAMES_PER_NIGHT = 3;

/** Roll the night's open games, in GAMES order. `always` lists games that must be open: an archetype's own, or slots from the Black Book. */
export function rollGames(stream, always = []) {
  const rolled = stream.shuffle(GAMES);
  const open = [...new Set([...always, ...rolled])].slice(0, GAMES_PER_NIGHT);
  return GAMES.filter((g) => open.includes(g));
}

/** Tables of each game a map must have. */
export const GAME_MIN = { blackjack: 2, roulette: 2, slots: 2, poker: 1, craps: 1 };

/** Type weights for unfixed rows. */
export const WEIGHTS = { table: 45, encounter: 20, highroller: 10, bar: 9, shop: 8, cage: 5, booth: 3 };
const FIXED = { 1: 'table', 5: 'booth', 10: 'bar' };
/** A short map's fixed rows, High Roller row, fewest tables on a path and tables per game. */
const SHORT = { fixed: (rows) => ({ 1: 'table', [rows]: 'bar' }), highRollerFrom: 2, minTables: 2, gameMin: { blackjack: 1, roulette: 1, slots: 1, poker: 0, craps: 0 } };
const REST = new Set(['bar', 'shop', 'booth', 'cage']);
const TABLES = new Set(['table', 'highroller']);
const HIGH_ROLLER_FROM = 4;

export const isTable = (node) => TABLES.has(node.type);

/** Game weights: GAME_BASE, +0.15 per owned rig item for that game, up to +0.6. Shoe Cards count for poker too. */
export function gameWeights(items = []) {
  return GAMES.map((g) => {
    const rig = items.filter((e) => ITEM_BY_ID[e.id] && forGame(ITEM_BY_ID[e.id], g) && layerOf(ITEM_BY_ID[e.id]) === 'rig').length;
    return GAME_BASE[g] + Math.min(0.6, rig * 0.15);
  });
}

/** Lay out the paths: returns { nodes, edges } with nodes keyed "row:col". */
function layout(stream, rows = ROWS) {
  const nodes = new Map();
  const edges = new Set();
  const edgeList = [];
  const ensure = (row, col) => {
    const id = `${row}:${col}`;
    if (!nodes.has(id)) nodes.set(id, { id, row, col, next: [] });
    return nodes.get(id);
  };
  const crosses = (row, c, d) => edgeList.some(([r, a, b]) => r === row && ((a < c && b > d) || (a > c && b < d)));

  let firstStart = -1;
  for (let p = 0; p < PATHS; p++) {
    let col = stream.int(COLS);
    // The first two paths start apart, so row 1 always offers a choice.
    if (p === 1) while (col === firstStart) col = stream.int(COLS);
    if (p === 0) firstStart = col;
    ensure(1, col);
    for (let row = 1; row < rows; row++) {
      const options = stream.shuffle([col - 1, col, col + 1].filter((c) => c >= 0 && c < COLS));
      // Straight up never crosses, so there's always a legal step.
      const nextCol = options.find((c) => !crosses(row, col, c)) ?? col;
      const key = `${row}:${col}>${nextCol}`;
      if (!edges.has(key)) {
        edges.add(key);
        edgeList.push([row, col, nextCol]);
        ensure(row, col).next.push(`${row + 1}:${nextCol}`);
        ensure(row + 1, nextCol);
      }
      col = nextCol;
    }
  }
  for (const n of nodes.values()) n.next.sort((a, b) => Number(a.split(':')[1]) - Number(b.split(':')[1]));
  return nodes;
}

function parentsOf(nodes) {
  const parents = new Map([...nodes.keys()].map((id) => [id, []]));
  for (const n of nodes.values()) for (const c of n.next) parents.get(c).push(n.id);
  return parents;
}

/** Fewest tables on any path from a row-1 node to the top. */
export function minTablesOnPaths(map) {
  const memo = new Map();
  const walk = (id) => {
    if (memo.has(id)) return memo.get(id);
    const n = map.nodes[id];
    const here = isTable(n) ? 1 : 0;
    const kids = n.next.filter((c) => c !== map.boss);
    const v = here + (kids.length ? Math.min(...kids.map(walk)) : 0);
    memo.set(id, v);
    return v;
  };
  return Math.min(...map.start.map(walk));
}

function assignTypes(nodes, stream, items, open, noHighRoller = [], rows = ROWS, noLastBar = false) {
  const fixed = { ...(rows === ROWS ? FIXED : SHORT.fixed(rows)) };
  // Gaetano's Terms 14 (Last Call): the last row is rolled like any other.
  if (noLastBar) delete fixed[rows];
  const highRollerFrom = rows === ROWS ? HIGH_ROLLER_FROM : SHORT.highRollerFrom;
  const parents = parentsOf(nodes);
  const weightsByGame = gameWeights(items);
  const ordered = [...nodes.values()].sort((a, b) => a.row - b.row || a.col - b.col);
  for (const n of ordered) {
    delete n.type;
    delete n.game;
  }
  for (const n of ordered) {
    // Row 1 counts as one family, so the first choice mixes games.
    const family = n.row === 1 ? ordered.filter((m) => m.row === 1).map((m) => m.id) : parents.get(n.id).flatMap((p) => nodes.get(p).next);
    const sibs = [...new Set(family)].filter((id) => id !== n.id).map((id) => nodes.get(id)).filter((s) => s.type);
    let type = fixed[n.row];
    if (!type) {
      const banned = new Set();
      if (n.row < highRollerFrom) banned.add('highroller');
      for (const p of parents.get(n.id)) if (REST.has(nodes.get(p).type)) banned.add(nodes.get(p).type);
      if (fixed[n.row + 1] && REST.has(fixed[n.row + 1])) banned.add(fixed[n.row + 1]);
      for (const s of sibs) if (!TABLES.has(s.type)) banned.add(s.type);
      const types = Object.keys(WEIGHTS).filter((t) => !banned.has(t));
      type = types[stream.weighted(types.map((t) => WEIGHTS[t]))];
    }
    n.type = type;
    if (TABLES.has(type)) {
      const taken = new Set(sibs.filter((s) => s.type === type).map((s) => s.game));
      // An archetype's banned High Roller games leave the pool; with no ban the draw is unchanged.
      const allowed = type === 'highroller' && noHighRoller.length ? open.filter((g) => !noHighRoller.includes(g)) : open;
      const games = allowed.filter((g) => !taken.has(g));
      const pool = games.length ? games : allowed;
      n.game = pool[stream.weighted(pool.map((g) => weightsByGame[GAMES.indexOf(g)]))];
    }
  }
}

/** Quirks, bounties and slot machines for table nodes. Later acts roll more harsh quirks. */
function decorate(map, stream, { doubleQuirk = false } = {}) {
  const harshChance = HARSH_CHANCE[map.act] ?? 0;
  for (const n of Object.values(map.nodes)) {
    if (!isTable(n)) continue;
    const harsh = n.type === 'highroller' || (harshChance > 0 && stream.next() < harshChance);
    // At slots, an ordinary harsh table gets the Tight bank; High Rollers keep the flat penalties.
    const tight = n.game === 'slots' && n.type === 'table';
    const fits = (q) => (harsh ? q.harsh && !!q.bank === tight : !q.harsh);
    const pool = quirks.filter((q) => q.game === n.game && fits(q));
    const q = stream.pick(pool);
    n.quirk = { id: q.id };
    if (q.id === 'worn_wheel') n.quirk.params = { pocket: stream.pick([0, '00', ...Array.from({ length: 36 }, (_, i) => i + 1)]) };
    // Gaetano's Terms 7 (Double Trouble): High Rollers roll a second harsh quirk.
    const more = doubleQuirk && n.type === 'highroller' ? pool.filter((x) => x.id !== q.id) : [];
    if (more.length) {
      const q2 = stream.pick(more);
      n.quirk2 = { id: q2.id };
      if (q2.id === 'worn_wheel') n.quirk2.params = { pocket: stream.pick([0, '00', ...Array.from({ length: 36 }, (_, i) => i + 1)]) };
    }
    if (n.type === 'table') n.bounty = stream.pick(bounties.filter((b) => b.game === n.game)).id;
    if (n.game === 'slots') n.bank = rollBank(stream, q.bank === 'tight' ? BANK.mix.tight : BANK.mix.table);
  }
}

const SLOT_MACHINES = ['luckySevens', 'fruitStand', 'standard'];
const SETTINGS = Object.keys(BANK.settings);

/** A slot bank: the machines in a shuffled order, looped; settings by `mix`; meters in their ranges. */
function rollBank(stream, mix) {
  const order = stream.shuffle(SLOT_MACHINES);
  return Array.from({ length: BANK.size }, (_, i) => {
    const setting = SETTINGS[stream.weighted(SETTINGS.map((k) => mix[k]))];
    const [lo, hi] = BANK.settings[setting].meter;
    return { machine: order[i % order.length], setting, meter: lo + stream.int(hi - lo + 1) };
  });
}

/** A slots node's cabinets; an older save's machine list becomes Medium cabinets. */
export function bankOf(node) {
  if (node?.bank) return node.bank;
  return (node?.machines ?? ['standard']).map((machine) => ({ machine, setting: 'medium', meter: BANK.legacyMeter }));
}

/**
 * Tiered tables (docs/16-italian-cards.md): an ordinary table with a harsh quirk pays its
 * item picks a tier up. It is never a cash table, except in saves from before this rule.
 */
export const isTierUp = (n) => n?.type === 'table' && !!QUIRK_BY_ID[n.quirk?.id]?.harsh && n.prize !== 'cash';

/** Mark some ordinary tables past row 1 as cash tables (n.prize = 'cash'). Harsh tables stay item tables. */
function cashTables(map, stream) {
  const chance = CASH_TABLE.chance[map.act] ?? 0;
  for (const n of Object.values(map.nodes).sort((a, b) => a.row - b.row || a.col - b.col)) {
    // Every ordinary table past row 1 takes a draw, so the others keep their old rolls.
    if (n.type === 'table' && n.row > 1 && stream.next() < chance && !QUIRK_BY_ID[n.quirk?.id]?.harsh) n.prize = 'cash';
  }
}

/**
 * Generate an act map from the 'map' RNG stream.
 * @param {object} stream  rng.stream('map')
 * @param {object} opts    { act, acts, games, items, noHighRoller, prize } acts: the night's acts (picks the boss);
 *                         games: the games open tonight (all by default);
 *                         items: owned entries, for game weights;
 *                         noHighRoller: games never made High Roller tables (an archetype rule);
 *                         prize: rng.stream('prize') to mark cash tables (none without it);
 *                         noLastBar, doubleQuirk: Gaetano's Terms 14 and 7
 */
export function generateMap(stream, { act = 1, acts = 3, games = GAMES, items = [], noHighRoller = [], prize = null, noLastBar = false, doubleQuirk = false } = {}) {
  const rows = rowsOf(act);
  for (let attempt = 0; attempt < 200; attempt++) {
    const nodes = layout(stream, rows);
    // A few tries at the types on this layout before laying out again.
    for (let t = 0; t < 5; t++) {
      assignTypes(nodes, stream, items, games, noHighRoller, rows, noLastBar);
      const map = toMap(nodes, act, rows, bossFor(act, acts));
      if (valid(map, games)) {
        decorate(map, stream, { doubleQuirk });
        if (prize) cashTables(map, prize);
        return map;
      }
    }
  }
  throw new Error('Could not generate a valid map');
}

function toMap(nodes, act, rows, who) {
  const out = {};
  for (const n of nodes.values()) out[n.id] = { ...n, next: n.next.slice() };
  const boss = 'boss';
  for (const n of Object.values(out)) if (n.row === rows) n.next = [boss];
  out[boss] = { id: boss, row: rows + 1, col: Math.floor(COLS / 2), type: 'boss', game: who.game, boss: who.id, next: [] };
  const start = Object.values(out).filter((n) => n.row === 1).sort((a, b) => a.col - b.col).map((n) => n.id);
  return { act, nodes: out, start, boss, ...(rows !== ROWS ? { rows } : {}) };
}

/** Constraints: at least 4 tables on every path (2 on a short map), each open game at least GAME_MIN times. */
export function valid(map, games = GAMES) {
  const short = (map.rows ?? ROWS) !== ROWS;
  if (minTablesOnPaths(map) < (short ? SHORT.minTables : 4)) return false;
  const tables = Object.values(map.nodes).filter((n) => isTable(n));
  const need = short ? SHORT.gameMin : GAME_MIN;
  return games.every((g) => tables.filter((n) => n.game === g).length >= need[g]);
}

/** Every node reachable from `id` (or from the start row). */
export function reachable(map, ids = map.start) {
  const seen = new Set();
  const stack = [...ids];
  while (stack.length) {
    const id = stack.pop();
    if (seen.has(id)) continue;
    seen.add(id);
    stack.push(...map.nodes[id].next);
  }
  return seen;
}

/**
 * The tutorial night (docs/02-run-structure.md, "Tutorial night"): one path of six
 * fixed nodes, each teaching one thing. Row 3 is Gaetano's Offer; row 6 is the Walk Out.
 */
export function tutorialMap() {
  const col = Math.floor(COLS / 2);
  const rows = [
    { type: 'table', game: 'blackjack', minimum: 100, quirk: { id: 'das' }, bounty: 'bj_streak' },
    { type: 'table', game: 'roulette', minimum: 100, quirk: { id: 'la_partage' } },
    { type: 'offer' },
    { type: 'table', game: 'slots', minimum: 25, quirk: { id: 'hot_machine' }, machines: ['standard', 'fruitStand'] },
    { type: 'bar' },
    { type: 'walkout' },
  ];
  const nodes = {};
  rows.forEach((n, i) => {
    const row = i + 1;
    const id = `${row}:${col}`;
    nodes[id] = { id, row, col, ...n, next: row < rows.length ? [`${row + 1}:${col}`] : [] };
  });
  return { act: 1, tutorial: true, rows: rows.length, nodes, start: [`1:${col}`], boss: null };
}
