// Run economy (docs/03-economy.md): minimums, seat fees, session lengths,
// comps, reward picks, shop prices, Heat thresholds and the clock. No DOM.

import { ITEMS, ITEM_BY_ID, forGame } from '../content/items/index.js';
import { drinks } from '../content/drinks.js';
import * as blackjack from '../games/blackjack/engine.js';
import * as roulette from '../games/roulette/engine.js';
import * as slots from '../games/slots/engine.js';
import * as settemezzo from '../games/settemezzo/engine.js';
import * as poker from '../games/poker/engine.js';
import * as craps from '../games/craps/engine.js';

export const ENGINES = { blackjack, roulette, slots, poker, craps, settemezzo };
export const GAME_NAMES = { blackjack: 'Blackjack', roulette: 'Roulette', slots: 'Slots', poker: 'Three Card Poker', craps: 'Craps', settemezzo: 'Sette e Mezzo' };

/**
 * House tiers (docs/02-run-structure.md). `stakes` multiplies table minimums, boss floors,
 * shop and Booth prices, the credit line and (unless `start` is set) the $10,000 starting
 * bankroll. A tier opens for an archetype once it has won
 * the tier below (src/meta/profile.js). `acts`: the Estate's night has a fourth act, the
 * Penthouse; `ropes` replaces the default share of the price for its later ropes.
 */
export const HOUSES = [
  { id: 'starter', name: 'The Starter Home', price: 250000, tier: 1, stakes: 1 },
  { id: 'colonial', name: 'The Colonial', price: 500000, tier: 2, stakes: 1.5 },
  { id: 'lake', name: 'The Lake House', price: 750000, tier: 3, stakes: 2, start: 17500 },
  { id: 'estate', name: 'The Estate', price: 1000000, tier: 4, stakes: 2.5, acts: 4, start: 15000, ropes: { 4: 0.5 } },
  // The tutorial night's house. Not offered at the Shrine.
  { id: 'trailer', name: 'A Single-Wide Trailer', price: 40000, tier: 1, stakes: 1, hidden: true },
];
export const HOUSE_BY_ID = Object.fromEntries(HOUSES.map((h) => [h.id, h]));
/** A house's stake multiplier (1 for unknown ids). */
export const stakesOf = (id) => HOUSE_BY_ID[id]?.stakes ?? 1;

export const START_BANKROLL = 10000;
/** The night's starting bankroll at a house: its own `start`, else $10,000 scaled by stakes. */
export const startBankroll = (house) => HOUSE_BY_ID[house]?.start ?? Math.round(START_BANKROLL * stakesOf(house));
export const CREDIT_LINE = 10000; // × tier multiplier (tier 1 = ×1)
export const ACTS = 3;
/** Acts in a night at a house: 3, or 4 at the Estate. */
export const actsOf = (house) => HOUSE_BY_ID[house]?.acts ?? ACTS;
/** The Velvet Rope into each act, as a share of the house price (a house's `ropes` override). */
export const ROPES = { 2: 0.08, 3: 0.4 };
/**
 * The rope into `act` at a house. Act 2's is twice the house's starting bankroll (8% of the
 * Starter Home's price), so a higher tier's first rope is no harder to reach than tier 1's;
 * later ropes are a share of the price.
 */
export function ropeFor(houseId, act) {
  const price = HOUSE_BY_ID[houseId]?.price ?? HOUSES[0].price;
  if (act === 2) return Math.min(Math.round(price * ROPES[2]), 2 * startBankroll(houseId));
  return Math.round(price * (HOUSE_BY_ID[houseId]?.ropes?.[act] ?? ROPES[act] ?? 0));
}
export const VIG = 0.25; // added to markers at the start of each new act

export const ACT_NAMES = { 1: 'The Main Floor', 2: 'The High Limit Salon', 3: 'The Back Room', 4: 'The Penthouse' };
export const ACT_BG = { 1: 'bg.lobby', 2: 'bg.highlimit', 3: 'bg.backroom', 4: 'bg.penthouse' };

