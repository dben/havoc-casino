// Sal's Last Stand at the Velvet Rope (docs/02-run-structure.md, "Last Stand").
import { describe, it, expect } from 'vitest';
import { createRun } from '../src/run/run.js';
import { GAMES } from '../src/run/map.js';
import { STAND, standWins, walkChance } from '../src/run/walkout.js';

function memoryStorage() {
  const data = new Map();
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, String(v)), removeItem: (k) => data.delete(k) };
}

const item = (id) => ({ id, state: {}, up: 0 });

/** At the Act 1 rope ($20k), Sal beaten, `bankroll` in hand and $10k of credit. */
function atRope({ bankroll = 6000, items = ['lucky_penny', 'souvenir_map'], beaten = true, storage = null, seed = 'STAND-1' } = {}) {
  const run = createRun(storage);
  run.start(seed, { games: GAMES });
  run.lightCandle();
  run.takeOffer(run.state.offers.find((o) => o !== 'wheel_remembers'));
  run.toFloor();
  Object.assign(run.state, {
    archetype: 'regular', items: items.map(item), effects: {}, bankroll, markers: 0, screen: 'actEnd',
    bosses: { sal: { beaten, net: 1000 } },
  });
  run.state.safe.amount = 0;
  run.state.run.heat = 0;
  return run;
}

/** Make the next call win or lose. */
function call(run, win) {
  const s = run.state.stand.session;
  s.pair = [{ rank: '2', suit: 'S' }, { rank: 'A', suit: 'S' }];
  s.deck[s.pos] = { rank: win ? '7' : 'A', suit: 'H' };
  run.standAct({ type: 'call' });
}

describe('the Last Stand', () => {
  it('needs the boss beaten, a gap past your credit, and a rope', () => {
    expect(atRope().standOffer()).toMatchObject({ gap: 14000, wins: 4, losses: 1 });
    expect(atRope({ beaten: false }).standOffer()).toBeNull();
    expect(atRope({ bankroll: 10000 }).standOffer()).toBeNull(); // a marker covers it
    expect(atRope({ bankroll: 20000 }).standOffer()).toBeNull();
    const last = atRope();
    last.state.run.act = 3;
    expect(last.standOffer()).toBeNull();
    const none = atRope({ items: ['peek'] });
    expect(none.standOffer().charms).toEqual([]);
    expect(() => none.standOpen()).toThrow();
  });

  it('asks for more calls the shorter you are and the bigger the house', () => {
    expect([0.4, 0.5, 0.7, 0.9].map((x) => standWins(x, 1))).toEqual([3, 3, 4, 5]);
    expect(standWins(0.4, 1, 4)).toBe(6);
  });

  it('sells Passes by rarity, and shows the odds you get', () => {
    const run = atRope({ items: ['lucky_penny', 'souvenir_map', 'sals_pen', 'stans_medal'] });
    const by = Object.fromEntries(run.standOffer().charms.map((c) => [c.id, c]));
    expect(Object.keys(by)).toEqual(['lucky_penny', 'souvenir_map', 'sals_pen']); // the Medal isn't a charm; it adds a Pass
    expect(by.souvenir_map.passes).toBe(STAND.passes.rare + 1);
    expect(by.sals_pen.passes).toBe(STAND.passes.legendary + 1);
    expect(by.sals_pen.odds).toBeGreaterThan(by.lucky_penny.odds);
    expect(by.souvenir_map.odds).toBe(walkChance({ wins: 4, losses: 1, passes: 3 }));
    run.standOpen();
    run.standPlay('souvenir_map');
    expect(run.state.stand.session.passesLeft).toBe(3);
  });

  it('gives no Peek for the Card Mechanic you just gave away', () => {
    const run = atRope({ items: ['peek', 'card_mechanic', 'lucky_penny'] });
    const by = Object.fromEntries(run.standOffer().charms.map((c) => [c.id, c.peeks]));
    expect(by).toEqual({ card_mechanic: 0, lucky_penny: 1 });
    run.standOpen();
    run.standPlay('card_mechanic');
    expect(run.state.stand.session.peeksLeft).toBe(0);
  });

  it('is free to back out of before you give up a charm', () => {
    const run = atRope();
    run.standOpen();
    run.standCancel();
    expect(run.state.screen).toBe('actEnd');
    expect(run.state.items).toHaveLength(2);
    expect(run.standOffer()).toBeTruthy();
    run.standOpen();
    expect(() => run.standPlay('peek')).toThrow();
    run.standPlay('lucky_penny');
    expect(() => run.standCancel()).toThrow();
  });

  it('a win puts the gap on a marker, with no vig yet and no Collection; the charm is gone', () => {
    const run = atRope();
    run.standOpen();
    run.standPlay('lucky_penny');
    for (let i = 0; i < 4; i++) call(run, true);
    expect(run.state.stand).toMatchObject({ phase: 'over', won: true });
    run.standLeave();
    const S = run.state;
    expect(S).toMatchObject({ bankroll: 20000, markers: 14000, credit: 14000, screen: 'map' });
    expect(S.run.act).toBe(2);
    expect(run.owns('lucky_penny')).toBe(false);
    expect(run.owns('souvenir_map')).toBe(true);
  });

  it('warns when vig on older markers would bring Collection', () => {
    const run = atRope();
    expect(run.standOffer()).toMatchObject({ owe: 14000, collection: false });
    run.state.markers = 4000;
    const { owe, collection } = run.standOffer();
    expect({ owe, collection }).toEqual({ owe: 19000, collection: true });
    run.standOpen();
    run.standPlay('lucky_penny');
    for (let i = 0; i < 4; i++) call(run, true);
    run.standLeave();
    expect(run.state.markers).toBe(owe);
    expect(run.state.node?.event).toBe('collection');
  });

  it('one miss ends the night at the rope', () => {
    const run = atRope();
    run.standOpen();
    run.standPlay('lucky_penny');
    call(run, true);
    expect(() => run.standLeave()).toThrow();
    call(run, false);
    expect(() => run.standAct({ type: 'call' })).toThrow();
    run.standLeave();
    expect(run.state.ending).toMatchObject({ id: 'rope', won: false });
  });

  it('comes once a night', () => {
    const run = atRope();
    run.standOpen();
    run.standPlay('lucky_penny');
    for (let i = 0; i < 4; i++) call(run, true);
    run.standLeave();
    Object.assign(run.state, { screen: 'actEnd', bankroll: 1000, bosses: { sal: { beaten: true }, valentina: { beaten: true } } });
    expect(run.standOffer()).toBeNull();
  });

  it('survives a reload at every step, and older saves can still get it', () => {
    const storage = memoryStorage();
    const run = atRope({ storage });
    delete run.state.stand;
    run.save();
    let again = createRun(storage);
    again.standOpen();
    again = createRun(storage);
    expect(again.standOffer().charms).toHaveLength(2);
    again.standPlay('souvenir_map');
    const pair = again.state.stand.session.pair;
    again = createRun(storage);
    expect(again.state.stand.session.pair).toEqual(pair);
    again.standAct({ type: 'pass' });
    call(again, false);
    again = createRun(storage);
    again.standLeave();
    expect(again.state.ending.id).toBe('rope');
  });
});
