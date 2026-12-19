import { expect, it } from 'vitest';
import { apply, compAction, createSession } from '../src/games/roulette/engine.js';
import { busFor } from '../src/content/items/index.js';
import { DRINK_BY_ID } from '../src/content/drinks.js';

const bet = (id, amount = 100) => ({ id, amount });
const session = () => createSession({ bankroll: 10000, minimum: 100 });
const env = (index, items = [], drink) => {
  const hooks = busFor([{ id: 'cheap_cigar' }, ...items], 'roulette');
  if (drink) hooks.register({ ...DRINK_BY_ID[drink], state: {} }, 'consumable');
  return { rng: { stream: () => ({ weighted: () => index }) }, hooks, run: { heat: 72 }, table: { minimum: 100 } };
};

it('full coverage cools once per losing round and never earns comps on any pocket', () => {
  for (let i = 0; i < 38; i++) {
    const s = session(), e = env(i);
    const bets = s.wheel.map(p => bet('straight:' + p.pocket, 25));
    for (let j = 1; j <= 2; j++) {
      apply(s, { type: 'spin', bets }, e);
      expect([s.net, e.run.heat, s.compAction, s.action]).toEqual([-50 * j, 72 - 3 * j, 0, 950 * j]);
    }
  }
});

it('pushes, refunds to zero and wins with losing bets never cool', () => {
  for (const [index, bets, items, drink] of [
    [1, [bet('red'), bet('black')]],
    [0, [bet('red')], [], 'whiskey_sour'],
    [1, [bet('black', 200), bet('red')]],
  ]) {
    const s = session(), e = env(index, items, drink);
    apply(s, { type: 'spin', bets }, e);
    expect(s.net).toBeGreaterThanOrEqual(0);
    expect(e.run.heat).toBe(72);
  }
});

it('counts only exposed action and preserves ordinary bets', () => {
  expect(compAction([bet('red'), bet('black')])).toBe(0);
  for (const kind of ['column', 'dozen']) {
    expect(compAction([1, 2, 3].map(n => bet(kind + ':' + n)))).toBe(0);
  }
  for (const id of ['straight:0', 'straight:00', 'sector:17', 'black']) {
    expect(compAction([bet(id)])).toBe(100);
  }
});

it.each(['keep', 'bump'])('counts partial hedges once across reload and %s', type => {
  const s = session(), e = env(0);
  s.cheats = true;
  s.action = 400; // a save predating compAction
  apply(s, { type: 'spin', bets: [bet('red', 250), bet('black')], review: true }, e);
  expect(s.phase).toBe('review');
  expect(e.run.heat).toBe(72);
  const restored = JSON.parse(JSON.stringify(s));
  apply(restored, { type }, e);
  expect([restored.action, restored.compAction, e.run.heat]).toEqual([750, 550, 69]);
});