/** Each act's boss in a three-act night. Sal also runs the Walk Out; Gaetano's table is dawn. */
export const BOSSES = {
  1: { id: 'sal', name: 'Sal', title: 'Sal, the Pit Boss', game: 'blackjack', portrait: 'portrait.sal', sub: 'Pit boss · Act 1 boss' },
  2: { id: 'valentina', name: 'Countess Valentina', title: 'Countess Valentina', game: 'roulette', portrait: 'portrait.valentina', sub: 'High Limit Salon · Act 2 boss' },
  3: { id: 'gaetano', name: 'Gaetano', title: "Gaetano's Table", game: 'settemezzo', portrait: 'portrait.gaetano', sub: 'Dawn · His table, his rules' },
};
/** The Back Room's boss when the night goes on to the Penthouse. His dealer always qualifies. */
export const CARMINE_BOSS = { id: 'carmine', name: 'Carmine', title: "Carmine's Game", game: 'poker', portrait: 'portrait.carmine', sub: 'Back Room · Act 3 boss' };
export const BOSS_BY_ID = Object.fromEntries([...Object.values(BOSSES), CARMINE_BOSS].map((b) => [b.id, b]));
/** The boss of `act` in a night of `acts` acts: Gaetano always has the last table. */
export function bossFor(act, acts = ACTS) {
  if (act >= acts) return BOSSES[3];
  return act === 3 ? CARMINE_BOSS : BOSSES[act] ?? BOSSES[1];
}

// ---------- Minimums ----------

/** Table minimums by act for rows 1–3, 4–6 and 7–10 (docs/03-economy.md). */
const ROW_MINIMUMS = { 1: [100, 250, 500], 2: [1000, 2500, 5000], 3: [5000, 7500, 10000], 4: [25000, 50000, 50000] };
export const BOSS_MINIMUM = { 1: 1000, 2: 10000, 3: 25000, 4: 100000 };

/** Scale a tier-1 dollar amount by a house's stakes, to the nearest $25 (unchanged at ×1). */
export const atStakes = (amount, stakes = 1) => (stakes === 1 ? amount : Math.round((amount * stakes) / 25) * 25);

/** Table minimum by row and act, at the house's stakes. */
export function rowMinimum(row, act = 1, stakes = 1) {
  const band = ROW_MINIMUMS[act] ?? ROW_MINIMUMS[1];
  return atStakes(row <= 3 ? band[0] : row <= 6 ? band[1] : band[2], stakes);
}

/** A boss's floor minimum at the house's stakes. */
export const bossMinimum = (act = 1, stakes = 1) => atStakes(BOSS_MINIMUM[act] ?? BOSS_MINIMUM[1], stakes);

/** Minimum bet at a node: slots 25% of the row's table minimum, High Roller ×3, boss tied to bankroll. */
export function nodeMinimum(node, bankroll = 0, act = 1, stakes = 1, bossShare = 0.1) {
  if (node.minimum) return node.minimum; // tutorial nodes set their own
  if (node.type === 'boss') return Math.max(bossMinimum(act, stakes), Math.round((bankroll * bossShare) / 100) * 100);
  const base = rowMinimum(node.row, act, stakes) * (node.type === 'highroller' ? 3 : 1);
  return node.game === 'slots' ? Math.round(base * 0.25) : base;
}

/** Table max: 50× the table minimum (slots: 50× the row's table minimum). Halved while Backed Off. */
export function nodeMaximum(node, minimum, heat = 0) {
  const tableMin = node.game === 'slots' ? minimum * 4 : minimum;
  const max = tableMin * 50;
  return heat >= HEAT.backedOff ? Math.floor(max / 2) : max;
}

/** Seat fee: 1× the minimum. Bosses charge none. */
export const seatFee = (node, minimum) => (node.type === 'boss' ? 0 : minimum);

// ---------- Sessions ----------

