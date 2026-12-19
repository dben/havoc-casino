import { describe, it, expect } from 'vitest';
import { createRng } from '../src/core/rng.js';
import { createHookBus } from '../src/core/hooks.js';
import * as cr from '../src/games/craps/engine.js';
import { policies } from '../src/games/craps/policies.js';

const env = (seed = 'craps') => ({ rng: createRng(seed), run: { act: 1, heat: 0 }, table: { minimum: 100 } });
const session = (over = {}) => cr.createSession({ bankroll: 10000, minimum: 100, ...over });

/** Force the next throw. */
function rigged(dice) {
  const queue = dice.slice();
  const hooks = createHookBus();
  hooks.register({ hooks: { 'craps:weights': ({ weights }) => {
    const [a, b] = queue.shift();
    weights[0].fill(0); weights[0][a - 1] = 1;
    weights[1].fill(0); weights[1][b - 1] = 1;
  } } }, 'quirk');
  return { ...env(), hooks };
}

describe('craps odds', () => {
  it('fair dice give the textbook edges', () => {
    const v = cr.betValues(cr.DEFAULT_RULES);
    expect(v.pass).toBeCloseTo(-0.01414, 4);
    expect(v.dontPass).toBeCloseTo(-0.01364, 4);
    expect(v.field).toBeCloseTo(-1 / 18, 5);
    expect(v.place6).toBeCloseTo(-1 / 66, 5);
    expect(v.hard6).toBeCloseTo(-1 / 11, 5);
    expect(v.hard4).toBeCloseTo(-1 / 9, 5);
    expect(v.any7).toBeCloseTo(-1 / 6, 5);
    for (const n of cr.POINTS) expect(v.odds[n]).toBeCloseTo(0, 9);
  });

  it('a loaded face shifts the totals; one loaded die leaves the 7 alone', () => {
    const one = cr.diceOdds(cr.faceWeights({ load: [{ face: 6, weight: 1 }] }));
    expect(one.total[7]).toBeCloseTo(1 / 6, 9);
    expect(one.total[12]).toBeGreaterThan(1 / 36);
    const two = cr.diceOdds(cr.faceWeights({ load: [{ face: 3, weight: 1 }], matched: true }));
    expect(two.hard[6]).toBeCloseTo(4 / 49, 9);
  });
});

