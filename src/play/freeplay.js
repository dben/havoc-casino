// Free play: sit at any table with a set bankroll and any items (docs/12-roadmap.md, M1).
// Owns the bankroll, the items, the RNG and one session per game, and saves
// all of it after every action. No DOM; the table screens drive it.

import { createRng, restoreRng } from '../core/rng.js';
import { busFor, itemsFor, mazzoCard } from '../content/items/index.js';
import * as blackjack from '../games/blackjack/engine.js';
import * as roulette from '../games/roulette/engine.js';
import * as slots from '../games/slots/engine.js';
import * as poker from '../games/poker/engine.js';
import * as craps from '../games/craps/engine.js';

export const ENGINES = { blackjack, roulette, slots, poker, craps };
export const GAME_NAMES = { blackjack: 'Blackjack', roulette: 'Roulette', slots: 'Slots', poker: 'Three Card Poker', craps: 'Craps', settemezzo: 'Sette e Mezzo' };
export const TABLE_MINIMUMS = [25, 100, 500];
export const BANKROLLS = [1000, 10000, 50000, 250000];
export const SLOT_MACHINES = ['luckySevens', 'fruitStand', 'standard'];

const KEY = 'havoc:freeplay:v1';

export function defaultState(seed = `FP-${Date.now().toString(36).toUpperCase()}`) {
  return {
    version: 1,
    seed,
    bankroll: 10000,
    startBankroll: 10000,
    minimum: 100,
    machine: 'luckySevens',
    laPartage: false,
    items: [],
    run: { act: 1, heat: 0 },
    rng: null,
    pit: null,
    sessions: { blackjack: null, roulette: null, slots: null, poker: null, craps: null },
    last: { blackjack: null, roulette: null, slots: null, poker: null, craps: null },
    spins: [],
  };
}

/** Table limits for a game at the chosen minimum. Slots use 25% of the table minimum. */
export function tableFor(state, game) {
  const minimum = game === 'slots' ? Math.max(1, Math.round(state.minimum * 0.25)) : state.minimum;
  return { game, minimum, maximum: state.minimum * 50 };
}

/**
 * @param {Storage|null} storage  localStorage in the browser; null in tests.
 */