export const SESSION = {
  blackjack: { minRounds: 3, rounds: 6, maxRounds: 12 },
  roulette: { minRounds: 3, rounds: 5, maxRounds: 12 },
  slots: { minRounds: 5, rounds: 10, maxRounds: 30 },
  poker: { minRounds: 5, rounds: 10, maxRounds: 15 },
  // Rolls: one shooter's turn, at least 6 rolls, 20 at most (docs/07-more-games.md).
  craps: { minRounds: 6, rounds: 20, maxRounds: 20 },
};
/** Bosses play all eight rounds. */
export const BOSS_SESSION = { minRounds: 8, rounds: 8, maxRounds: 10 };
/** Stan's stake for the secret act, in table minimums (the table minimum is the house price / 250). */
export const SECRET_STAKE = 20;
/**
 * The pit shoe at regular blackjack tables: 4 decks cut at 85%, so the count swings
 * further and lasts longer than in a 6-deck shoe. Free Play keeps the 6-deck default.
 */
export const PIT_RULES = { decks: 4, penetration: 0.85 };
/** "One more hand" past a blackjack session's hands, up to its maxRounds: Heat per extra hand. */
export const EXTRA_HAND_HEAT = 2;
/**
 * Croupier bias (docs/05-roulette.md). Each regular roulette table's croupier favors a
 * stretch of `sector` neighboring pockets by `weight` (pockets weigh 10). The board
 * shows `board` earlier spins when you sit down.
 */
export const CROUPIER = { sector: 5, weight: 10, board: 36 };
export const BOSS_RULES = { hitSoft17: true, penetration: 0 }; // penetration 0: reshuffles every hand
/**
 * Slot banks (docs/18-slot-banks.md). A slots table is `size` cabinets, its machines in a
 * repeating loop. Each cabinet has a hidden setting: `pays` scales line pays, `meter` is the
 * range its progressive meter starts in, in slot minimums (it restarts at the low end).
 * `mix` weighs the settings: ordinary tables, and tables with the Tight bank quirk.
 */
export const BANK = {
  size: 9,
  settings: {
    easy: { pays: 0.97, meter: [10, 60] },
    medium: { pays: 0.93, meter: [20, 70] },
    hard: { pays: 0.87, meter: [30, 80] },
  },
  mix: { table: { easy: 5, medium: 3, hard: 1 }, tight: { easy: 1, medium: 2, hard: 6 } },
  /** Old saves' cabinets: Medium, with a meter in the middle of its range. */
  legacyMeter: 45,
};

/** Chance a regular table rolls a harsh quirk, by act. High Rollers always do. */
export const HARSH_CHANCE = { 1: 0, 2: 0.4, 3: 0.6, 4: 0.75 };

// ---------- Comps and rewards ----------

export const RATINGS = ['None', 'Bronze', 'Silver', 'Gold'];
export const RATING_AT = [0, 5, 15, 35];
export const PICKS = [2, 3, 3, 4];
const ODDS = [
  [80, 18, 2, 0],
  [65, 28, 7, 0],
  [45, 38, 15, 2],
  [30, 40, 25, 5],
];
export const RARITIES = ['common', 'uncommon', 'rare', 'legendary'];
/** Cash rewards: this many table minimums (inclusive range). */
export const CASH_REWARD = [2, 6];
/**
 * Cash tables: some ordinary tables pay a comp in cash instead of an item pick, so the
 * slots fill more slowly. `chance` per act (row 1 is never one); `pay` is table minimums
 * by comp tier (None, Bronze, Silver, Gold). Slots count 4 minimums as one, as in rewards.
 */
export const CASH_TABLE = { chance: { 1: 0.3, 2: 0.45, 3: 0.5, 4: 0.5 }, pay: [1, 2, 3, 4] };

/** Comp tier (0–3) from action vs. the node's minimum bet. */
export function compTier(action, minimum) {
  let tier = 0;
  for (let i = 0; i < RATING_AT.length; i++) if (action >= RATING_AT[i] * minimum) tier = i;
  return tier;
}

/**
 * Is an item or drink in this player's pool? Open from the start, opened by a feat in
 * `feats` (a Set of feat ids, or 'all'), or by the casino's corruption `stage` ('stage:N').
 * Boss, build and Made items have their own ways in (Made items: only Gaetano's Booth).
 */