describe('craps rolls', () => {
  it('pass wins a come-out 7, loses a 2', () => {
    const s = session();
    const e = rigged([[3, 4], [1, 1]]);
    let ev = cr.apply(s, { type: 'roll', layout: { pass: 100 } }, e);
    expect(ev.find((x) => x.type === 'settle').net).toBe(100);
    expect(s.bankroll).toBe(10100);
    ev = cr.apply(s, { type: 'roll', layout: { pass: 100 } }, e);
    expect(ev.find((x) => x.type === 'settle').net).toBe(-100);
    expect(s.bankroll).toBe(10000);
    expect(s.phase).toBe('bet');
  });

  it('sets a point, takes Odds, and pays true odds when the point is made', () => {
    const s = session();
    const e = rigged([[2, 2], [5, 5], [3, 1]]);
    cr.apply(s, { type: 'roll', layout: { pass: 100 } }, e);
    expect(s.point).toBe(4);
    expect(s.phase).toBe('point');
    expect(cr.legalActions(s).some((a) => a.type === 'colorUp')).toBe(false);
    expect(cr.validLayout(s, { pass: 0 })).toBe(false); // can't take the line bet down
    expect(cr.validLayout(s, { odds: 300 })).toBe(false); // over 2×
    cr.apply(s, { type: 'roll', layout: { odds: 200 } }, e); // 10: nothing
    expect(s.net).toBe(0);
    const ev = cr.apply(s, { type: 'roll', layout: {} }, e);
    expect(ev.find((x) => x.type === 'settle').net).toBe(100 + 400);
    expect(s.point).toBe(null);
    expect(s.shooter.points).toBe(1);
  });

  it('a seven-out takes the line, the Odds and the Place bets; Don\'t Pass wins', () => {
    const s = session({ minRounds: 1 });
    const e = rigged([[6, 2], [4, 3]]);
    cr.apply(s, { type: 'roll', layout: { pass: 100, dontPass: 100 } }, e);
    const ev = cr.apply(s, { type: 'roll', layout: { odds: 200, place6: 120, hard8: 100 } }, e);
    const st = ev.find((x) => x.type === 'settle');
    expect(st.sevenOut).toBe(true);
    expect(st.net).toBe(-100 - 200 + 100 - 120 - 100);
    expect(s.phase).toBe('over'); // one shooter's turn
    expect(s.bankroll).toBe(10000 + st.net);
  });

  it('a seven-out before the minimum rolls passes the dice back', () => {
    const s = session();
    const e = rigged([[3, 3], [3, 4]]);
    cr.apply(s, { type: 'roll', layout: { pass: 100 } }, e);
    const ev = cr.apply(s, { type: 'roll', layout: {} }, e);
    expect(ev.some((x) => x.type === 'newShooter')).toBe(true);
    expect(s.phase).toBe('bet');
    expect(s.shooters).toBe(2);
  });

  it('place and hard bets stay up after a win and are off on the come-out', () => {
    const s = session();
    const e = rigged([[5, 4], [3, 3], [4, 5], [3, 4], [4, 4]]);
    cr.apply(s, { type: 'roll', layout: { pass: 100 } }, e); // point 9
    let ev = cr.apply(s, { type: 'roll', layout: { place6: 120, hard6: 100 } }, e); // hard 6
    let st = ev.find((x) => x.type === 'settle');
    expect(st.net).toBe(140 + 900);
    expect(s.bets.place6).toBe(120);
    expect(s.bets.hard6).toBe(100);
    ev = cr.apply(s, { type: 'roll', layout: {} }, e); // 9: point made
    expect(ev.find((x) => x.type === 'settle').net).toBe(100);
    ev = cr.apply(s, { type: 'roll', layout: { pass: 100 } }, e); // come-out 7: pass wins, place and hard are off
    st = ev.find((x) => x.type === 'settle');
    expect(st.net).toBe(100);
    expect(s.bets.place6).toBe(120);
  });

  it('field pays 2 to 1 on a 12 and loses on a 7; Come bets travel', () => {
    const s = session();
    const e = rigged([[6, 6], [4, 4], [3, 2], [3, 2]]);
    let ev = cr.apply(s, { type: 'roll', layout: { field: 100 } }, e);
    expect(ev.find((x) => x.type === 'settle').net).toBe(200);
    cr.apply(s, { type: 'roll', layout: { pass: 100 } }, e); // point 8
    cr.apply(s, { type: 'roll', layout: { come: 100 } }, e); // come to 5
    expect(s.come).toEqual([{ amount: 100, point: 5 }]);
    ev = cr.apply(s, { type: 'roll', layout: {} }, e);
    expect(ev.find((x) => x.type === 'settle').net).toBe(100);
    expect(s.come).toEqual([]);
  });

  it('Dice Control sets a die; Sticky Die rethrows a seven-out once', () => {
    const s = session({ charges: { set: 1, sticky: 1 } });
    const e = rigged([[1, 4], [3, 4], [2, 2], [5, 2]]);
    cr.apply(s, { type: 'roll', layout: { pass: 100 } }, e); // 5
    const ev = cr.apply(s, { type: 'roll', layout: {} }, e); // 7, saved, then 4
    expect(ev.some((x) => x.type === 'sticky')).toBe(true);
    expect(s.dice).toEqual([2, 2]);
    expect(s.charges.sticky).toBe(0);
    const ev2 = cr.apply(s, { type: 'roll', layout: {}, set: { die: 0, face: 3 } }, e); // 3 + 2 = 5
    expect(ev2.find((x) => x.type === 'roll').dice).toEqual([3, 2]);
    expect(s.shooter.points).toBe(1);
  });

  it('the felt comes back when the session ends at the roll cap', () => {
    const s = session({ rounds: 2, minRounds: 1 });
    const e = rigged([[2, 2], [5, 5]]);
    cr.apply(s, { type: 'roll', layout: { pass: 100 } }, e);
    cr.apply(s, { type: 'roll', layout: { place8: 120 } }, e);
    expect(s.phase).toBe('over');
    expect(s.bankroll).toBe(10000);
    expect(cr.felt(s)).toBe(0);
  });

  it('bots play whole sessions without illegal layouts', () => {
    for (const bot of Object.keys(policies)) {
      const rng = createRng(`bots:${bot}`);
      const stream = rng.stream('bot');
      for (let i = 0; i < 30; i++) {
        const s = session({ charges: { set: 1, sticky: 1 } });
        let guard = 0;
        while (!cr.isOver(s) && guard++ < 100) {
          const legal = cr.legalActions(s);
          const a = s.roundsPlayed >= s.minRounds && s.phase === 'bet' && stream.next() < 0.1 ? { type: 'colorUp' } : policies[bot](s, legal, stream);
          cr.apply(s, a, { rng, run: { act: 1, heat: 0 }, table: { minimum: 100 } });
        }
        expect(cr.isOver(s)).toBe(true);
        expect(s.bankroll).toBe(10000 + s.net);
      }
    }
  });
});

