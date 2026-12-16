import { describe, it, expect } from 'vitest';
import { createRng } from '../src/core/rng.js';
import { createHookBus } from '../src/core/hooks.js';
import { createPayout, resolvePayout } from '../src/core/payout.js';
import { FAMILY_LABEL } from '../src/content/items/index.js';
import { techniques, FLYWHEEL_TURNS } from '../src/content/items/techniques.js';
import * as bj from '../src/games/blackjack/engine.js';
import * as sl from '../src/games/slots/engine.js';

const BY_ID = Object.fromEntries(techniques.map((t) => [t.id, t]));
const item = (id) => ({ ...BY_ID[id], state: {} });

function busWith(...ids) {
  const hooks = createHookBus();
  const owned = ids.map(item);
  for (const it of owned) hooks.register(it, 'charm');
  return { hooks, owned };
}

/** A blackjack session whose shoe starts with these ranks (deal order: P, D, P, D-hole, then hits). */
function rigged(ranks, config = {}, hooks) {
  const env = { rng: createRng('techniques'), hooks, run: { heat: 0 }, table: { minimum: 100 } };
  const s = bj.createSession({ bankroll: 10000, minimum: 100, ...config }, env);
  s.shoe = [...ranks.map((rank) => ({ rank, suit: 'S' })), ...s.shoe];
  s.cut = s.shoe.length;
  return { s, env };
}

/** Blackjack config as the run builds it, after the given items' setup. */
function bjConfig(...ids) {
  const cfg = { rules: {}, shoeCards: [], charges: {} };
  for (const id of ids) BY_ID[id].setup?.(cfg, item(id));
  return cfg;
}

describe('technique definitions', () => {
  it('ships the three build pairs with their unlocks', () => {
    expect(techniques.map((t) => [t.id, t.unlock])).toEqual([
      ['marked_deck', 'build:sharp'], ['cold_read', 'build:sharp'],
      ['parts_bin', 'build:mechanic'], ['flywheel', 'build:mechanic'],
      ['inside_man', 'build:inside'], ['dirty_money', 'build:inside'],
    ]);
  });

  it('uses existing families, rarities and tags, with readable text', () => {
    for (const t of techniques) {
      expect(FAMILY_LABEL[t.family]).toBeTruthy();
      expect(['common', 'uncommon', 'rare', 'legendary']).toContain(t.rarity);
      expect(['blackjack', 'slots', 'any']).toContain(t.game);
      expect(t.tags[0]).toBe(t.game);
      expect(t.text.length).toBeGreaterThan(20);
      expect(t.name).toBeTruthy();
    }
    expect(BY_ID.parts_bin.charges).toBe(1);
  });

  it('Inside Man is text only: the run applies its discount', () => {
    expect(BY_ID.inside_man.tags).toContain('run');
    expect(BY_ID.inside_man.hooks).toBeUndefined();
    expect(BY_ID.inside_man.setup).toBeUndefined();
    expect(BY_ID.inside_man.text).toMatch(/50 Heat/);
  });
});

describe('Marked Deck', () => {
  it('shows a marked top card only while you play a hand', () => {
    const { s, env } = rigged(['5', '6', '6', '10', 'K', '10'], bjConfig('marked_deck'));
    expect(s.marked).toEqual(['A', 'K']);
    s.shoe.unshift({ rank: 'K', suit: 'H' }); // the first card dealt, on top while betting
    expect(bj.markedNext(s)).toBeNull(); // never readable while betting
    s.shoe.shift();
    bj.apply(s, { type: 'bet', amount: 100 }, env);
    expect(s.phase).toBe('play');
    expect(bj.markedNext(s)?.rank).toBe('K');
    const events = bj.apply(s, { type: 'hit' }, env);
    expect(events.find((e) => e.type === 'card').seen).toBe(true);
    expect(s.hands[0].seen).toBe(1);
  });

  it('hides unmarked cards and leaves unmarked play untouched', () => {
    const { s, env } = rigged(['5', '6', '6', '10', '9', '10'], bjConfig('marked_deck'));
    bj.apply(s, { type: 'bet', amount: 100 }, env);
    expect(bj.markedNext(s)).toBeNull();
    const events = bj.apply(s, { type: 'hit' }, env);
    expect(events.find((e) => e.type === 'card').seen).toBeUndefined();
    expect(s.hands[0].seen).toBeUndefined();
  });

  it('adds nothing to a session without it', () => {
    const { s, env } = rigged(['5', '6', '6', '10', 'K', '10'], bjConfig());
    expect('marked' in s).toBe(false);
    bj.apply(s, { type: 'bet', amount: 100 }, env);
    expect(bj.markedNext(s)).toBeNull();
    bj.apply(s, { type: 'hit' }, env);
    expect('seen' in s.hands[0]).toBe(false);
  });
});

