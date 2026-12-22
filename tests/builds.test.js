import { describe, expect, it } from 'vitest';
import { builds } from '../src/content/builds.js';
import { ITEM_BY_ID } from '../src/content/items/index.js';
import { loadProfile, saveProfile } from '../src/meta/profile.js';
import { createRun } from '../src/run/run.js';
import { GAMES } from '../src/run/map.js';

function storage() {
  const data = new Map();
  return { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) };
}

function start(store, buildTest = false) {
  const run = createRun(store, { buildTest });
  run.start('BUILD-6', { games: GAMES });
  run.lightCandle();
  return run;
}

function settle(run, multiple, high = false) {
  const s = run.state;
  const nodes = Object.values(s.map.nodes);
  const node = nodes.find(n => n.type === 'table' && n.game !== 'slots' && n.prize !== 'cash' && !s.done.includes(n.id));
  if (high) node.type = 'highroller';
  s.at = nodes.find(n => n.next.includes(node.id))?.id ?? null;
  s.bankroll = 50000;
  run.enter(node.id);
  const t = s.session;
  Object.assign(t, { roundsPlayed: t.minRounds, phase: 'bet', action: t.minimum * multiple });
  run.ctl.leave(t.game);
  run.collect();
}

describe('Gaetano’s build offers', () => {
  it.each(builds)('grants $name once, with its partner as a single Silver choice', b => {
    const store = storage();
    const run = start(store, true);
    for (const id of [b.starter, b.partner]) expect(ITEM_BY_ID[id].unlock).toBe('build:' + b.id);
    run.takeBuild(b.id);
    expect(() => run.takeOffer(run.state.offers[0], 17)).toThrow();
    expect(() => run.takeBuild(b.id)).toThrow();
    const resumed = createRun(store, { buildTest: true });
    expect(resumed.owns(b.starter)).toBe(true);
    resumed.toFloor();
    settle(resumed, 5);
    expect(resumed.state.node.rewards.some(r => r.partner)).toBe(false);
    resumed.takeReward(null);
    settle(resumed, 20);
    const rewards = resumed.state.node.rewards;
    expect(rewards).toHaveLength(3);
    expect(rewards.at(-1)).toMatchObject({ partner: true, id: b.partner });
    resumed.takeReward(rewards.length - 1);
    expect(resumed.owns(b.partner)).toBe(true);
    settle(resumed, 35);
    expect(resumed.state.node.rewards.some(r => r.partner)).toBe(false);
  });

  it('locks advanced builds until the next night after the feat', () => {
    const store = storage();
    saveProfile({ slotPulls: 4 }, store);
    const run = start(store);
    expect(run.state.buildPool).toEqual(['martyr', 'sharp']);
    expect(() => run.takeBuild('mechanic')).toThrow();
    run.takeOffer(run.state.offers[0], 17);
    expect(() => run.takeBuild('sharp')).toThrow();
    run.toFloor();
    run.state.run.heat = 60;
    run.state.markers = 5000;
    settle(run, 20, true);
    expect(run.state.node.rewards.some(r => r.partner)).toBe(false);
    saveProfile({ ...loadProfile(store), slotPulls: 5 }, store);
    expect(start(store).state.buildPool).toHaveLength(6);
  });

  it('keeps test night progress separate and applies the loan exactly once', () => {
    const store = storage();
    start(store).takeBuild('sharp');
    const profile = loadProfile(store);
    const r = start(store, true);
    r.takeBuild('debtor');
    expect(r.state).toMatchObject({ bankroll: 15000, markers: 5000 });
    r.toFloor();
    r.state.run.heat = 60;
    settle(r, 20, true);
    expect(loadProfile(store)).toEqual(profile);
    expect(createRun(store).state.build).toBe('sharp');
    expect(createRun(store, { buildTest: true }).state.build).toBe('debtor');
    expect(start(store).state.buildPool).toHaveLength(2);
  });

  it('unlocks nothing from a table where you were caught', () => {
    const store = storage();
    const run = start(store);
    run.takeOffer(run.state.offers[0], 17);
    run.toFloor();
    run.state.run.heat = 60;
    run.state.run.caught = true;
    settle(run, 20, true);
    expect(loadProfile(store).builds).toBeUndefined();
  });

  it('opens every archetype on test nights without saving the pick', () => {
    const store = storage();
    const run = createRun(store, { buildTest: true });
    run.start('BUILD-6', { games: GAMES });
    expect(run.archetypeChoices().every(a => a.unlocked)).toBe(true);
    run.setArchetype('nonna');
    expect(run.archetype().id).toBe('nonna');
    expect(loadProfile(store).archetype).toBe('regular');
    const normal = createRun(store);
    normal.start('BUILD-6');
    expect(() => normal.setArchetype('nonna')).toThrow();
  });

  it('mixes unlocked builds in shops and excludes owned items on reroll', () => {
    const r = start(null);
    r.takeBuild('martyr');
    r.toFloor();
    const s = r.state;
    s.screen = 'shop';
    s.bankroll = 100000;
    s.node = { type: 'shop' };
    r.reroll();
    const stock = s.node.stock.items;
    expect(stock).toHaveLength(8);
    expect(['marked_deck', 'cold_read']).toContain(stock[2].id);
    r.buyItem(2);
    r.reroll();
    expect(s.node.stock.items[2].id).not.toBe(stock[2].id);
    expect(['marked_deck', 'cold_read']).toContain(s.node.stock.items[2].id);
  });

  it('discounts paid cheats from 50 Heat and rounds up', () => {
    const r = start(null, true);
    r.takeBuild('inside');
    expect(r.state.run.heat).toBe(35);
    expect(r.ctl.heatCost('peek')).toBe(5);
    r.state.run.heat = 50;
    expect(r.ctl.heatCost('peek')).toBe(3);
    expect(r.ctl.heatCost('bump')).toBe(9);
  });

  it('leaves tutorial and pre-build offers alone', () => {
    const r = start(null);
    delete r.state.buildPool;
    expect(r.buildChoices()).toEqual([]);
    r.startTutorial();
    expect(r.buildChoices()).toEqual([]);
  });
});
