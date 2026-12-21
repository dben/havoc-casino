// Charms that change over the night (src/content/items/nightlong.js).
import { describe, expect, it } from 'vitest';
import { busFor, itemStatus, itemsFor, understudyRole } from '../src/content/items/index.js';
import { nightlong, SNOWBALL_CAP, SWAN_STEPS } from '../src/content/items/nightlong.js';
import { createRng } from '../src/core/rng.js';
import { resolvePayout } from '../src/core/payout.js';
import { collectPayout, fire } from '../src/games/shared/settle.js';
import { createRun } from '../src/run/run.js';

const own = (...ids) => ids.map((id) => ({ id, state: {} }));
const envFor = (owned, game = 'blackjack') => ({
  rng: createRng('night'), hooks: busFor(owned, game), run: { act: 1, heat: 0 }, table: { minimum: 100 }, log: [],
});
/** What a $100 win pays with these items. */
const win = (owned, game) => resolvePayout(collectPayout(envFor(owned, game), 100, { session: { game }, bet: { amount: 100 } })).total;
/** Finish a table with this net. */
const finish = (owned, game, net) => fire(envFor(owned, game), 'session:end', { session: { game, net } });
const move = (owned) => busFor(owned, 'run').fire('run:move', { move: { decay: 2 }, run: {} });

/** One settled blackjack round at this stake. */
function round(owned, bet, net) {
  fire(envFor(owned), 'round:end', { session: { game: 'blackjack', hands: [{ bet }] }, net });
}

describe('Souvenir Map', () => {
  it('grows once for each different game finished ahead, and keeps it between tables', () => {
    const owned = own('souvenir_map');
    expect(win(owned, 'slots')).toBe(100);
    finish(owned, 'blackjack', 50);
    finish(owned, 'blackjack', 50);
    finish(owned, 'craps', -10);
    finish(owned, 'poker', 0);
    expect(win(owned, 'slots')).toBe(110);
    finish(owned, 'roulette', 1);
    expect(win(owned, 'slots')).toBe(120);
    expect(itemStatus(owned[0], owned)).toBe('+0.2 Mult');
  });
});

describe('Snowball', () => {
  it('grows on a win at twice the last bet or more', () => {
    const owned = own('snowball');
    round(owned, 200, 200); // nothing to compare with yet
    round(owned, 300, 300); // less than double
    round(owned, 600, -600); // doubled and lost
    round(owned, 100, 100);
    expect(owned[0].state.size ?? 0).toBe(0);
    round(owned, 200, 200);
    expect(win(owned, 'blackjack')).toBe(105);
  });
  it('compares within a table, skips free spins, and stops at +1', () => {
    const owned = own('snowball');
    round(owned, 100, 0);
    fire(envFor(owned), 'session:start', { session: { game: 'blackjack' } });
    round(owned, 1000, 1000);
    expect(owned[0].state.size ?? 0).toBe(0);
    fire(envFor(owned, 'slots'), 'round:end', { session: { game: 'slots', pending: { bet: 0, free: true } }, net: 500 });
    expect(owned[0].state.last).toBe(1000);
    owned[0].state.size = SNOWBALL_CAP;
    round(owned, 2000, 2000);
    expect(win(owned, 'blackjack')).toBe(200);
  });
});

describe('Carry-On', () => {
  it('counts owned items that do nothing here', () => {
    const owned = own('carry_on', 'cufflinks', 'red_dress', 'neighbors', 'golden_pip');
    expect(itemsFor(owned, 'blackjack')[0].elsewhere).toBe(3);
    expect(win(own('carry_on', 'red_dress', 'neighbors', 'golden_pip'), 'blackjack')).toBe(130);
    expect(win(own('carry_on', 'red_dress', 'neighbors', 'golden_pip'), 'craps')).toBe(120);
    expect(win(own('carry_on', 'red_dress', 'neighbors', 'deja_vu', 'lucky_17', 'coin_cup', 'golden_pip'), 'blackjack')).toBe(150); // the cap
  });
  it('counts a shared card as working at poker', () => {
    expect(itemsFor(own('carry_on', 'gilded_ace'), 'poker')[0].elsewhere).toBe(0);
    expect(itemsFor(own('carry_on', 'gilded_ace'), 'craps')[0].elsewhere).toBe(1);
  });
});

describe('Understudy', () => {
  it('plays the newest charm it can copy, and changes role with your picks', () => {
    const owned = own('understudy', 'cufflinks');
    expect(win(owned, 'blackjack')).toBe(120);
    owned.push(...own('mirror_shades', 'velvet_glove', 'family_ring')); // no hooks, Cheat, Made
    expect(understudyRole(owned).id).toBe('cufflinks');
    owned.push(...own('red_dress'));
    expect(understudyRole(owned).id).toBe('red_dress');
    expect(itemStatus(owned[0], owned)).toBe('as Red Dress');
    expect(itemsFor(owned, 'blackjack').some((x) => x.id === 'understudy')).toBe(false);
  });
  it('keeps its own state and starts over in a new role', () => {
    const owned = own('souvenir_map', 'understudy');
    finish(owned, 'craps', 10);
    expect(win(owned, 'blackjack')).toBe(120);
    expect(owned[1].state.copy.games).toEqual(['craps']);
    owned.push(...own('cufflinks'));
    itemsFor(owned, 'blackjack');
    expect(owned[1].state).toEqual({ of: 'cufflinks', copy: {} });
  });
  it('does nothing alone', () => {
    const owned = own('understudy');
    expect(win(owned, 'blackjack')).toBe(100);
    expect(itemStatus(owned[0], owned)).toBe('nothing to copy');
  });
});

describe('Ice Swan', () => {
  it('melts a tenth at each stop', () => {
    const owned = own('ice_swan');
    expect(win(owned, 'blackjack')).toBe(200);
    move(owned);
    expect(win(owned, 'blackjack')).toBe(190);
    expect(itemStatus(owned[0], owned)).toBe('+0.9 Mult');
  });
  it('leaves your slots when it has melted', () => {
    const run = createRun(null);
    run.start('SWAN');
    run.lightCandle();
    run.takeOffer(run.state.offers.find((o) => o !== 'wheel_remembers') ?? run.state.offers[0]);
    run.toFloor();
    run.state.items.push({ id: 'ice_swan', state: { melted: SWAN_STEPS - 1 } }, { id: 'understudy', state: {} });
    run.enter(run.choices().find((c) => c.ok).id);
    expect(run.owns('ice_swan')).toBe(false);
    expect(run.owns('understudy')).toBe(true);
  });
});

describe('definitions', () => {
  it('every one has a status label that survives a fresh entry', () => {
    for (const d of nightlong) expect(() => itemStatus({ id: d.id }, [{ id: d.id }])).not.toThrow();
  });
});