describe('Cold Read', () => {
  // Player 11 against a dealer 16. A King is on top; the dealer then draws a 10 and busts.
  const RANKS = ['5', '6', '6', '10', 'K', '10'];

  it('pays nothing extra on a hand you read nothing about', () => {
    const { hooks } = busWith('cold_read');
    const { s, env } = rigged(RANKS, bjConfig(), hooks);
    bj.apply(s, { type: 'bet', amount: 100 }, env);
    bj.apply(s, { type: 'hit' }, env);
    expect(s.hands[0].result).toBe('win');
    expect(s.bankroll).toBe(10100);
  });

  it('+0.5 Mult for a card you saw coming (with Marked Deck)', () => {
    const { hooks } = busWith('marked_deck', 'cold_read');
    const { s, env } = rigged(RANKS, bjConfig('marked_deck'), hooks);
    bj.apply(s, { type: 'bet', amount: 100 }, env);
    bj.apply(s, { type: 'hit' }, env);
    expect(s.bankroll).toBe(10150);
  });

  it('+0.5 Mult more when you saw the hole card (Peek)', () => {
    const { hooks } = busWith('marked_deck', 'cold_read');
    const { s, env } = rigged(RANKS, { ...bjConfig('marked_deck'), charges: { peek: 1 } }, hooks);
    bj.apply(s, { type: 'bet', amount: 100 }, env);
    bj.apply(s, { type: 'peek' }, env);
    bj.apply(s, { type: 'hit' }, env);
    expect(s.bankroll).toBe(10200);
  });

  it('rewards a peek on its own, without Marked Deck', () => {
    const { hooks } = busWith('cold_read');
    const { s, env } = rigged(RANKS, { charges: { peek: 1 } }, hooks);
    bj.apply(s, { type: 'bet', amount: 100 }, env);
    bj.apply(s, { type: 'peek' }, env);
    bj.apply(s, { type: 'hit' }, env);
    expect(s.bankroll).toBe(10150);
  });
});

// Three-reel strips of four stops. At stops [0, 0, 0] the top row reads Bar, Bar, Cherry.
const STRIPS = [['bar', 'lemon', 'cherry', 'bell'], ['bar', 'lemon', 'cherry', 'bell'], ['cherry', 'bar', 'lemon', 'bell']];

function slots(config = {}, hooks) {
  const env = { rng: createRng('bin'), hooks, run: { heat: 0 }, table: { minimum: 5 } };
  const s = sl.createSession({ bankroll: 1000, minimum: 5, strips: STRIPS.map((x) => x.slice()), ...config }, env);
  return { s, env };
}

/** Put the reels at these stops (tests can't steer the RNG). */
function setStops(s, stops) {
  s.stops = stops;
  s.grid = sl.currentGrid(s);
}

