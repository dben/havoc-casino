// Build items: The Martyr (grudge, last_laugh), The Debtor (loan_shark, credit_line),
// The High Roller (big_spender, all_in).
import { describe, it, expect } from 'vitest';
import { stakes, roundRisk, roundStake } from '../src/content/items/stakes.js';
import { charms } from '../src/content/charms.js';
import { createHookBus } from '../src/core/hooks.js';
import { createRng } from '../src/core/rng.js';
import { collectPayout, fire } from '../src/games/shared/settle.js';
import { resolvePayout } from '../src/core/payout.js';
import * as roulette from '../src/games/roulette/engine.js';
import { RARITIES } from '../src/run/economy.js';
import { FAMILY_LABEL } from '../src/content/items/index.js';
import { DRINK_BY_ID } from '../src/content/drinks.js';

const DEFS = Object.fromEntries([...stakes, ...charms].map((d) => [d.id, d]));
const make = (id) => ({ ...DEFS[id], state: {} });

/** An env with these items as charms. */
function envWith(ids, { minimum = 10, markers = 0 } = {}) {
  const hooks = createHookBus();
  const items = ids.map(make);
  for (const it of items) hooks.register(it, 'charm');
  const env = { rng: createRng('stakes'), hooks, run: { heat: 0 }, table: { minimum, maximum: minimum * 50, markers }, log: [] };
  return { env, items, by: Object.fromEntries(items.map((it) => [it.id, it])) };
}

function wheel(env, bankroll = 1000) {
  const s = roulette.createSession({ bankroll, minimum: env.table.minimum, rounds: 20 });
  fire(env, 'session:start', { session: s });
  return s;
}
function spin(s, env, pocket, bets) {
  // Re-rig the pocket for this spin.
  env.hooks.unregister(env.rig ?? {});
  env.rig = { id: 'rig', game: 'roulette', hooks: {
    'roulette:weights': ({ weights, pockets }) => { pockets.forEach((p, i) => { weights[i] = p === pocket ? 1 : 0; }); },
  } };
  env.hooks.register(env.rig, 'rig');
  const [e] = roulette.apply(s, { type: 'spin', bets }, env);
  expect(e.pocket).toBe(pocket);
  return e;
}

/** Fire a non-roulette round by hand: round:start, one payout per winning hand, round:end. */
function round(env, session, { wins = [], net }) {
  fire(env, 'round:start', { session });
  const totals = wins.map((base) => resolvePayout(collectPayout(env, base, { session, bet: { amount: base } })).total);
  fire(env, 'round:end', { session, net });
  return totals;
}

describe('definitions', () => {
  it('six charms with the agreed ids and unlocks', () => {
    expect(stakes.map((d) => [d.id, d.unlock])).toEqual([
      ['grudge', 'build:martyr'], ['last_laugh', 'build:martyr'],
      ['loan_shark', 'build:debtor'], ['credit_line', 'build:debtor'],
      ['big_spender', 'build:roller'], ['all_in', 'build:roller'],
    ]);
    for (const d of stakes) {
      expect(d.game).toBe('any');
      expect(FAMILY_LABEL[d.family]).toBeTruthy();
      expect(RARITIES).toContain(d.rarity);
      expect(d.tags).toContain('any');
      expect(d.text.length).toBeGreaterThan(10);
      expect(Object.keys(d.hooks).length).toBeGreaterThan(0);
    }
    // The Debtor's items read markers, which only a run has.
    expect(DEFS.loan_shark.tags).toContain('run');
    expect(DEFS.credit_line.tags).toContain('run');
    expect(DEFS.big_spender.tags).not.toContain('run');
  });
});

describe('risk and stake', () => {
  it('roulette risk cancels hedges; stake counts them in full', () => {
    const s = { game: 'roulette', lastBets: [{ id: 'red', amount: 300 }, { id: 'black', amount: 290 }] };
    expect(roundRisk(s)).toBe(10);
    expect(roundStake(s)).toBe(590);
    expect(roundRisk({ game: 'roulette', lastBets: [{ id: 'red', amount: 300 }] })).toBe(300);
  });
  it('blackjack counts every hand after splits and doubles; slots free spins risk nothing', () => {
    expect(roundRisk({ game: 'blackjack', hands: [{ bet: 100 }, { bet: 200 }] })).toBe(300);
    expect(roundRisk({ game: 'slots', pending: { bet: 0, free: true } })).toBe(0);
  });
});