export const isOpen = (def, feats = new Set(), stage = 0) => (def.unlock ?? 'start') === 'start'
  || (def.unlock.startsWith('feat:') && (feats === 'all' || feats.has(def.unlock.slice(5))))
  || (def.unlock.startsWith('stage:') && def.rarity !== 'made' && (feats === 'all' || stage >= Number(def.unlock.slice(6))));
/** The first-boot pool: what a new profile can find. */
export const FIRST_BOOT = (def) => isOpen(def);

/**
 * Items the reward pool can offer: open (filter.open, a predicate; the first-boot pool
 * without one), not Stan's or a boss's.
 */
function pool(filter = {}) {
  const open = filter.open ?? FIRST_BOOT;
  return ITEMS.filter((it) => open(it) && !it.tags.includes('stan')
    && (!filter.family || it.family === filter.family)
    && (!filter.game || forGame(it, filter.game))
    && (!filter.rarity || it.rarity === filter.rarity)
    && (!filter.notFamily || it.family !== filter.notFamily)
    && (!filter.tag || it.tags.includes(filter.tag)));
}

/** Pick an item id at a rarity, falling back to the nearest rarity with stock. Skips owned and excluded ids. */
export function pickItem(stream, { rarity = 'common', exclude = new Set(), ...filter }) {
  const start = RARITIES.indexOf(rarity);
  const order = [start, ...[1, 2, 3].flatMap((d) => [start - d, start + d])].filter((i) => i >= 0 && i < RARITIES.length);
  for (const i of order) {
    const options = pool({ ...filter, rarity: RARITIES[i] }).filter((it) => !exclude.has(it.id));
    if (options.length) return stream.pick(options).id;
  }
  return null;
}

/** A random pocket for pocket mods found as rewards. */
export const randomPocket = (stream) => stream.pick([0, '00', ...Array.from({ length: 36 }, (_, i) => i + 1)]);

/**
 * Roll a reward pick.
 * @param stream   rng.stream('rewards')
 * @param opts     { game (none: any game), tier, minimum, owned: Set of ids, count?, tierBonus?, highRoller?, legendary?, open?, usable? }  usable: limits the legendary to items that work tonight
 * @returns        options: { kind: 'item', id, params? } | { kind: 'cash', amount }, plus Skip in the UI
 */
export function rollRewards(stream, opts) {
  const tier = Math.min(3, opts.tier + (opts.tierBonus ?? 0));
  const count = (opts.count ?? PICKS[Math.min(3, opts.tier)]) + (opts.extra ?? 0);
  const odds = ODDS[tier];
  const exclude = new Set(opts.owned);
  const open = opts.open;
  const out = [];
  const addItem = (id) => {
    if (!id) return false;
    exclude.add(id);
    const def = ITEM_BY_ID[id];
    out.push({ kind: 'item', id, params: def.params?.pocket !== undefined ? { pocket: randomPocket(stream) } : undefined });
    return true;
  };
  const rarity = (min = 0) => RARITIES[Math.max(min, stream.weighted(odds))];

  // Introductions: a legendary from outside the pool (a boss charm, or the Devil's Ace).
  if (opts.legendary) addItem(pickItem(stream, { rarity: 'legendary', exclude, open: (d) => INTRODUCTIONS(d) && (opts.usable?.(d) ?? true) }));
  if (opts.highRoller) {
    addItem(pickItem(stream, { rarity: rarity(), family: 'charm', exclude, open }));
    while (out.length < count) {
      if (!addItem(pickItem(stream, { rarity: rarity(2), game: opts.game, exclude, open }))) break;
    }
  }
  let cash = false;
  for (let guard = 0; out.length < count && guard < 20; guard++) {
    const r = stream.next();
    if (r < 0.13 && !cash) {
      cash = true;
      out.push({ kind: 'cash', amount: Math.round(((CASH_REWARD[0] + stream.int(CASH_REWARD[1] - CASH_REWARD[0] + 1)) * opts.minimum) / 10) * 10 });
    } else if (r < 0.4) {
      addItem(pickItem(stream, { rarity: rarity(), family: 'charm', game: 'any', exclude, open }));
    } else {
      addItem(pickItem(stream, { rarity: rarity(), game: opts.game, exclude, open }));
    }
  }
  return out;
}

