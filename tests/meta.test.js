import { describe, expect, it } from 'vitest';
import { ITEMS, ITEM_BY_ID } from '../src/content/items/index.js';
import { drinks } from '../src/content/drinks.js';
import { feats, FEAT_BY_ID, FEAT_FOR } from '../src/content/feats.js';
import { loadProfile, recordNight, corruptionStage, shownStage, CORRUPTION } from '../src/meta/profile.js';
import { cloutFor } from '../src/meta/clout.js';
import { createRun } from '../src/run/run.js';
import { rollRewards, shopStock, isOpen } from '../src/run/economy.js';
import { createRng } from '../src/core/rng.js';

function storage() {
  const data = new Map();
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v), removeItem: (k) => data.delete(k) };
}

function onFloor(store, seed = 'META-1') {
  const run = createRun(store);
  run.start(seed);
  run.lightCandle();
  run.takeOffer(run.state.offers.find((o) => o !== 'wheel_remembers') ?? run.state.offers[0]);
  run.toFloor();
  return run;
}

const locked = [...ITEMS, ...drinks].filter((d) => d.unlock?.startsWith('feat:'));

describe('locked content', () => {
  it('every feat unlock points at a real feat, and every feat item is locked behind it', () => {
    for (const d of locked) expect(FEAT_BY_ID[d.unlock.slice(5)]).toBeTruthy();
    for (const f of feats) for (const id of f.unlocks) expect((ITEM_BY_ID[id] ?? drinks.find((d) => d.id === id)).unlock).toBe(`feat:${f.id}`);
    expect(locked.length).toBe(Object.keys(FEAT_FOR).length);
  });

  it('keeps locked items out of rewards and shops on the first-boot pool', () => {
    const lockedIds = new Set(locked.map((d) => d.id));
    const stream = createRng('pool').stream('r');
    for (let i = 0; i < 300; i++) {
      for (const game of ['blackjack', 'roulette', 'slots']) {
        for (const o of rollRewards(stream, { game, tier: 3, minimum: 100, owned: new Set(), highRoller: i % 2 === 0 })) {
          if (o.kind === 'item') expect(lockedIds.has(o.id)).toBe(false);
        }
      }
      const stock = shopStock(stream, new Set());
      for (const it of [...stock.items, ...stock.drinks]) expect(lockedIds.has(it.id)).toBe(false);
    }
  });

  it('opens an item once its feat is known, or for everything', () => {
    const def = ITEM_BY_ID.five_card_charlie;
    expect(isOpen(def)).toBe(false);
    expect(isOpen(def, new Set(['five_cards']))).toBe(true);
    expect(isOpen(def, 'all')).toBe(true);
    expect(isOpen(ITEM_BY_ID.grudge, 'all')).toBe(false); // build items have their own way in
  });
});

describe('feats', () => {
  it('a feat done tonight opens its item tonight and is saved to the profile', () => {
    const store = storage();
    const run = onFloor(store);
    const S = run.state;
    const table = Object.values(S.map.nodes).find((n) => n.type === 'table' && n.game === 'blackjack');
    S.at = Object.values(S.map.nodes).find((n) => n.next.includes(table.id))?.id ?? null;
    S.bankroll = 20000;
    run.enter(table.id);
    // A five-card winner, as the engine reports it.
    const hand = { cards: ['2', '3', '4', '5', '6'].map((rank) => ({ rank, suit: 'S' })), bet: 100, result: 'win' };
    const log = [];
    const fresh = run.featCheck('round', { game: 'blackjack', events: [{ type: 'settle', hands: [hand], dealer: [], net: 100 }] }, log);
    expect(fresh.map((f) => f.id)).toContain('five_cards');
    expect(log.some((l) => l.source === 'Feat')).toBe(true);
    expect(S.feats).toContain('five_cards');
    expect(loadProfile(store).feats.five_cards).toBeTruthy();
    expect(run.openPool(ITEM_BY_ID.five_card_charlie)).toBe(true);
    // Doing it again isn't new.
    expect(run.featCheck('round', { game: 'blackjack', events: [{ type: 'settle', hands: [hand], dealer: [], net: 100 }] })).toEqual([]);
    // The next night starts with it known.
    const next = onFloor(store, 'META-2');
    expect(next.state.known).toContain('five_cards');
    expect(next.openPool(ITEM_BY_ID.five_card_charlie)).toBe(true);
  });

  it('counts streak feats across rounds: two naturals in a row', () => {
    const run = onFloor(null);
    run.state.node = { id: 'x', minimum: 100 };
    const nat = { type: 'settle', hands: [{ cards: [{ rank: 'A', suit: 'S' }, { rank: 'K', suit: 'S' }], bet: 100, result: 'blackjack' }], dealer: [], net: 150 };
    const lose = { type: 'settle', hands: [{ cards: [], bet: 100, result: 'lose' }], dealer: [], net: -100 };
    expect(run.featCheck('round', { game: 'blackjack', events: [nat] })).toEqual([]);
    expect(run.featCheck('round', { game: 'blackjack', events: [lose] })).toEqual([]);
    expect(run.featCheck('round', { game: 'blackjack', events: [nat] })).toEqual([]);
    expect(run.featCheck('round', { game: 'blackjack', events: [nat] }).map((f) => f.id)).toEqual(['back_to_back']);
  });

  it('records a losing feat at the end of the night: Early Night', () => {
    const run = onFloor(null);
    run.state.bankroll = 0;
    const e = run.end('busted');
    expect(e.feats).toContain('early_bust');
    expect(e.clout.lines.some((l) => l.label.includes('new feat'))).toBe(true);
  });
});

describe('Clout, Respect and corruption', () => {
  it('pays Clout for stops, bosses, peak, feats, a win and skipped picks', () => {
    const S = {
      stats: { nodes: 10, peak: 300000, skips: 2 },
      bosses: { sal: { beaten: true }, valentina: { beaten: false } },
      ending: { won: true, netWorth: 290000, house: 250000, feats: ['scrammed'] },
    };
    const c = cloutFor(S);
    // 20 stops + 25 Sal + 30 peak + 10 feat + 150 win + 2 surplus + 6 skips
    expect(c.total).toBe(20 + 25 + 30 + 10 + 150 + 2 + 6);
  });

  it('records a night once, with corruption by result and a history line', () => {
    const store = storage();
    const entry = { name: 'Denise', ending: 'busted', won: false };
    recordNight('n1', { clout: 40, won: false, entry }, store);
    expect(recordNight('n1', { clout: 40, won: false, entry }, store)).toBeNull();
    recordNight('n2', { clout: 400, won: true, entry: { ...entry, won: true } }, store);
    const p = loadProfile(store);
    expect(p).toMatchObject({ clout: 440, cloutEarned: 440, nights: 2, wins: 1, corruption: CORRUPTION.loss + CORRUPTION.win });
    expect(p.history[0].won).toBe(true);
    expect(corruptionStage(p.corruption).stage).toBe(1);
    expect(shownStage(200)).toBe(1); // stages past 1 aren't built yet
  });

  it('a finished night writes Clout to the profile; the tutorial adds no corruption', () => {
    const store = storage();
    const run = onFloor(store);
    run.state.bankroll = 0;
    const e = run.end('busted');
    expect(loadProfile(store).clout).toBe(e.clout.total);
    expect(loadProfile(store).corruption).toBe(CORRUPTION.loss);
    const tut = createRun(store);
    tut.startTutorial();
    tut.end('short');
    expect(loadProfile(store).corruption).toBe(CORRUPTION.loss);
  });
});