export function createFreePlay(storage = globalThis.localStorage ?? null) {
  let state = load(storage) ?? defaultState();
  let rng = state.rng ? restoreRng(state.rng) : createRng(state.seed);

  function save() {
    state.rng = rng.save();
    state.run.heat = Math.max(0, Math.min(100, state.run.heat));
    storage?.setItem(KEY, JSON.stringify(state));
  }

  function env(game, log = []) {
    return { rng, hooks: busFor(state.items, game), run: state.run, table: tableFor(state, game), log };
  }

  const session = (game) => state.sessions[game];

  /** True while a round is being played (cards out, nudges pending, free spins left). */
  function midRound(game) {
    const s = session(game);
    if (!s) return false;
    if (game === 'slots') return s.phase === 'adjust' || s.freeSpins > 0;
    return s.phase !== 'bet' && s.phase !== 'over';
  }

  /** The game with money on the table, if any. */
  const seatedAt = () => Object.keys(ENGINES).find((g) => state.sessions[g]) ?? null;

  function configFor(game) {
    const t = tableFor(state, game);
    const base = { bankroll: state.bankroll, minimum: t.minimum, maximum: t.maximum };
    if (game === 'blackjack') Object.assign(base, { rules: {}, shoeCards: [], charges: {} });
    if (game === 'roulette') Object.assign(base, { rules: { laPartage: state.laPartage }, chips: {} });
    if (game === 'slots') Object.assign(base, { machine: state.machine, extraLines: [], stripAdds: {}, middleAdds: {}, nudges: 0, holds: 0 });
    if (game === 'settemezzo') base.mazzoCards = [];
    if (game === 'poker') Object.assign(base, { rules: {}, shoeCards: [], charges: {} });
    if (game === 'craps') Object.assign(base, { rules: {}, charges: {} });
    for (const it of itemsFor(state.items, game)) {
      if (game === 'settemezzo' && it.twin) base.mazzoCards.push(mazzoCard(it));
      else it.setup?.(base, it);
    }
    if (game === 'blackjack') {
      const rules = { ...blackjack.DEFAULT_RULES, ...base.rules };
      state.pit ??= blackjack.createPitShoe({ rng }, blackjack.DEFAULT_RULES);
      if (rules.decks === state.pit.decks && rules.penetration === state.pit.penetration) base.shoe = state.pit;
    }
    return base;
  }

  /** Sit down: the whole bankroll moves to the table. Only one table at a time. */
  function sit(game) {
    if (session(game)) return session(game);
    const other = seatedAt();
    if (other) leave(other);
    const log = [];
    const e = env(game, log);
    const s = ENGINES[game].createSession(configFor(game), e);
    state.sessions[game] = s;
    e.hooks.fire('session:start', { session: s, run: state.run, table: e.table, rng, note: () => {} });
    save();
    return s;
  }

  /** Apply one action. Returns { events, log, over, summary }. */
  function act(game, action) {
    const s = session(game);
    if (!s) throw new Error(`Not seated at ${game}`);
    const log = [];
    const events = ENGINES[game].apply(s, action, env(game, log));
    if (game === 'roulette') for (const e of events) if (e.type === 'spin') state.spins = [...state.spins, e.pocket].slice(-12);
    let summary = null;
    if (ENGINES[game].isOver(s)) summary = finish(game);
    save();
    return { events, log, over: !!summary, summary };
  }

  function finish(game) {
    const s = session(game);
    const e = env(game);
    e.hooks.fire('session:end', { session: s, run: state.run, table: e.table, rng, note: () => {} });
    if (game === 'blackjack' && s.pit) state.pit = blackjack.takeShoe(s);
    ENGINES[game].clearTable?.(s); // craps: chips on the felt come back
    state.bankroll = s.bankroll;
    const summary = { game, net: s.net, rounds: s.roundsPlayed, action: s.action, broke: s.bankroll < tableFor(state, game).minimum };
    state.last[game] = summary;
    state.sessions[game] = null;
    return summary;
  }

  /** Leave between rounds. Free play lets you go before the usual minimum. */
  function leave(game) {
    if (!session(game)) return null;
    if (midRound(game)) throw new Error(`Finish the round at ${GAME_NAMES[game]} first`);
    const summary = finish(game);
    save();
    return summary;
  }

  /** Switch slot machines between pulls. */
  function switchMachine(id) {
    if (midRound('slots')) throw new Error('Finish this pull first');
    leave('slots');
    state.machine = id;
    save();
    return sit('slots');
  }

  return {
    mode: 'free',
    get state() { return state; },
    get rng() { return rng; },
    env,
    table: (game) => tableFor(state, game),
    canLeave: () => true,
    machines: () => SLOT_MACHINES,
    canSwitch: () => !midRound('slots'),
    switchMachine,
    dealer: () => null,
    session,
    sit,
    act,
    leave,
    midRound,
    seatedAt,
    /** Money in hand: the table's bankroll while seated. */
    bankroll() {
      const g = seatedAt();
      return g ? state.sessions[g].bankroll : state.bankroll;
    },
    owns: (id) => state.items.some((it) => it.id === id),
    item: (id) => state.items.find((it) => it.id === id),
    setItem(id, on, params) {
      const i = state.items.findIndex((it) => it.id === id);
      if (on && i < 0) state.items.push({ id, params, state: {} });
      if (!on && i >= 0) state.items.splice(i, 1);
      if (on && i >= 0 && params) state.items[i].params = { ...state.items[i].params, ...params };
      save();
    },
    set(patch) {
      Object.assign(state, patch);
      save();
    },
    /** New bankroll and a fresh seed. Any open session is dropped; items and table settings are kept. */
    reset(bankroll = state.startBankroll) {
      const keep = { items: state.items, minimum: state.minimum, machine: state.machine, laPartage: state.laPartage };
      state = { ...defaultState(), ...keep, bankroll, startBankroll: bankroll };
      rng = createRng(state.seed);
      save();
    },
    save,
  };
}

function load(storage) {
  try {
    const raw = storage?.getItem(KEY);
    if (!raw) return null;
    const s = JSON.parse(raw);
    return s?.version === 1 ? { ...defaultState(s.seed), ...s } : null;
  } catch {
    return null;
  }
}