/** What Gaetano's Introductions can offer: boss charms and the Devil's Ace, wherever they're locked. */
const INTRODUCTIONS = (def) => def.rarity === 'legendary' && (def.tags.includes('boss') || def.unlock === 'introductions');

/** A boss's charms: choose 1 of 3. */
export const bossCharms = (boss = 'sal') => ITEMS.filter((it) => it.unlock === `boss:${boss}` && it.family === 'charm').map((it) => it.id);

// ---------- Shops ----------

const CHARM_PRICE = { common: 600, uncommon: 1200, rare: 2500, legendary: 6000, made: 8000 };
const RIG_PRICE = { common: 400, uncommon: 900, rare: 2000, legendary: 5000 };
export const ACT_PRICE_SCALE = 1.6;

export function itemPrice(id, act = 1, stakes = 1) {
  const def = ITEM_BY_ID[id];
  const table = def.family === 'charm' ? CHARM_PRICE : RIG_PRICE;
  return Math.round((table[def.rarity] * stakes * ACT_PRICE_SCALE ** (act - 1)) / 10) * 10;
}
export const drinkPrice = (id, act = 1, stakes = 1) => Math.round((drinks.find((d) => d.id === id).price * stakes * ACT_PRICE_SCALE ** (act - 1)) / 10) * 10;
export const REMOVE_PRICE = { base: 500, step: 250 };
export const REROLL_PRICE = { base: 200, step: 100 };

/** Gift Shop stock: 3 charms (+extra), one item per floor game, 2 drinks. `open`: the pool predicate. */
export function shopStock(stream, owned, { rarityOdds = ODDS[1], extra = 0, open = FIRST_BOOT, games = ['blackjack', 'roulette', 'slots', 'poker', 'craps'] } = {}) {
  const exclude = new Set(owned);
  const rarity = () => RARITIES[stream.weighted(rarityOdds)];
  const items = [];
  for (let i = 0; i < 3 + extra; i++) {
    const id = pickItem(stream, { rarity: rarity(), family: 'charm', game: 'any', exclude, open });
    if (id) { exclude.add(id); items.push(id); }
  }
  for (const game of games) {
    const id = pickItem(stream, { rarity: rarity(), game, exclude, open });
    if (id) { exclude.add(id); items.push(id); }
  }
  const ds = stream.shuffle(drinks.filter(open).map((d) => d.id)).slice(0, 2);
  return {
    items: items.map((id) => ({ id, params: ITEM_BY_ID[id].params?.pocket !== undefined ? { pocket: randomPocket(stream) } : undefined, sold: false })),
    drinks: ds.map((id) => ({ id, sold: false })),
  };
}

// ---------- Stan's Bar ----------

export const BAR = {
  coolOff: { price: 400, heat: 15 },
  tuneUp: 600,
  trim: 300,
  items: { strategy_card: 250, stans_medal: 600, house_key: 1500 },
  houseKeyChance: 0.2, // tier 1
};
export const TRIM_SYMBOLS = ['cherry', 'lemon', 'bell', 'bar'];

/** Highest Magnet level from Tune-Ups; the Engineer (keystone) raises it. */
export const MAGNET_CAP = { base: 5, engineer: 7 };
export const CHARM_SLOTS = 6;
export const ACTIVE_SLOTS = 3; // Moves, Chips, Controls or slot Multipliers per game
/** Families that share the per-game active slots. */
export const LIMITED = new Set(['move', 'chip', 'control', 'mult']);

/** Families whose setup grants charges: a Tune-Up runs the setup once more. */
export const CHARGED = new Set(['move', 'chip', 'control']);
export const upgradable = (entry) => {
  const def = ITEM_BY_ID[entry.id];
  return !!def && (def.params?.level !== undefined || CHARGED.has(def.family));
};

