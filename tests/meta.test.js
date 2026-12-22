import { describe, expect, it } from 'vitest';
import { ITEMS, ITEM_BY_ID } from '../src/content/items/index.js';
import { drinks } from '../src/content/drinks.js';
import { feats, FEAT_BY_ID, FEAT_FOR } from '../src/content/feats.js';
import { loadProfile, saveProfile, buyNode, recordNight, corruptionStage, shownStage, CORRUPTION, corruptionFor } from '../src/meta/profile.js';
import { BOOK, NODE_BY_ID, canBuy, needsFor } from '../src/content/blackbook.js';
import { cloutFor } from '../src/meta/clout.js';
import { createRun } from '../src/run/run.js';
import { rollRewards, shopStock, isOpen } from '../src/run/economy.js';
import { createRng } from '../src/core/rng.js';
import { GAMES } from '../src/run/map.js';

function storage() {
  const data = new Map();
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v), removeItem: (k) => data.delete(k) };
}

function onFloor(store, seed = 'META-1') {
  const run = createRun(store);
  run.start(seed, { games: GAMES });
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
  it('a feat done tonight is kept at the end of the night and opens its item the next night', () => {
    const store = storage();
    const run = onFloor(store);
    const S = run.state;
    const table = Object.values(S.map.nodes).find((n) => n.type === 'table' && n.game === 'blackjack');
    S.at = Object.values(S.map.nodes).find((n) => n.next.includes(table.id))?.id ?? null;
    S.bankroll = 20000;
    run.enter(table.id);
    // A five-card winner, as the engine reports it.
    const hand = { cards: ['2', '3', '4', '5', '6'].map((rank) => ({ rank, suit: 'S' })), bet: 100, result: 'win' };
    const fresh = run.featCheck('round', { game: 'blackjack', events: [{ type: 'settle', hands: [hand], dealer: [], net: 100 }] });
    expect(fresh.map((f) => f.id)).toContain('five_cards');
    expect(S.feats).toContain('five_cards');
    // Quiet until the night ends: not saved, and the item stays out of tonight's pool.
    expect(loadProfile(store).feats.five_cards).toBeUndefined();
    expect(run.openPool(ITEM_BY_ID.five_card_charlie)).toBe(false);
    // Doing it again isn't new.
    expect(run.featCheck('round', { game: 'blackjack', events: [{ type: 'settle', hands: [hand], dealer: [], net: 100 }] })).toEqual([]);
    run.state.session = null;
    run.state.bankroll = 0;
    expect(run.end('busted').feats).toContain('five_cards');
    expect(loadProfile(store).feats.five_cards).toBeTruthy();
    // The next night starts with it known.
    const next = onFloor(store, 'META-2');
    expect(next.state.known).toContain('five_cards');
    expect(next.openPool(ITEM_BY_ID.five_card_charlie)).toBe(true);
  });

  it('keeps three new feats a night, winning endings first', () => {
    const store = storage();
    const run = onFloor(store);
    run.state.feats = ['five_cards', 'green', 'bar_crawl', 'free_spins'];
    run.state.walkout = { takeHome: 250000, leave: 0 };
    const e = run.end('scrammed');
    expect(e.feats).toEqual(['scrammed', 'five_cards', 'green']);
    expect(e.featsOver).toEqual(['bar_crawl', 'free_spins']);
    expect(Object.keys(loadProfile(store).feats).sort()).toEqual(['five_cards', 'green', 'scrammed']);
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
    expect(p).toMatchObject({ clout: 440, cloutEarned: 440, nights: 2, wins: 1, corruption: CORRUPTION.win });
    expect(p.history[0].won).toBe(true);
    expect(corruptionStage(p.corruption).stage).toBe(1);
    expect(shownStage(200)).toBe(5);
  });

  it('losing nights add corruption only above the Starter Home', () => {
    expect(corruptionFor(false, 1)).toBe(0);
    expect(corruptionFor(false, 2)).toBe(CORRUPTION.loss);
    expect(corruptionFor(true, 1)).toBe(CORRUPTION.win);
    const store = storage();
    recordNight('n1', { won: false, tier: 2 }, store);
    expect(loadProfile(store).corruption).toBe(CORRUPTION.loss);
  });

  it('a finished night writes Clout to the profile; the tutorial adds no corruption', () => {
    const store = storage();
    const run = onFloor(store);
    run.state.bankroll = 0;
    const e = run.end('busted');
    expect(loadProfile(store).clout).toBe(e.clout.total);
    expect(loadProfile(store).corruption).toBe(0); // a Starter Home loss
    const tut = createRun(store);
    tut.startTutorial();
    tut.end('scrammed');
    expect(loadProfile(store).corruption).toBe(0);
  });
});

