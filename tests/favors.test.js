import { describe, expect, it } from 'vitest';
import { createRun } from '../src/run/run.js';
import { FAVORS } from '../src/content/favors.js';

function onFloor(seed) {
  const run = createRun(null);
  run.start(seed);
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
    expect(() => run.takeFavor(run.state.node.favors[1], 7)).toThrow();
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

  it('Friendly Dealer: free Peek at the next blackjack table', () => {
    const run = onFloor('FAV-4');
    atBooth(run, 'friendly_dealer');
    run.takeFavor('friendly_dealer');
    sit(run, 'blackjack');
    expect(run.ctl.heatCost('peek')).toBe(0);
    expect(run.ctl.catchChance('peek')).toBe(0);
  });

  it('The Fix: the next spin lands on your number, and Carmine takes a charm at the rope', () => {
    const run = onFloor('FAV-5');
    const S = run.state;
    S.items.push({ id: 'lucky_penny', state: {} });
    atBooth(run, 'the_fix');
    run.takeFavor('the_fix', '00');
    const s = sit(run, 'roulette');
    const { events } = run.ctl.act('roulette', { type: 'spin', bets: [{ id: 'red', amount: s.minimum }] });
    expect(events.find((e) => e.type === 'spin').pocket).toBe('00');
    expect(S.favor.stage).toBe('owed');
    // At the rope it comes due.
    S.session = null;
    S.screen = 'actEnd';
    S.bankroll = 1_000_000;
    run.rope();
    expect(run.owns('lucky_penny')).toBe(false);
    expect(S.favor).toBeNull();
    expect(S.notice).toMatch(/Lucky Penny/);
  });
});
