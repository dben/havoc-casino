// Run economy (docs/03-economy.md): minimums, seat fees, session lengths,
// comps, reward picks, shop prices, Heat thresholds and the clock. No DOM.

import { ITEMS, ITEM_BY_ID } from '../content/items/index.js';
import { drinks } from '../content/drinks.js';
import * as blackjack from '../games/blackjack/engine.js';
import * as roulette from '../games/roulette/engine.js';
import * as slots from '../games/slots/engine.js';

export const ENGINES = { blackjack, roulette, slots };
export const GAME_NAMES = { blackjack: 'Blackjack', roulette: 'Roulette', slots: 'Slots' };

export const HOUSES = [
  { id: 'starter', name: 'The Starter Home', price: 250000, tier: 1 },
  // M2 testing: a house cheap enough to reach Sal's Walk Out in one act.
  { id: 'test', name: 'Test House (M2)', price: 20000, tier: 1, test: true },
];

export const START_BANKROLL = 10000;
export const CREDIT_LINE = 10000; // × tier multiplier (tier 1 = ×1)
export const ROPE_SHARE = 0.1; // into Act 2: 10% of the house price

// ---------- Minimums ----------

/** Act 1 table minimum by row. */
export function rowMinimum(row) {
  if (row <= 3) return 100;
  if (row <= 6) return 250;
  return 500;
}
export const BOSS_MINIMUM = 1000;

/** Minimum bet at a node: slots 25% of the row's table minimum, High Roller ×3, boss tied to bankroll. */
export function nodeMinimum(node, bankroll = 0) {
  if (node.type === 'boss') return Math.max(BOSS_MINIMUM, Math.round((bankroll * 0.1) / 100) * 100);
  const base = rowMinimum(node.row) * (node.type === 'highroller' ? 3 : 1);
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
  blackjack: { minRounds: 4, rounds: 8, maxRounds: 12 },
  roulette: { minRounds: 4, rounds: 8, maxRounds: 12 },
  slots: { minRounds: 10, rounds: 20, maxRounds: 30 },
};
/** Sal plays all eight hands. */
export const BOSS_SESSION = { minRounds: 8, rounds: 8, maxRounds: 10 };
export const BOSS_RULES = { hitSoft17: true, penetration: 0 }; // penetration 0: reshuffles every hand

// ---------- Comps and rewards ----------

export const RATINGS = ['None', 'Bronze', 'Silver', 'Gold'];
const RATING_AT = [0, 10, 25, 60];
export const PICKS = [2, 3, 3, 4];
const ODDS = [
  [80, 18, 2, 0],
  [65, 28, 7, 0],
  [45, 38, 15, 2],
  [30, 40, 25, 5],
];
export const RARITIES = ['common', 'uncommon', 'rare', 'legendary'];

/** Comp tier (0–3) from action vs. the node's minimum bet. */
export function compTier(action, minimum) {
  let tier = 0;
  for (let i = 0; i < RATING_AT.length; i++) if (action >= RATING_AT[i] * minimum) tier = i;
  return tier;
}

