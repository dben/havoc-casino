import { describe, expect, it } from 'vitest';
import { createRun } from '../src/run/run.js';
import { FAVORS, FIX_CAP } from '../src/content/favors.js';
import { ENGINES } from '../src/run/economy.js';
import { GAMES } from '../src/run/map.js';

function onFloor(seed) {
  const run = createRun(null);
  run.start(seed, { games: GAMES });
  run.lightCandle();
  run.takeOffer(run.state.offers.find((o) => o !== 'wheel_remembers') ?? run.state.offers[0]);
  run.toFloor();
  return run;
}

/** Stand at a Booth offering `id`. */
function atBooth(run, id) {
  const S = run.state;
  S.screen = 'booth';
  S.node = { id: null, type: 'booth', favors: [id, FAVORS.find((f) => f.id !== id).id], favorTaken: false };
}

/** Sit at the first regular table of a game. */
function sit(run, game) {
  const S = run.state;
  const n = Object.values(S.map.nodes).find((x) => x.type === 'table' && x.game === game);
  S.at = Object.values(S.map.nodes).find((x) => x.next.includes(n.id))?.id ?? null;
  S.bankroll = 50000;
  S.node = null;
  S.screen = 'map';
  run.enter(n.id);
  return S.session;
}

describe('Gaetano\'s Favors', () => {
  it('holds one at a time, one a visit', () => {
    const run = onFloor('FAV-1');
    atBooth(run, 'lucky_table');
    run.takeFavor('lucky_table');
    expect(run.state.favor).toMatchObject({ id: 'lucky_table', stage: 'held' });
    expect(() => run.takeFavor(run.state.node.favors[1])).toThrow();
    atBooth(run, 'friendly_dealer');
    expect(() => run.takeFavor('friendly_dealer')).toThrow(/still owe/);
  });

  it('A Word with the Pit Boss: Heat to 0, then his errand comes first and the bag can\'t go back', () => {
    const run = onFloor('FAV-2');
    const S = run.state;
    S.run.heat = 60;
    atBooth(run, 'pit_boss');
    run.takeFavor('pit_boss');
    expect(S.run.heat).toBe(0);
    const enc = Object.values(S.map.nodes).find((n) => n.type === 'encounter');
    S.at = Object.values(S.map.nodes).find((n) => n.next.includes(enc.id))?.id ?? null;
    S.screen = 'map';
    S.node = null;
    run.enter(enc.id);
    expect(S.node.event).toBe('errand');
    const back = run.encounterApi();
    expect(back.forced).toBe(true);
    expect(() => run.choose(2)).toThrow(/Not possible/);
    run.choose(0);
    expect(S.favor).toBeNull();
  });

  it('Lucky Table: a friendly rule, then 10% of the winnings', () => {
    const run = onFloor('FAV-3');
    atBooth(run, 'lucky_table');
    run.takeFavor('lucky_table');
    const s = sit(run, 'blackjack');
    expect(s.rules).toMatchObject({ surrender: true, doubleAfterSplit: true });
    expect(run.state.favor).toBeNull();
    Object.assign(s, { roundsPlayed: s.minRounds, phase: 'bet', net: 1000, bankroll: s.bankroll + 1000 });
    const r = run.ctl.leave('blackjack');
    expect(r.favorCut).toBe(100);
  });

  it('Lucky Table: gives every game its rule', () => {
    const rule = { roulette: { laPartage: true }, poker: { qualify: 11 }, craps: { field: { 2: 3, 12: 3 } } };
    for (const [game, value] of Object.entries(rule)) {
      const run = onFloor(`FAV-3-${game}`);
      const node = Object.values(run.state.map.nodes).find((n) => n.type === 'table' && n.game !== 'slots');
      node.game = game;
      delete node.bounty;
      atBooth(run, 'lucky_table');
      run.takeFavor('lucky_table');
      expect(sit(run, game).rules).toMatchObject(value);
    }
  });

  it('Friendly Dealer: free Peek at the next blackjack table', () => {
    const run = onFloor('FAV-4');
    atBooth(run, 'friendly_dealer');
    run.takeFavor('friendly_dealer');
    sit(run, 'blackjack');
    expect(run.ctl.heatCost('peek')).toBe(0);
    expect(run.ctl.catchChance('peek')).toBe(0);
  });

  /** Hold The Fix at a roulette table, with one charm to lose. */
  function withFix(seed) {
    const run = onFloor(seed);
    run.state.items.push({ id: 'lucky_penny', state: {} });
    atBooth(run, 'the_fix');
    run.takeFavor('the_fix');
    const s = sit(run, 'roulette');
    return { run, S: run.state, s, spin: (action) => run.ctl.act('roulette', { type: 'spin', ...action }) };
  }
  const atRope = (S) => Object.assign(S, { session: null, screen: 'actEnd', bankroll: 1_000_000 });

  it('The Fix: a spin lands on the number you name, once, and Carmine takes a charm at the rope', () => {
    const { run, S, s, spin } = withFix('FAV-5');
    expect(run.ctl.fixReady()).toEqual({ cap: FIX_CAP * s.minimum });
    const { events } = spin({ fix: '00', bets: [{ id: 'straight:00', amount: s.minimum }] });
    expect(events.find((e) => e.type === 'spin').pocket).toBe('00');
    expect(S.favor.stage).toBe('owed');
    expect(s.fix).toBeUndefined();
    expect(run.ctl.fixReady()).toBeNull();
    expect(() => spin({ fix: 5, bets: [{ id: 'straight:5', amount: s.minimum }] })).toThrow(/no Fix/);
    atRope(S);
    run.rope();
    expect(run.owns('lucky_penny')).toBe(false);
    expect(S.favor).toBeNull();
    expect(S.notice).toMatch(/Lucky Penny/);
  });

  it('The Fix: every bet and item together win no more than the limit', () => {
    const { run, S, s, spin } = withFix('FAV-6');
    S.items.push({ id: 'loaded_dice', state: {} });
    const before = s.bankroll;
    const bets = ['straight:17', 'red', 'black', 'dozen:2'].filter((id) => ENGINES.roulette.BET_BY_ID[id].numbers.includes(17))
      .map((id) => ({ id, amount: id === 'straight:17' ? s.minimum : 5 * s.minimum }));
    const { events, log } = spin({ fix: 17, bets });
    const cap = FIX_CAP * s.minimum;
    expect(events.find((e) => e.type === 'spin').net).toBe(cap);
    expect(s.bankroll).toBe(before + cap);
    expect(s.net).toBe(cap);
    expect(log.some((e) => e.source === 'The Fix' && /held to/.test(e.text))).toBe(true);
    expect(S.node.credits).toBeUndefined();
  });

  it('The Fix: the limit still holds when the ball waits on Keep or Bump', () => {
    const { S, s, spin, run } = withFix('FAV-7');
    spin({ fix: 17, review: true, bets: [{ id: 'straight:17', amount: s.minimum }] });
    expect(s.phase).toBe('review');
    expect(s.pendingSpin.pocket).toBe(17);
    expect(S.favor.stage).toBe('owed');
    const { events } = run.ctl.act('roulette', { type: 'keep' });
    expect(events.find((e) => e.type === 'spin').net).toBe(FIX_CAP * s.minimum);
    expect(s.fix).toBeUndefined();
  });

  it('The Fix: refused without a bet on the number, and at a boss\'s table, with nothing spent', () => {
    const { run, S, s, spin } = withFix('FAV-8');
    const before = s.bankroll;
    expect(() => spin({ fix: 17, bets: [{ id: 'red', amount: s.minimum }] })).toThrow(/Put a bet on 17/);
    expect(() => spin({ fix: 99, bets: [{ id: 'red', amount: s.minimum }] })).toThrow(/Pick a number/);
    expect(() => spin({ fix: 17, bets: [] })).toThrow();
    expect(s.bankroll).toBe(before);
    expect(s.fix).toBeUndefined();
    expect(S.favor.stage).toBe('held');
    S.node.type = 'boss';
    expect(run.ctl.fixReady()).toBeNull();
  });

  it('The Fix: spins stay honest while you hold it, and it expires unused at the rope for free', () => {
    const { run, S, s, spin } = withFix('FAV-9');
    spin({ bets: [{ id: 'red', amount: s.minimum }] });
    expect(S.favor).toMatchObject({ id: 'the_fix', stage: 'held' });
    atRope(S);
    run.rope();
    expect(S.favor).toBeNull();
    expect(S.notice).toMatch(/expired/);
    expect(run.owns('lucky_penny')).toBe(true);
  });
});
