import { describe, expect, it } from 'vitest';
import { loadProfile, saveProfile, recordNight, buyNode, tierWon } from '../src/meta/profile.js';
import { createRun } from '../src/run/run.js';
import { ITEM_BY_ID } from '../src/content/items/index.js';
import { HOUSES, nodeMinimum, itemPrice, BOOTH, CREDIT_LINE } from '../src/run/economy.js';
import { GAMES } from '../src/run/map.js';

function storage() {
  const data = new Map();
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v), removeItem: (k) => data.delete(k) };
}
const won = (store, night, tier, archetype = 'regular') => recordNight(night, { won: true, tier, archetype }, store);

describe('house tiers', () => {
  it('scale minimums, boss floors and prices by the house\'s stakes', () => {
    const lake = HOUSES.find((h) => h.id === 'lake');
    expect(nodeMinimum({ type: 'table', row: 1, game: 'blackjack' }, 0, 1, 1)).toBe(100);
    expect(nodeMinimum({ type: 'table', row: 4, game: 'blackjack' }, 0, 1, 1.5)).toBe(375);
    expect(nodeMinimum({ type: 'table', row: 1, game: 'blackjack' }, 0, 2, lake.stakes)).toBe(2000);
    expect(nodeMinimum({ type: 'boss' }, 0, 1, 2)).toBe(2000);
    expect(itemPrice('lucky_penny', 1, 2)).toBe(2 * itemPrice('lucky_penny', 1));
    expect(BOOTH.clearHeat(1, 2)).toBe(3000);
  });

  it('open one at a time for each character, and only a first win at a tier pays a Deed', () => {
    const store = storage();
    won(store, 'n1', 1);
    expect(tierWon(loadProfile(store), 'regular')).toBe(1);
    expect(loadProfile(store).deeds).toBe(0);
    won(store, 'n2', 2);
    won(store, 'n3', 2, 'exdealer');
    const p = loadProfile(store);
    expect(p.deeds).toBe(1);
    expect(p.deedTiers).toEqual([2]);
    expect(tierWon(p, 'exdealer')).toBe(2);
    recordNight('n4', { won: false, tier: 3, archetype: 'regular' }, store);
    expect(tierWon(loadProfile(store), 'regular')).toBe(2);
  });

  it('treat an older profile\'s wins as Starter Home wins', () => {
    const store = storage();
    store.setItem('havoc:profile:v1', JSON.stringify({ wins: 1, history: [{ archetype: 'nonna', won: true }, { archetype: 'regular', won: false }] }));
    const p = loadProfile(store);
    expect(tierWon(p, 'nonna')).toBe(1);
    expect(tierWon(p, 'regular')).toBe(0);
    expect(p.deeds).toBe(0);
  });

  it('let the shrine pick only houses this character has opened, with their credit line', () => {
    const store = storage();
    const run = createRun(store);
    run.start('TIER-1');
    expect(run.houseChoices().map((h) => h.unlocked)).toEqual([true, false, false, false]);
    expect(() => run.setHouse('colonial')).toThrow(/Starter Home/);
    won(store, 'n1', 1);
    run.setHouse('colonial');
    expect(run.state.credit).toBe(CREDIT_LINE * 1.5);
    expect(run.state.run.housePrice).toBe(500000);
    expect(run.stakes()).toBe(1.5);
    run.lightCandle();
    run.takeOffer(run.state.offers.find((o) => o !== 'wheel_remembers') ?? run.state.offers[0]);
    run.toFloor();
    const row1 = run.choices().find((c) => c.node.game === 'blackjack' && c.node.type === 'table');
    if (row1) expect(row1.minimum).toBe(150);
  });

  it('spend a Deed on a keystone', () => {
    const store = storage();
    saveProfile({ ...loadProfile(store), clout: 1000, deeds: 1 }, store);
    expect(() => buyNode('open_hand', 400, store, 2)).toThrow(/Deed/);
    const p = buyNode('open_hand', 400, store, 1);
    expect(p.deeds).toBe(0);
    expect(p.clout).toBe(600);
  });
});

describe('keystones', () => {
  const withBook = (ids, seed) => {
    const store = storage();
    saveProfile({ ...loadProfile(store), book: ids, tutorialDone: true }, store);
    const run = createRun(store);
    run.start(seed, { games: GAMES });
    run.lightCandle();
    run.takeOffer(run.state.offers.find((o) => o !== 'wheel_remembers') ?? run.state.offers[0]);
    run.toFloor();
    return run;
  };
  const enter = (run, pred) => {
    const S = run.state;
    const nodes = Object.values(S.map.nodes);
    const target = nodes.find(pred);
    S.at = nodes.find((n) => n.next.includes(target.id))?.id ?? null;
    S.screen = 'map';
    S.node = null;
    run.enter(target.id);
    return target;
  };

  it('Open Hand marks one blackjack table an act, and its hole card is face up', () => {
    const run = withBook(['open_hand'], 'KEY-OPEN');
    const marked = Object.values(run.state.map.nodes).filter((n) => n.openHand);
    expect(marked).toHaveLength(1);
    expect(marked[0].game).toBe('blackjack');
    enter(run, (n) => n.openHand);
    run.ctl.act('blackjack', { type: 'bet', amount: run.state.session.minimum });
    expect(run.state.session.holeShown).toBe(true);
    expect(Object.values(withBook([], 'KEY-OPEN').state.map.nodes).some((n) => n.openHand)).toBe(false);
  });

  it('the Engineer lifts the Magnet cap from 5 to 7', () => {
    for (const [ids, cap] of [[[], 5], [['engineer'], 7]]) {
      const run = withBook(ids, 'KEY-ENG');
      run.state.items.push({ id: 'magnet', params: { pocket: 17, level: cap }, state: {} });
      run.state.bankroll = 1e6;
      enter(run, (n) => n.type === 'bar');
      expect(() => run.tuneUp(run.state.items.findIndex((e) => e.id === 'magnet'))).toThrow(/as far as it goes/);
    }
  });

  it('the Repairman shows each cabinet\'s setting', () => {
    for (const [ids, shown] of [[[], false], [['repairman'], true]]) {
      const run = withBook(ids, 'KEY-REP');
      run.state.bankroll = 1e5;
      const node = enter(run, (n) => n.type === 'table' && n.game === 'slots');
      const bank = run.ctl.bank();
      expect(bank.every((c) => 'setting' in c)).toBe(shown);
      if (shown) expect(bank.map((c) => c.setting)).toEqual(node.bank.map((c) => c.setting));
    }
  });

  it('Old Friends offers three uncommon charms on the first map', () => {
    const run = withBook(['old_friends'], 'KEY-FRIENDS');
    const { options } = run.state.friends;
    expect(options).toHaveLength(3);
    for (const id of options) expect(ITEM_BY_ID[id]).toMatchObject({ family: 'charm', rarity: 'uncommon' });
    run.takeFriend(options[1]);
    expect(run.state.items.some((e) => e.id === options[1])).toBe(true);
    expect(run.state.friends).toBeNull();
    expect(() => run.takeFriend(options[0])).toThrow();
  });
});

describe('house bankrolls and ropes', () => {
  it('start bigger at higher houses, and the first rope is twice the start', async () => {
    const { startBankroll, ropeFor } = await import('../src/run/economy.js');
    expect([startBankroll('starter'), startBankroll('colonial'), startBankroll('lake')]).toEqual([10000, 15000, 17500]);
    expect(ropeFor('starter', 2)).toBe(20000);
    expect(ropeFor('colonial', 2)).toBe(30000);
    expect(ropeFor('lake', 3)).toBe(300000);
  });
});