describe('Parts Bin', () => {
  it('adds nothing to a session without it', () => {
    const { s, env } = slots();
    expect('swap' in s.charges).toBe(false);
    expect('bin' in s).toBe(false);
    sl.apply(s, { type: 'pull', lineBet: 1 }, env);
    expect(sl.legalActions(s).some((a) => a.type === 'stash')).toBe(false);
    expect(() => sl.apply(s, { type: 'stash', reel: 0, row: 0 }, env)).toThrow();
  });

  it('stashes between pulls and swaps onto the same reel before collecting', () => {
    const { s, env } = slots({ swaps: BY_ID.parts_bin.charges });
    expect(sl.legalActions(s).some((a) => a.type === 'stash')).toBe(false); // nothing on view yet
    sl.apply(s, { type: 'pull', lineBet: 1 }, env);
    expect(s.phase).toBe('bet'); // an empty bin doesn't pause the pull

    setStops(s, [0, 0, 1]); // reel 3 shows Bar, Lemon, Bell
    expect(sl.legalActions(s)).toContainEqual({ type: 'stash', reel: 2, row: 0 });
    sl.apply(s, { type: 'stash', reel: 2, row: 0 }, env);
    expect(s.bin).toEqual({ sym: 'bar', reel: 2 });
    expect(s.charges.swap).toBe(1); // stashing is free

    sl.apply(s, { type: 'pull', lineBet: 1 }, env);
    expect(s.phase).toBe('adjust'); // a stashed symbol pauses the pull
    setStops(s, [0, 0, 0]);
    expect(sl.legalActions(s).filter((a) => a.type === 'swap').map((a) => a.row)).toEqual([0, 2]); // not onto another Bar
    sl.apply(s, { type: 'swap', row: 0 }, env);
    expect(s.grid[0]).toEqual(['bar', 'bar', 'bar']);
    expect(s.bin).toEqual({ sym: 'cherry', reel: 2 });
    expect(s.charges.swap).toBe(0);
    expect(sl.legalActions(s).some((a) => a.type === 'swap')).toBe(false);

    const settle = sl.apply(s, { type: 'collect' }, env).find((e) => e.type === 'settle');
    expect(settle.wins).toContainEqual(expect.objectContaining({ line: 0, symbol: 'bar', run: 3 }));
    expect(s.patch).toBeUndefined(); // the swap lasts one pull
  });

  it('never bins Wilds, Coins or Sevens', () => {
    const { s, env } = slots({ swaps: 1 });
    sl.apply(s, { type: 'pull', lineBet: 1 }, env);
    for (const sym of ['wild', 'scatter', 'seven']) {
      s.grid[0][0] = sym;
      expect(sl.canStash(s, 0, 0)).toBe(false);
      expect(() => sl.apply(s, { type: 'stash', reel: 0, row: 0 }, env)).toThrow();
    }
    // Nor swaps one out of the reels.
    s.grid[0][0] = 'bell';
    sl.apply(s, { type: 'stash', reel: 0, row: 0 }, env);
    sl.apply(s, { type: 'pull', lineBet: 1 }, env);
    s.grid[1][0] = 'seven';
    expect(sl.canSwap(s, 1)).toBe(false);
  });

  it('a swapped symbol rides its stop when the reel is nudged', () => {
    const { s, env } = slots({ swaps: 1, nudges: 1 });
    sl.apply(s, { type: 'pull', lineBet: 1 }, env);
    if (s.phase === 'adjust') sl.apply(s, { type: 'collect' }, env);
    setStops(s, [0, 0, 1]);
    sl.apply(s, { type: 'stash', reel: 2, row: 0 }, env);
    sl.apply(s, { type: 'pull', lineBet: 1 }, env);
    setStops(s, [0, 0, 0]);
    sl.apply(s, { type: 'swap', row: 0 }, env);
    sl.apply(s, { type: 'nudge', reel: 2, dir: -1 }, env); // the reel drops a stop
    expect(s.grid.map((row) => row[2])).toEqual(['bell', 'bar', 'bar']);
  });

  it('upgrades add a swap each', () => {
    const cfg = { swaps: 0 };
    BY_ID.parts_bin.setup(cfg);
    BY_ID.parts_bin.setup(cfg);
    expect(cfg.swaps).toBe(2);
  });
});