describe('The Martyr', () => {
  const bj = { game: 'blackjack', roundStart: 1000, bankroll: 900, hands: [{ bet: 100 }] };

  it('Grudge banks a third of a real loss, capped, and pays it once on a bigger winning bet', () => {
    const { env, by } = envWith(['grudge']);
    const split = { ...bj, hands: [{ bet: 100 }, { bet: 100 }] };
    fire(env, 'session:start', { session: bj });
    round(env, bj, { net: -45 });
    expect(by.grudge.state.bank).toBe(15);
    round(env, bj, { net: -100 });
    expect(by.grudge.state.bank).toBe(30); // 3× the $10 minimum
    expect(by.grudge.state.bar).toBe(100);
    round(env, bj, { net: 0 }); // a push banks nothing
    expect(by.grudge.state.bank).toBe(30);
    // A split stakes $200, over the $100 bar: the bank pays on the first hand only.
    expect(round(env, split, { wins: [100, 100], net: 200 })).toEqual([130, 100]);
    expect(round(env, bj, { wins: [100], net: 100 })).toEqual([100]);
  });

  it('Grudge only pays when you chase it: a win at the same stake keeps the bank', () => {
    const { env, by } = envWith(['grudge']);
    const at = (bet) => ({ ...bj, hands: [{ bet }] });
    fire(env, 'session:start', { session: bj });
    round(env, at(10), { net: -10 });
    expect(by.grudge.state).toMatchObject({ bank: 4, bar: 10 });
    expect(round(env, at(10), { wins: [10], net: 10 })).toEqual([10]);
    expect(by.grudge.state.bank).toBe(4);
    expect(round(env, at(20), { wins: [20], net: 20 })).toEqual([24]);
    expect(by.grudge.state).toMatchObject({ bank: 0, bar: 0 });
  });

  it('Grudge: losing small on purpose banks little, and the bank clears at a new table', () => {
    const { env, by } = envWith(['grudge']);
    fire(env, 'session:start', { session: bj });
    round(env, bj, { net: -10 });
    expect(by.grudge.state.bank).toBe(4);
    fire(env, 'session:start', { session: bj });
    expect(by.grudge.state.bank).toBe(0);
  });

  it('Grudge banks nothing on a roulette loss a Whiskey Sour refunded', () => {
    const { env, by } = envWith(['grudge']);
    env.hooks.register({ ...DRINK_BY_ID.whiskey_sour, state: {} }, 'consumable');
    const s = wheel(env);
    const e = spin(s, env, 2, [{ id: 'red', amount: 60 }]);
    expect(e.net).toBe(0);
    expect(by.grudge.state.bank).toBe(0);
    spin(s, env, 2, [{ id: 'red', amount: 60 }]);
    expect(by.grudge.state.bank).toBe(20);
    expect(spin(s, env, 1, [{ id: 'red', amount: 60 }]).bonus).toBe(0);
    expect(spin(s, env, 1, [{ id: 'red', amount: 70 }]).bonus).toBe(20);
  });

  it('Last Laugh needs losses of twice the stake since the last win', () => {
    const { env } = envWith(['last_laugh']);
    const at = (bet) => ({ ...bj, hands: [{ bet }] });
    fire(env, 'session:start', { session: bj });
    round(env, at(50), { net: -50 });
    // A small loss can't arm a big bet.
    expect(round(env, at(100), { wins: [100], net: 100 })).toEqual([100]);
    round(env, at(50), { net: -50 });
    round(env, at(50), { net: -50 });
    expect(round(env, at(50), { wins: [50], net: 50 })).toEqual([75]);
    // Spent: the next win needs new losses.
    expect(round(env, at(50), { wins: [50], net: 50 })).toEqual([50]);
  });

  it('Last Laugh counts a roulette hedge\'s full stake', () => {
    const { env } = envWith(['last_laugh']);
    const s = wheel(env);
    spin(s, env, 2, [{ id: 'red', amount: 30 }]);
    spin(s, env, 2, [{ id: 'red', amount: 30 }]); // down $60
    // Red $30 + Black $10 stakes $40: twice that is $80 > $60, so the +$20 spin gets no ×1.5.
    expect(spin(s, env, 1, [{ id: 'red', amount: 30 }, { id: 'black', amount: 10 }]).bonus).toBe(0);
  });

  it('Last Laugh multiplies Grudge\'s +$ at roulette', () => {
    const { env } = envWith(['grudge', 'last_laugh']);
    const s = wheel(env);
    for (let i = 0; i < 3; i++) spin(s, env, 2, [{ id: 'red', amount: 30 }]); // down $90, bank $30
    // Red $40 beats the $30 bar, and twice it is under $90: (40 + 30) × 1.5 = 105, so $65 on top.
    expect(spin(s, env, 1, [{ id: 'red', amount: 40 }]).bonus).toBe(65);
  });
});

