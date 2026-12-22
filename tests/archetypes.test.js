import { describe, it, expect } from 'vitest';
import { createRng } from '../src/core/rng.js';
import { generateMap, GAMES } from '../src/run/map.js';
import { createRun } from '../src/run/run.js';
import { ENGINES } from '../src/run/economy.js';
import { loadProfile, saveProfile, recordPaidPulls } from '../src/meta/profile.js';
import { SLOT_PULLS_FOR_NONNA } from '../src/content/archetypes.js';

function memoryStorage() {
  const data = new Map();
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, String(v)), removeItem: (k) => data.delete(k) };
}

const unlockAll = (storage) => saveProfile({ ...loadProfile(storage), salBeaten: true, slotPulls: SLOT_PULLS_FOR_NONNA }, storage);

/** Light the candle, take a plain offer and walk onto the floor. */
function toFloor(run) {
  run.lightCandle();
  run.takeOffer(run.state.offers.find((o) => o !== 'wheel_remembers') ?? run.state.offers[0]);
  run.toFloor();
}

/** Sit at a slots table on the current map. */
function sitAtSlots(run) {
  const S = run.state;
  const nodes = Object.values(S.map.nodes);
  const target = nodes.find((n) => n.type === 'table' && n.game === 'slots');
  S.at = nodes.find((n) => n.next.includes(target.id))?.id ?? null;
  S.bankroll = 10000;
  S.run.heat = 0;
  run.enter(target.id);
  return S.session;
}

/** One pull (collecting first if needed). Returns 1 if it was paid, 0 if it was a free spin. */
const pull = (run) => {
  if (run.state.session.phase === 'adjust') run.ctl.act('slots', { type: 'collect' });
  const s = run.state.session;
  const paid = s.freeSpins > 0 ? 0 : 1;
  run.ctl.act('slots', ENGINES.slots.legalActions(s).find((x) => x.type === 'pull' && !x.hold));
  return paid;
};

describe('archetype selection', () => {
  it('defaults to The Regular and refuses locked archetypes', () => {
    const run = createRun(memoryStorage());
    run.start('ARCH-1');
    expect(run.state.archetype).toBe('regular');
    const shown = run.archetypeChoices();
    expect(shown.map((a) => [a.id, a.unlocked])).toEqual([['regular', true], ['exdealer', false], ['nonna', false]]);
    expect(shown.find((a) => a.id === 'nonna')).toMatchObject({ have: 0, need: SLOT_PULLS_FOR_NONNA });
    expect(() => run.setArchetype('exdealer')).toThrow(/locked/);
    expect(() => run.setArchetype('nonna')).toThrow(/locked/);
  });

  it('keeps a Regular night identical whatever the profile holds', () => {
    const storage = memoryStorage();
    unlockAll(storage);
    const a = createRun(storage);
    a.start('ARCH-SEED');
    const b = createRun(null);
    b.start('ARCH-SEED');
    toFloor(a);
    toFloor(b);
    expect(a.state.offers).toEqual(b.state.offers);
    expect(a.state.map).toEqual(b.state.map);
    expect(a.state.items).toEqual(b.state.items);
    // And an empty ban list is the old map, draw for draw.
    for (let i = 0; i < 20; i++) {
      expect(generateMap(createRng(`ARCH-MAP-${i}`).stream('map'), { noHighRoller: [] }))
        .toEqual(generateMap(createRng(`ARCH-MAP-${i}`).stream('map')));
    }
  });

  it('loads an old save and an old profile as The Regular', () => {
    const storage = memoryStorage();
    storage.setItem('havoc:profile:v1', JSON.stringify({ tutorialDone: true }));
    expect(loadProfile(storage)).toMatchObject({ tutorialDone: true, archetype: 'regular', salBeaten: false, slotPulls: 0 });
    const run = createRun(storage);
    run.start('ARCH-OLD');
    delete run.state.nightId;
    delete run.state.archetypeGranted;
    run.save();
    const again = createRun(storage);
    again.lightCandle();
    expect(again.state.items).toEqual([]);
    expect(again.state.run.heat).toBe(0);
    expect(again.state.archetype).toBe('regular');
  });
});