// ---------- Gaetano's Booth ----------

// ---------- The Cage ----------

export const CAGE = { depositFee: 0.1, withdrawFee: 0.05 };

export const BOOTH = {
  clearHeat: (act, stakes = 1) => atStakes(1500 * act, stakes),
  borrow: [1000, 2500, 5000],
};

// ---------- Heat ----------

export const HEAT = { watched: 25, backedOff: 50, marked: 75, office: 100, afterOffice: 40 };
export const CHEAT_HEAT = { peek: 5, sleight: 15, kick: 8, bump: 18 };
/**
 * Getting caught: each paid cheat at or above `from` Heat (counting its own cost) has
 * (Heat − from) × perPoint chance to send you to the Back Office after the round.
 * About 1.5% at Heat 30, 4.5% at 50, 8% at 74, 12% at 100. Caught, you lose the table's
 * winnings, its bounty and comps, and pay Gaetano `fine` of the bankroll you leave with.
 */
export const CAUGHT = { from: 20, perPoint: 0.0015, fine: 0.1 };
export const HEAT_DECAY = 2;
/** Losing to Carmine with Cheat items: give one up, or owe Gaetano this share of the bankroll you walked in with. */
export const OFFICE_MARKER = 0.25;
export const BIG_WIN = 20; // a round won at 20× the table minimum: +3 Heat
export const COUNTING_JUMP = 8; // a blackjack bet over 8× the last one: +2 Heat

export function heatState(heat) {
  if (heat >= HEAT.office) return { id: 'office', name: 'The Back Office', fizzle: 0.3 };
  if (heat >= HEAT.marked) return { id: 'marked', name: 'Marked', fizzle: 0.3 };
  if (heat >= HEAT.backedOff) return { id: 'backedOff', name: 'Backed Off', fizzle: 0.1 };
  if (heat >= HEAT.watched) return { id: 'watched', name: 'Watched', fizzle: 0.1 };
  return { id: 'clear', name: 'Clear', fizzle: 0 };
}

// ---------- Clock ----------

export const ROW_MINUTES = 18;
export const ACT_MINUTES = 180;
/** Rows in an act's map: 10, or 5 in the Penthouse (5 AM to 6 AM, 12 minutes a row). */
export const ACT_ROWS = { 4: 5 };
export const rowsOf = (act) => ACT_ROWS[act] ?? 10;
const actLength = (act) => (act >= 4 ? 60 : ACT_MINUTES);
/** Minutes after 8 PM when you reach a row of an act (each boss on the hour: 11 PM, 2 AM, 5 AM, 6 AM). */
export const rowClock = (row, act = 1) => (act - 1) * ACT_MINUTES + (row - 1) * (actLength(act) / rowsOf(act));
/** Dawn: when the last act's boss table ends (5 AM, or 6 AM after the Penthouse). */
export const dawnClock = (acts = ACTS) => (acts - 1) * ACT_MINUTES + actLength(acts);

// ---------- High Water milestones (docs/02-run-structure.md) ----------

/** Recorded when net worth first reaches them; awarded only if you get out with the money. */
export function milestoneList(housePrice) {
  return [
    ...[2, 5, 10].map((x) => ({ id: `x${x}`, label: `${x}× the house price`, at: housePrice * x })),
    ...[1e6, 2e6, 5e6, 1e7, 2.5e7].map((v) => ({ id: `m${v}`, label: `$${(v / 1e6).toLocaleString('en-US')} million`, at: v })),
  ];
}
/** Icarus: reach this, then go Busted or Cut Off. */
export const icarusLine = (housePrice) => Math.min(1e6, housePrice * 4);

export function clockLabel(minutes) {
  const total = 20 * 60 + minutes;
  const h24 = Math.floor(total / 60) % 24;
  const m = total % 60;
  const h12 = ((h24 + 11) % 12) + 1;
  return `${h12}:${String(m).padStart(2, '0')} ${h24 >= 12 ? 'PM' : 'AM'}`;
}
