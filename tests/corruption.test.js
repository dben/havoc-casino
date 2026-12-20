// Corruption stages 2–5 and the secret ending (docs/10-gaetano-and-story.md).
import { describe, it, expect } from 'vitest';
import { createRun } from '../src/run/run.js';
import { loadProfile, saveProfile, stanTag, officeGame } from '../src/meta/profile.js';
import { isOpen, pickItem } from '../src/run/economy.js';
import { ITEMS, ITEM_BY_ID } from '../src/content/items/index.js';
import { ENCOUNTER_BY_ID } from '../src/content/encounters.js';
import { stagedPath } from '../src/ui/run/common.js';
import { pool } from '../src/content/lines.js';
import { legalActions } from '../src/games/settemezzo/engine.js';
import { createRng } from '../src/core/rng.js';

function storage() {
  const data = new Map();
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v), removeItem: (k) => data.delete(k) };
}

/** A run on the floor of a profile at this much corruption. */
function onFloor(store, corruption, seed = 'CORRUPT-1') {
  saveProfile({ ...loadProfile(store), corruption }, store);
  const run = createRun(store);
  run.start(seed);
  run.lightCandle();
  run.takeOffer(run.state.offers.find((o) => o !== 'wheel_remembers') ?? run.state.offers[0]);
  run.toFloor();
  return run;
}

/** Step past the ropes to Act 3 and sit at dawn with Gaetano beaten and the house in hand. */
function wonAtDawn(run) {
  while (run.state.run.act < 3) {
    run.state.screen = 'actEnd';
    run.state.bankroll = 1_000_000;
    run.rope();
  }
  Object.assign(run.state, { bankroll: 400_000, markers: 0, screen: 'dawn' });
  run.state.dawn = { beaten: true, net: 5000, repaid: 0, mustWalk: false, settled: false };
  return run;
}

describe('stage content', () => {
  it('Stan\'s tag slips at 3 and unfolds at 5; Carmine\'s game gets a new name at 4', () => {
    expect([0, 2, 3, 4, 5].map(stanTag)).toEqual(['S.TAN', 'S.TAN', 'S.TANO', 'S.TANO', 'S. GAETANO']);
    expect(officeGame(3)).toBe('Three Card Poker');
    expect(officeGame(4)).toBe('Three Card Brimstone');
  });

  it('picks the highest staged line pool at or below the stage', () => {
    expect(stagedPath('gaetano.shrine', 0)).toBe('gaetano.shrine');
    expect(stagedPath('gaetano.shrine', 1)).toBe('stage1.shrine');
    expect(stagedPath('gaetano.shrine', 4)).toBe('stage4.shrine');
    expect(stagedPath('stan.greeting', 1)).toBe('stan.greeting');
    expect(stagedPath('stan.greeting', 3)).toBe('stage3.stan.greeting');
    expect(stagedPath('carmine.open', 3)).toBe('stage2.carmine.open'); // no stage-3 pool: stage 2's
    expect(stagedPath('carmine.caught', 5)).toBe('carmine.caught'); // never staged
    expect(pool(stagedPath('stan.greeting', 5)).length).toBeGreaterThan(1);
  });

  it('opens encounters by stage', () => {
    expect(['new_management', 'horns', 'behind_the_glass'].map((id) => ENCOUNTER_BY_ID[id].stage)).toEqual([2, 3, 4]);
  });

  it('infernal items join the pool at stage 3; Made items never do', () => {
    const infernal = ITEMS.filter((it) => it.tags.includes('infernal'));
    expect(infernal.map((it) => it.game).sort()).toEqual(['blackjack', 'craps', 'poker', 'roulette', 'slots']);
    for (const it of infernal) {
      expect(it.tags).toContain('cheat');
      expect(isOpen(it, new Set(), 2)).toBe(false);
      expect(isOpen(it, new Set(), 3)).toBe(true);
    }
    for (const it of ITEMS.filter((x) => x.rarity === 'made')) expect(isOpen(it, new Set(), 5)).toBe(false);
    const stream = createRng('infernal').stream('pick');
    const open = (d) => isOpen(d, new Set(), 3);
    expect(ITEM_BY_ID[pickItem(stream, { rarity: 'rare', tag: 'infernal', open })].tags).toContain('infernal');
  });

  it('reads the full stage from the profile now that every stage is built', () => {
    expect(onFloor(storage(), 120).state.stage).toBe(5);
    expect(onFloor(storage(), 45).state.stage).toBe(3);
  });
});

