// Act 4 and the Estate (docs/02-run-structure.md): a fourth act, the Penthouse, at tier 4.
// Carmine takes the Back Room's boss table and Gaetano's dawn table moves upstairs.
import { describe, expect, it } from 'vitest';
import { recordNight } from '../src/meta/profile.js';
import { createRun } from '../src/run/run.js';
import { generateMap, GAMES } from '../src/run/map.js';
import { createRng } from '../src/core/rng.js';
import { actsOf, bossFor, ropeFor, startBankroll, rowClock, clockLabel, dawnClock, nodeMinimum, stakesOf } from '../src/run/economy.js';

function storage() {
  const data = new Map();
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v), removeItem: (k) => data.delete(k) };
}

/** An Estate night on the floor, Offer taken. */
function estate(seed) {
  const store = storage();
  recordNight('lake-win', { won: true, tier: 3, archetype: 'regular' }, store);
  const run = createRun(store);
  run.start(seed, { games: GAMES, twists: {} });
  run.setHouse('estate');
  run.lightCandle();
  run.takeOffer(run.state.offers.find((o) => o !== 'wheel_remembers') ?? run.state.offers[0]);
  Object.assign(run.state, { markers: 0 });
  run.state.run.heat = 0;
  run.toFloor();
  return run;
}

function toAct(run, n, bankroll = 5_000_000) {
  while (run.state.run.act < n) {
    run.state.screen = 'actEnd';
    run.state.bankroll = bankroll;
    run.rope();
  }
  return run;
}

function enterBoss(run) {
  const S = run.state;
  const nodes = Object.values(S.map.nodes);
  const target = nodes.find((x) => x.type === 'boss');
  S.at = nodes.find((x) => x.next.includes(target.id)).id;
  S.screen = 'map';
  S.node = null;
  run.enter(target.id);
  return target;
}

describe('the Estate', () => {
  it('has four acts, a rope into the Penthouse and a $15,000 start', () => {
    expect(actsOf('estate')).toBe(4);
    expect(actsOf('lake')).toBe(3);
    expect(startBankroll('estate')).toBe(15000);
    expect([2, 3, 4].map((a) => ropeFor('estate', a))).toEqual([30000, 400000, 500000]);
    expect(ropeFor('lake', 3)).toBe(300000);
  });

  it('opens once the character has won the Lake House', () => {
    const store = storage();
    const run = createRun(store);
    run.start('EST-LOCK');
    expect(() => run.setHouse('estate')).toThrow();
    recordNight('n', { won: true, tier: 3, archetype: 'regular' }, store);
    run.setHouse('estate');
    expect(run.state.bankroll).toBe(15000);
    expect(run.state.credit).toBe(25000);
  });

  it('puts Carmine in the Back Room and Gaetano at the top', () => {
    expect(bossFor(3, 3).id).toBe('gaetano');
    expect(bossFor(3, 4).id).toBe('carmine');
    expect(bossFor(4, 4).id).toBe('gaetano');
    expect(bossFor(2, 4).id).toBe('valentina');
  });
});

describe('the Penthouse map', () => {
  it('is 5 rows: tables first, the Bar last, Gaetano above', () => {
    for (let i = 0; i < 30; i++) {
      const m = generateMap(createRng(`PH-${i}`).stream('map'), { act: 4, acts: 4 });
      expect(m.rows).toBe(5);
      const nodes = Object.values(m.nodes);
      expect(Math.max(...nodes.filter((n) => n.type !== 'boss').map((n) => n.row))).toBe(5);
      for (const n of nodes) {
        if (n.row === 1) expect(n.type).toBe('table');
        if (n.row === 5) expect(n.type).toBe('bar');
      }
      const boss = m.nodes[m.boss];
      expect(boss.row).toBe(6);
      expect(boss.boss).toBe('gaetano');
      for (const g of ['blackjack', 'roulette', 'slots']) expect(nodes.some((n) => n.game === g && n.type !== 'boss')).toBe(true);
    }
  });

  it('runs 5 AM to 6 AM, 12 minutes a row', () => {
    expect(clockLabel(rowClock(1, 4))).toBe('5:00 AM');
    expect(clockLabel(rowClock(5, 4))).toBe('5:48 AM');
    expect(clockLabel(rowClock(6, 4))).toBe('6:00 AM');
    expect(clockLabel(dawnClock(4))).toBe('6:00 AM');
    expect(clockLabel(dawnClock(3))).toBe('5:00 AM');
  });

  it('has the steepest minimums', () => {
    const s = stakesOf('estate');
    expect(nodeMinimum({ type: 'table', row: 1, game: 'blackjack' }, 0, 4, s)).toBe(62500);
    expect(nodeMinimum({ type: 'table', row: 4, game: 'blackjack' }, 0, 4, s)).toBe(125000);
    expect(nodeMinimum({ type: 'boss' }, 0, 4, s)).toBe(250000);
  });

  it('leaves three-act maps as they were', () => {
    const a = generateMap(createRng('SAME').stream('map'), { act: 2 });
    const b = generateMap(createRng('SAME').stream('map'), { act: 2, acts: 4 });
    expect(b).toEqual(a);
    expect(a.rows).toBeUndefined();
  });
});

describe('an Estate night', () => {
  it("Carmine's dealer always qualifies, and beating him offers his charms", () => {
    const run = toAct(estate('EST-CARM'), 3);
    expect(run.boss().id).toBe('carmine');
    run.state.bankroll = 1_000_000;
    const node = enterBoss(run);
    expect(node.game).toBe('poker');
    expect(run.state.session.rules.qualify).toBe(0);
    expect(run.ctl.dealer().name).toBe('Carmine');
    Object.assign(run.state.node, { result: { beaten: true, net: 50000, tier: 2 } });
    run.state.screen = 'table';
    run.collect();
    expect(run.state.node.bossCharms.sort()).toEqual(['brass_knuckles', 'carmines_cigar', 'carmines_ledger']);
    expect(run.state.screen).toBe('reward');
  });

  it("the rope after Carmine leads to the Penthouse, and Gaetano's table there to dawn at 6 AM", () => {
    const run = toAct(estate('EST-PH'), 4);
    const S = run.state;
    expect(S.run.act).toBe(4);
    expect(S.map.rows).toBe(5);
    expect(S.clock).toBe(540);
    S.bankroll = 3_000_000;
    enterBoss(run);
    expect(S.session.game).toBe('settemezzo');
    expect(S.session.minimum).toBe(300000);
    Object.assign(S.node, { result: { beaten: true, net: 10000, tier: 1 } });
    S.screen = 'table';
    run.collect();
    expect(S.screen).toBe('dawn');
    expect(clockLabel(S.clock)).toBe('6:00 AM');
  });

  it("Carmine's Ledger stops the vig", () => {
    const run = toAct(estate('EST-VIG'), 2);
    run.state.items.push({ id: 'carmines_ledger', state: {} });
    run.state.markers = 10000;
    toAct(run, 3);
    expect(run.state.markers).toBe(10000);
  });
});