describe('The Debtor', () => {
  it('Loan Shark adds +0.1 Mult per $2,500 owed, up to +0.3', () => {
    const win = (markers) => {
      const { env } = envWith(['loan_shark'], { markers });
      return resolvePayout(collectPayout(env, 100, { session: { game: 'blackjack' } })).total;
    };
    expect(win(0)).toBe(100);
    expect(win(2499)).toBe(100);
    expect(win(7400)).toBe(120);
    expect(win(20000)).toBe(130);
  });

  it('Line of Credit doubles comp action only while you owe $7,500 or more', () => {
    const { env } = envWith(['credit_line']);
    const comp = (ctx) => { const c = { action: 1000, bonus: 0 }; env.hooks.fire('run:comp', { comp: c, run: env.run, ...ctx }); return c; };
    expect(comp({ markers: 7499 }).action).toBe(1000);
    expect(comp({ markers: 7500 })).toEqual({ action: 2000, bonus: 0 });
    expect(comp({ table: { markers: 9000 } }).action).toBe(2000);
    expect(comp({}).action).toBe(1000);
  });
});

describe('The High Roller', () => {
  it('Big Spender pays on a real quarter of the bankroll at roulette, not on a hedge', () => {
    const { env } = envWith(['big_spender']);
    const s = wheel(env);
    expect(spin(s, env, 1, [{ id: 'red', amount: 300 }]).bonus).toBe(90);
    // $590 down but only $10 at risk: Red against Black is not a high roll.
    expect(spin(s, env, 1, [{ id: 'red', amount: 300 }, { id: 'black', amount: 290 }]).bonus).toBe(0);
    // Under a quarter.
    expect(spin(s, env, 1, [{ id: 'red', amount: 200 }]).bonus).toBe(0);
  });

  it('All In pays a fifth of the risk once per round, and Big Spender multiplies it', () => {
    const { env } = envWith(['all_in']);
    const s = wheel(env);
    expect(spin(s, env, 1, [{ id: 'red', amount: 500 }]).bonus).toBe(100);
    const hedged = wheel(env, 1000);
    expect(spin(hedged, env, 1, [{ id: 'red', amount: 500 }, { id: 'black', amount: 490 }]).bonus).toBe(0);

    const both = envWith(['big_spender', 'all_in']).env;
    expect(spin(wheel(both), both, 1, [{ id: 'red', amount: 500 }]).bonus).toBe(Math.round(600 * 1.3) - 500);
  });

  it('a blackjack split pays All In once; slots free spins never count', () => {
    const { env } = envWith(['big_spender', 'all_in']);
    const split = { game: 'blackjack', roundStart: 1000, bankroll: 500, hands: [{ bet: 250 }, { bet: 250 }] };
    // Risk $500 of $1,000: +$100 on the first hand, +0.3 Mult on both.
    expect(round(env, split, { wins: [250, 250], net: 500 })).toEqual([455, 325]);
    const free = { game: 'slots', roundStart: 1000, bankroll: 1000, pending: { bet: 0, free: true } };
    expect(round(env, free, { wins: [400], net: 400 })).toEqual([400]);
    const pull = { game: 'slots', roundStart: 1000, bankroll: 500, pending: { bet: 500, free: false } };
    expect(round(env, pull, { wins: [400], net: 400 })).toEqual([Math.round(500 * 1.3)]);
  });
});