describe('Flywheel', () => {
  const fly = () => {
    const self = item('flywheel');
    const notes = [];
    const fire = (name, ctx) => self.hooks[name]({ ...ctx, self, note: (t) => notes.push(t) });
    return { self, notes, fire };
  };
  const pull = (fire, session, { pays = 0, free = false } = {}) => {
    session.pending = { free };
    fire('slots:lines', { session, evaluation: { pays } });
    fire('round:end', { session });
  };

  it('gives back spent charges every few dry paid pulls: swap, then Nudge, then Hold', () => {
    const { fire, notes } = fly();
    const session = { charges: { nudge: 1, hold: 2, swap: 1 } };
    fire('session:start', { session });
    Object.assign(session.charges, { nudge: 0, hold: 1, swap: 0 });
    for (let i = 1; i < FLYWHEEL_TURNS; i++) pull(fire, session);
    expect(session.charges).toEqual({ nudge: 0, hold: 1, swap: 0 });
    pull(fire, session);
    expect(session.charges).toEqual({ nudge: 0, hold: 1, swap: 1 });
    for (let i = 0; i < FLYWHEEL_TURNS; i++) pull(fire, session);
    expect(session.charges).toEqual({ nudge: 1, hold: 1, swap: 1 });
    for (let i = 0; i < FLYWHEEL_TURNS; i++) pull(fire, session);
    expect(session.charges).toEqual({ nudge: 1, hold: 2, swap: 1 });
    expect(notes).toEqual(['+1 Parts Bin swap', '+1 Nudge', '+1 Hold']);
  });

  it('ignores winning pulls and free spins', () => {
    const { fire } = fly();
    const session = { charges: { nudge: 0, hold: 0 } };
    fire('session:start', { session });
    for (let i = 0; i < 20; i++) pull(fire, session, { pays: 5 });
    for (let i = 0; i < 20; i++) pull(fire, session, { free: true });
    expect(session.charges.nudge).toBe(0);
  });

  it('with nothing spent, hands you one Nudge at a time', () => {
    const { fire } = fly();
    const session = { charges: { nudge: 0, hold: 0 } };
    fire('session:start', { session });
    for (let i = 0; i < FLYWHEEL_TURNS; i++) pull(fire, session);
    expect(session.charges.nudge).toBe(1);
    for (let i = 0; i < FLYWHEEL_TURNS * 3; i++) pull(fire, session);
    expect(session.charges.nudge).toBe(1);
  });

  it('winds on a real machine that never pays', () => {
    const { hooks } = busWith('flywheel');
    const env = { rng: createRng('fly'), hooks, run: { heat: 0 }, table: { minimum: 5 } };
    const dry = [Array(4).fill('lemon'), Array(4).fill('bell'), Array(4).fill('lemon')];
    const s = sl.createSession({ bankroll: 1000, minimum: 5, strips: dry }, env);
    hooks.fire('session:start', { session: s, run: env.run, table: env.table, rng: env.rng, note: () => {} });
    for (let i = 0; i < FLYWHEEL_TURNS; i++) sl.apply(s, { type: 'pull', lineBet: 1 }, env);
    expect(s.charges.nudge).toBe(1);
    sl.apply(s, { type: 'pull', lineBet: 1 }, env);
    expect(s.phase).toBe('adjust'); // the Nudge is ready to use
  });
});

describe('Dirty Money', () => {
  const mult = (heat) => {
    const payout = createPayout(100);
    BY_ID.dirty_money.hooks['payout:mult']({ run: { heat }, payout });
    return resolvePayout(payout).plus;
  };

  it('pays more Mult the hotter you run', () => {
    expect(mult(0)).toBe(1);
    expect(mult(49)).toBe(1);
    expect(mult(50)).toBeCloseTo(1.3);
    expect(mult(74)).toBeCloseTo(1.3);
    expect(mult(75)).toBeCloseTo(1.6);
    expect(mult(100)).toBeCloseTo(1.6);
  });

  it('does nothing outside a run', () => {
    const payout = createPayout(100);
    BY_ID.dirty_money.hooks['payout:mult']({ payout });
    expect(payout.plus).toEqual([]);
  });
});