describe('the Black Book', () => {
  it('has about 30 contacts in four branches, each tier reachable', () => {
    const buyable = BOOK.filter((n) => n.tier !== 'key');
    expect(buyable.length).toBeGreaterThanOrEqual(28);
    for (const n of BOOK) for (const id of needsFor(n)) expect(NODE_BY_ID[id]).toBeTruthy();
    expect(canBuy(NODE_BY_ID.seed_2, [], 999).ok).toBe(false);
    expect(canBuy(NODE_BY_ID.seed_2, ['seed_1'], 999).ok).toBe(true);
    expect(canBuy(NODE_BY_ID.count_book, ['pocket_chart'], 999).ok).toBe(false); // needs a tier 2 shoe contact
    expect(canBuy(NODE_BY_ID.open_hand, ['count_book'], 999).why).toMatch(/Deed/);
  });

  it('spends Clout once per contact', () => {
    const store = storage();
    saveProfile({ clout: 50 }, store);
    buyNode('seed_1', 30, store);
    expect(loadProfile(store)).toMatchObject({ clout: 20, book: ['seed_1'] });
    expect(() => buyNode('seed_1', 30, store)).toThrow(/Already/);
    expect(() => buyNode('floor_man', 30, store)).toThrow(/Clout/);
  });

  it('applies bought contacts from the next night: money, kit, slots and house rules', () => {
    const store = storage();
    saveProfile({ book: ['seed_1', 'seed_2', 'pocket_chart', 'deep_pockets', 'coat_check', 'floor_man', 'la_partage', 'v_line', 'comp_desk'] }, store);
    const run = onFloor(store, 'BOOK-1');
    const S = run.state;
    expect(S.bankroll).toBeGreaterThanOrEqual(12000);
    expect(run.owns('strategy_card')).toBe(true);
    expect(run.charmSlots()).toBe(7);
    expect(run.drinkSlots()).toBe(4);
    const table = (game) => {
      const n = Object.values(S.map.nodes).find((x) => x.type === 'table' && x.game === game);
      S.at = Object.values(S.map.nodes).find((x) => x.next.includes(n.id))?.id ?? null;
      S.bankroll = 50000;
      S.node = null;
      S.screen = 'map';
      run.enter(n.id);
      return S.session;
    };
    expect(table('blackjack').rules.surrender).toBe(true);
    expect(table('roulette').rules.laPartage).toBe(true);
    expect(table('slots').lines.length).toBe(6);
    // The tutorial plays without the book.
    const tut = createRun(store);
    tut.startTutorial();
    expect(tut.state.book).toEqual([]);
  });
});

describe('corruption and former players', () => {
  const history = [
    { name: 'Ray Ortiz', job: 'a roofer', archetype: 'exdealer', ending: 'scrammed', won: true, netWorth: 260000, act: 2 },
    { name: 'Denise Albright', job: 'a dental hygienist', archetype: 'regular', ending: 'busted', won: false, netWorth: 0, act: 1 },
  ];

  it('reads the stage and past suckers from the profile at the shrine', () => {
    const store = storage();
    saveProfile({ corruption: 7, history }, store);
    const run = onFloor(store, 'FORMER-1');
    expect(run.state.stage).toBe(1);
    expect(run.state.formers.map((f) => f.name)).toEqual(['Ray Ortiz', 'Denise Albright']);
    expect(run.encounterApi().cameoOpen()).toBe(true);
  });

  it('puts at most one past sucker in each act, with a line from their ending', () => {
    const store = storage();
    saveProfile({ corruption: 0, history }, store);
    let found = null;
    for (let i = 0; i < 30 && !found; i++) {
      const run = onFloor(store, `FORMER-${i}`);
      const S = run.state;
      const bar = Object.values(S.map.nodes).find((n) => n.type === 'bar');
      if (!bar) continue;
      S.at = Object.values(S.map.nodes).find((n) => n.next.includes(bar.id))?.id ?? null;
      run.enter(bar.id);
      if (S.node.former) found = { run, former: S.node.former };
    }
    expect(found).toBeTruthy();
    expect(found.former.line.length).toBeGreaterThan(5);
    expect(found.former.portrait).toMatch(/^portrait\./);
    expect(found.run.encounterApi().cameoOpen()).toBe(false); // one an act
  });

  it('keeps Renovations out of the pool until stage 1, and A Familiar Face until someone is in the history', async () => {
    const { ENCOUNTER_BY_ID } = await import('../src/content/encounters.js');
    expect(ENCOUNTER_BY_ID.renovations.stage).toBe(1);
    const run = onFloor(null, 'FORMER-X');
    expect(ENCOUNTER_BY_ID.familiar_face.available(run.encounterApi())).toBe(false);
  });
});