describe('The Ex-Dealer', () => {
  it('unlocks by beating Sal on a real night, not by losing to him or in the tutorial', () => {
    const storage = memoryStorage();
    const tut = createRun(storage);
    tut.startTutorial();
    tut.end('scrammed');
    expect(loadProfile(storage).salBeaten).toBe(false);
    for (const [net, caught, unlock] of [[-100, false, false], [0, false, false], [100, true, false], [100, false, true]]) {
      const run = createRun(storage);
      const s = run.start('ARCH-SAL-1');
      toFloor(run);
      s.at = Object.values(s.map.nodes).find(n => n.next.includes(s.map.boss)).id;
      s.bankroll = 20000;
      run.enter(s.map.boss);
      s.run.caught = caught;
      Object.assign(s.session, { net, bankroll: s.bankroll + net, roundsPlayed: s.session.minRounds, phase: 'bet' });
      const result = run.ctl.leave('blackjack');
      expect(result.beaten).toBe(unlock);
      expect(loadProfile(storage).salBeaten).toBe(unlock);
    }
    const next = createRun(storage);
    next.start('ARCH-SAL-2');
    expect(next.archetypeChoices().find((a) => a.id === 'exdealer').unlocked).toBe(true);
  });

  it('starts with Peek and the Count Book at 15 Heat, granted once, and is remembered', () => {
    const storage = memoryStorage();
    unlockAll(storage);
    const run = createRun(storage);
    run.start('ARCH-EX');
    run.setArchetype('exdealer');
    expect(createRun(storage).state.archetype).toBe('exdealer'); // reload at the shrine
    run.lightCandle();
    expect(run.state.items.map((e) => e.id)).toEqual(['peek', 'count_book']);
    expect(run.state.run.heat).toBe(15);
    expect(() => run.lightCandle()).toThrow();
    expect(() => run.setArchetype('regular')).toThrow(/shrine/);
    // Opening offers and their picks never hand back a starting item.
    const api = run.encounterApi();
    for (let i = 0; i < 200; i++) {
      for (const rarity of ['common', 'uncommon']) expect(['peek', 'count_book']).not.toContain(api.pick({ game: 'blackjack', rarity }));
    }
    expect(run.state.items.filter((e) => e.id === 'peek')).toHaveLength(1);
    const next = createRun(storage);
    next.start('ARCH-EX-2');
    expect(next.state.archetype).toBe('exdealer');
  });

  it('falls back to The Regular if the remembered pick is locked', () => {
    const storage = memoryStorage();
    saveProfile({ archetype: 'exdealer' }, storage);
    const run = createRun(storage);
    run.start('ARCH-EX-3');
    expect(run.state.archetype).toBe('regular');
  });
});

describe('Nonna Rosa', () => {
  it('starts with Nudge and the V Line and never meets High Roller blackjack', () => {
    const storage = memoryStorage();
    unlockAll(storage);
    const run = createRun(storage);
    run.start('ARCH-NONNA');
    run.setArchetype('nonna');
    run.lightCandle();
    expect(run.state.items.map((e) => e.id)).toEqual(['nudge', 'v_line']);
    expect(run.state.run.heat).toBe(0);
    run.takeOffer(run.state.offers.find((o) => o !== 'wheel_remembers') ?? run.state.offers[0]);
    run.toFloor();
    const hr = (m) => Object.values(m.nodes).filter((n) => n.type === 'highroller');
    expect(hr(run.state.map).some((n) => n.game === 'blackjack')).toBe(false);
    let banned = 0;
    for (let i = 0; i < 40; i++) {
      for (const act of [1, 2, 3]) {
        const m = generateMap(createRng(`NONNA-${i}`).stream('map'), { act, noHighRoller: ['blackjack'] });
        expect(hr(m).some((n) => n.game === 'blackjack')).toBe(false);
        banned += hr(generateMap(createRng(`NONNA-${i}`).stream('map'), { act })).filter((n) => n.game === 'blackjack').length;
      }
    }
    expect(banned).toBeGreaterThan(0); // the same seeds do roll High Roller blackjack without the ban
  });

  it('unlocks on cumulative paid pulls: free spins excluded, kept across nights and reloads', () => {
    const storage = memoryStorage();
    const run = createRun(storage);
    run.start('ARCH-PULLS', { games: GAMES });
    toFloor(run);
    sitAtSlots(run);
    let paid = pull(run) + pull(run);
    expect(paid).toBeGreaterThan(0);
    expect(loadProfile(storage).slotPulls).toBe(paid);
    if (run.state.session.phase === 'adjust') run.ctl.act('slots', { type: 'collect' });
    run.state.session.freeSpins = 1;
    expect(pull(run)).toBe(0);
    expect(loadProfile(storage).slotPulls).toBe(paid);
    run.state.session.freeSpins = 0;
    run.save();
    // Reload mid-table and keep pulling: the count carries on, nothing counted twice.
    const again = createRun(storage);
    paid += pull(again);
    expect(loadProfile(storage).slotPulls).toBe(paid);
    expect(again.state.stats.paidPulls).toBe(paid);
    // Re-reporting the same night (or an older count) is a no-op; a new night adds on top.
    recordPaidPulls(again.state.nightId, paid, storage);
    recordPaidPulls(again.state.nightId, paid - 1, storage);
    expect(loadProfile(storage).slotPulls).toBe(paid);
    recordPaidPulls('another-night', SLOT_PULLS_FOR_NONNA - paid, storage);
    expect(loadProfile(storage).slotPulls).toBe(SLOT_PULLS_FOR_NONNA);
    const next = createRun(storage);
    next.start('ARCH-PULLS-2');
    expect(next.archetypeChoices().find((a) => a.id === 'nonna').unlocked).toBe(true);
  });

  it('does not count the tutorial', () => {
    const storage = memoryStorage();
    const run = createRun(storage);
    run.startTutorial();
    const S = run.state;
    const node = Object.values(S.map.nodes).find((n) => n.game === 'slots');
    S.at = Object.values(S.map.nodes).find((n) => n.next.includes(node.id)).id;
    run.enter(node.id);
    pull(run);
    expect(loadProfile(storage).slotPulls).toBe(0);
    expect(() => run.setArchetype('regular')).toThrow();
  });
});