describe('craps items', async () => {
  const { busFor, itemsFor } = await import('../src/content/items/index.js');
  /** A session with these items set up and hooked, and dice forced from a list. */
  function table(ids, dice, cfgOver = {}) {
    const owned = ids.map((id) => ({ id, state: {} }));
    const hooks = busFor(owned, 'craps');
    const queue = dice.slice();
    hooks.register({ hooks: { 'craps:weights': ({ weights }) => {
      const [a, b] = queue.shift();
      weights[0].fill(0); weights[0][a - 1] = 1;
      weights[1].fill(0); weights[1][b - 1] = 1;
    } } }, 'consumable');
    const cfg = { bankroll: 10000, minimum: 100, rules: {}, charges: {}, ...cfgOver };
    for (const it of itemsFor(owned, 'craps')) it.setup?.(cfg, it);
    const run = { act: 1, heat: 0 };
    return { s: cr.createSession(cfg), env: { rng: createRng('items'), hooks, run, table: { minimum: 100 }, log: [] }, run };
  }

  it('Shaved Die loads its face, takes Heat on a matching pair, and keeps the chosen face', () => {
    const { s, env, run } = table(['shaved_die'], [[3, 3]]);
    expect(s.rules.load).toEqual([{ id: 'shaved_die', face: 6, weight: 0.25 }]);
    cr.apply(s, { type: 'load', face: 3 }, env);
    cr.apply(s, { type: 'roll', layout: { pass: 100 } }, env);
    expect(run.heat).toBe(1);
  });

  it('Hot Shooter adds Mult for points made; Shooter\'s Cut refunds at the seven-out', () => {
    const { s, env } = table(['hot_shooter', 'shooters_cut'], [[2, 2], [3, 1], [3, 3], [3, 3], [4, 3]], { minRounds: 1 });
    cr.apply(s, { type: 'roll', layout: { pass: 100 } }, env); // point 4
    cr.apply(s, { type: 'roll', layout: {} }, env); // made: 1 point
    cr.apply(s, { type: 'roll', layout: { pass: 100 } }, env); // point 6
    const won = cr.apply(s, { type: 'roll', layout: {} }, env).find((e) => e.type === 'settle'); // made, +0.25 Mult
    expect(won.net).toBe(125);
    cr.apply(s, { type: 'roll', layout: { pass: 100 } }, env); // come-out 7 wins with 2 points: +0.5 Mult
    expect(s.net).toBe(100 + 125 + 150);
  });

  it('paytable charms change the rules', () => {
    const { s } = table(['snake_charmer', 'boxcars', 'hard_times', 'yo_eleven', 'full_odds', 'wrong_way', 'big_six_eight'], []);
    expect(s.rules.field[2]).toBe(5);
    expect(s.rules.field[12]).toBe(3);
    expect(s.rules.hard[6]).toBe(11);
    expect(s.rules.eleven).toBe(2);
    expect(s.rules.odds).toBe(5);
    expect(s.rules.barTwelve).toBe(false);
    expect(cr.betValues(s.rules).place6).toBeGreaterThan(0);
  });
});