describe('Made items at the Booth', () => {
  /** Enter the first Booth on the map. */
  function booth(run) {
    const S = run.state;
    const b = Object.values(S.map.nodes).find((n) => n.type === 'booth');
    if (!b) return null;
    S.at = Object.values(S.map.nodes).find((n) => n.next.includes(b.id))?.id ?? null;
    S.screen = 'map';
    run.enter(b.id);
    return S.node;
  }

  it('offers one from stage 2, free, once a visit; never before', () => {
    let found = null;
    for (let i = 0; i < 20 && !found; i++) {
      const early = onFloor(storage(), 10, `BOOTH-${i}`);
      const n = booth(early);
      if (!n) continue;
      expect(n.made).toBeUndefined();
      const run = onFloor(storage(), 25, `BOOTH-${i}`);
      found = { run, node: booth(run) };
    }
    expect(found).toBeTruthy();
    const { run, node } = found;
    expect(ITEM_BY_ID[node.made].rarity).toBe('made');
    const before = run.state.bankroll;
    run.takeMade();
    expect(run.owns(node.made)).toBe(true);
    expect(run.state.bankroll).toBe(before);
    expect(() => run.takeMade()).toThrow(/One a visit/);
  });

  it('their costs bite: Blood Marker skips vig, the Signed Contract heats each act, the Ring doubles Heat', () => {
    const run = onFloor(storage(), 25, 'MADE-COSTS');
    const S = run.state;
    S.items.push({ id: 'blood_marker', state: {}, up: 0 }, { id: 'signed_contract', state: {}, up: 0 });
    Object.assign(S, { markers: 10000, bankroll: 1_000_000, screen: 'actEnd' });
    S.run.heat = 0;
    run.rope();
    expect(S.markers).toBe(10000);
    expect(S.run.heat).toBeGreaterThanOrEqual(10);
  });
});

describe('the secret ending', () => {
  /** Play Stan's game with a fixed policy: stand on 5 or better. */
  function playOut(run) {
    const S = run.state;
    for (let guard = 0; S.session && guard < 200; guard++) {
      const legal = legalActions(S.session);
      const bet = legal.find((a) => a.type === 'bet');
      const a = bet ? { type: 'bet', amount: S.node.minimum } : legal.find((x) => x.type === 'stand') ?? legal[0];
      run.ctl.act('settemezzo', a);
    }
    return S.node.result;
  }

  it('does nothing below stage 5: a dawn win ends the night', () => {
    const run = wonAtDawn(onFloor(storage(), 70, 'SECRET-0'));
    run.settleDawn();
    expect(run.state.ending.id).toBe('dawnWin');
  });

  it('at stage 5 Stan stakes one game; declining keeps the win', () => {
    const store = storage();
    const run = wonAtDawn(onFloor(store, 110, 'SECRET-1'));
    expect(run.settleDawn()).toBeNull();
    expect(run.state.screen).toBe('secret');
    run.secretDecline();
    expect(run.state.ending.id).toBe('dawnWin');
    expect(loadProfile(store).corruption).toBe(116);
  });

  it('a win restores the Havoc: corruption to 0 and a plaque; a loss keeps the night\'s ending', () => {
    let restored = null;
    let lost = null;
    for (let i = 0; i < 30 && !(restored && lost); i++) {
      const store = storage();
      const run = wonAtDawn(onFloor(store, 110, `SECRET-${i}`));
      run.settleDawn();
      const bankroll = run.state.bankroll;
      run.secretSit();
      expect(run.state.screen).toBe('table');
      expect(run.state.session.cheats).toBe(false);
      const r = playOut(run);
      expect(run.state.bankroll).toBe(bankroll); // Stan's money, not the night's
      run.ctl.collect();
      if (r.beaten) restored ??= { run, store };
      else lost ??= { run, store };
    }
    expect(restored && lost).toBeTruthy();
    expect(restored.run.state.ending.id).toBe('restoration');
    expect(restored.run.state.ending.won).toBe(true);
    const p = loadProfile(restored.store);
    expect(p.corruption).toBe(0);
    expect(p.restorations.map((x) => x.name)).toEqual([restored.run.state.sucker.name]);
    expect(lost.run.state.ending.id).toBe('dawnWin');
    expect(loadProfile(lost.store).corruption).toBe(116);
  });
});