/** Items the reward pool can offer: unlocked at start, not Stan's or a boss's. */
function pool(filter = {}) {
  return ITEMS.filter((it) => it.unlock === 'start' && !it.tags.includes('stan')
    && (!filter.family || it.family === filter.family)
    && (!filter.game || it.game === filter.game)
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
 * @param opts     { game, tier, minimum, owned: Set of ids, count?, tierBonus?, highRoller?, legendary? }
 * @returns        options: { kind: 'item', id, params? } | { kind: 'cash', amount }, plus Skip in the UI
 */
export function rollRewards(stream, opts) {
  const tier = Math.min(3, opts.tier + (opts.tierBonus ?? 0));
  const count = (opts.count ?? PICKS[Math.min(3, opts.tier)]) + (opts.extra ?? 0);
  const odds = ODDS[tier];
  const exclude = new Set(opts.owned);
  const out = [];
  const addItem = (id) => {
    if (!id) return false;
    exclude.add(id);
    const def = ITEM_BY_ID[id];
    out.push({ kind: 'item', id, params: def.params?.pocket !== undefined ? { pocket: randomPocket(stream) } : undefined });
    return true;
  };
  const rarity = (min = 0) => RARITIES[Math.max(min, stream.weighted(odds))];

  if (opts.legendary) addItem(pickItem(stream, { rarity: 'legendary', exclude, tag: 'boss' }));
  if (opts.highRoller) {
    addItem(pickItem(stream, { rarity: rarity(), family: 'charm', exclude }));
    while (out.length < count) {
      if (!addItem(pickItem(stream, { rarity: rarity(2), game: opts.game, exclude }))) break;
    }
  }
  let cash = false;
  for (let guard = 0; out.length < count && guard < 20; guard++) {
    const r = stream.next();
    if (r < 0.15 && !cash) {
      cash = true;
      out.push({ kind: 'cash', amount: Math.round(((10 + stream.int(21)) * opts.minimum) / 10) * 10 });
    } else if (r < 0.4) {
      addItem(pickItem(stream, { rarity: rarity(), family: 'charm', game: 'any', exclude }));
    } else {
      addItem(pickItem(stream, { rarity: rarity(), game: opts.game, exclude }));
    }
  }
  return out;
}

/** Sal's boss charms: choose 1 of 3. */
export const bossCharms = () => ITEMS.filter((it) => it.unlock === 'boss:sal').map((it) => it.id);

// ---------- Shops ----------

const CHARM_PRICE = { common: 600, uncommon: 1200, rare: 2500, legendary: 6000 };
const RIG_PRICE = { common: 400, uncommon: 900, rare: 2000, legendary: 5000 };
export const ACT_PRICE_SCALE = 1.6;

export function itemPrice(id, act = 1) {
  const def = ITEM_BY_ID[id];
  const table = def.family === 'charm' ? CHARM_PRICE : RIG_PRICE;
  return Math.round((table[def.rarity] * ACT_PRICE_SCALE ** (act - 1)) / 10) * 10;
}
export const drinkPrice = (id, act = 1) => Math.round((drinks.find((d) => d.id === id).price * ACT_PRICE_SCALE ** (act - 1)) / 10) * 10;
export const REMOVE_PRICE = { base: 500, step: 250 };
export const REROLL_PRICE = { base: 200, step: 100 };

/** Gift Shop stock: 3 charms, one rig item per game, 2 drinks. */
export function shopStock(stream, owned, { rarityOdds = ODDS[1] } = {}) {
  const exclude = new Set(owned);
  const rarity = () => RARITIES[stream.weighted(rarityOdds)];
  const items = [];
  for (let i = 0; i < 3; i++) {
    const id = pickItem(stream, { rarity: rarity(), family: 'charm', game: 'any', exclude });
    if (id) { exclude.add(id); items.push(id); }
  }
  for (const game of ['blackjack', 'roulette', 'slots']) {
    const id = pickItem(stream, { rarity: rarity(), game, exclude });
    if (id) { exclude.add(id); items.push(id); }
  }
  const ds = stream.shuffle(drinks.map((d) => d.id)).slice(0, 2);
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

/** Families whose setup grants charges: a Tune-Up runs the setup once more. */
export const CHARGED = new Set(['move', 'chip', 'control']);
export const upgradable = (entry) => {
  const def = ITEM_BY_ID[entry.id];
  return !!def && (def.params?.level !== undefined || CHARGED.has(def.family));
};

// ---------- Gaetano's Booth ----------

export const BOOTH = {
  clearHeat: (act) => 1500 * act,
  borrow: [1000, 2500, 5000],
};

// ---------- Heat ----------

export const HEAT = { watched: 25, backedOff: 50, marked: 75, office: 100, afterOffice: 40 };
export const HEAT_DECAY = 2;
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
/** Minutes after 8 PM when you reach a row (the boss at 11 PM). */
export const rowClock = (row) => (row - 1) * ROW_MINUTES;

export function clockLabel(minutes) {
  const total = 20 * 60 + minutes;
  const h24 = Math.floor(total / 60) % 24;
  const m = total % 60;
  const h12 = ((h24 + 11) % 12) + 1;
  return `${h12}:${String(m).padStart(2, '0')} ${h24 >= 12 ? 'PM' : 'AM'}`;
}
