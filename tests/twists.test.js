// Boss twists: one house rule per boss, rolled for the night (docs/02-run-structure.md).
import { describe, it, expect } from 'vitest';
import { createRun } from '../src/run/run.js';
import { GAMES } from '../src/run/map.js';
import { createRng } from '../src/core/rng.js';
import { twists, twistsFor, twistOf, rollTwists } from '../src/content/twists.js';
import { SCENE_BY_ID, sceneContext, pageView } from '../src/content/scenes.js';
import { strategyChart } from '../src/games/blackjack/advice.js';
import { policies } from '../src/games/roulette/policies.js';
import { betEV, BET_BY_ID } from '../src/games/roulette/engine.js';

const BOSS_IDS = ['sal', 'valentina', 'gaetano', 'carmine'];
const ACT = { sal: 1, valentina: 2, carmine: 3, gaetano: 3 };

/** Seated at a boss's table under one twist. */
function atBoss(boss, twist, { items = [], seed = 'TWIST-1', storage = null } = {}) {
  const run = createRun(storage);
  run.start(seed, { games: GAMES, twists: twist ? { [boss]: twist } : {}, house: boss === 'carmine' ? 'estate' : 'starter' });
  run.lightCandle();
  run.takeOffer(run.state.offers.find((o) => o !== 'wheel_remembers'));
  run.toFloor();
  const S = run.state;
  while (S.run.act < ACT[boss]) {
    Object.assign(S, { screen: 'actEnd', bankroll: 2e6, markers: 0, node: null });
    run.rope();
  }
  Object.assign(S, { archetype: 'regular', items: items.map((id) => ({ id, state: {}, up: 0 })), effects: {}, bankroll: 1e6, markers: 0 });
  S.run.heat = 0;
  const node = Object.values(S.map.nodes).find((n) => n.type === 'boss');
  S.at = Object.values(S.map.nodes).find((n) => n.next?.includes(node.id)).id;
  S.screen = 'map';
  run.enter(node.id);
  return run;
}

describe('rolling twists', () => {
  it('rolls one for every boss, the same for the same seed', () => {
    const a = createRun(null).start('SAME');
    const b = createRun(null).start('SAME', { house: 'estate' });
    expect(a.twists).toEqual(b.twists);
    for (const id of BOSS_IDS) expect(twistOf(a, id).boss).toBe(id);
  });

  it('every twist comes up', () => {
    const seen = new Set();
    for (let i = 0; i < 200; i++) Object.values(rollTwists(createRng(`R${i}`).stream('twists'))).forEach((t) => seen.add(t));
    expect(seen.size).toBe(twists.length);
    for (const id of BOSS_IDS) expect(twistsFor(id)).toHaveLength(3);
  });

  it('lists tonight\'s bosses with their rules before the first pick', () => {
    const run = createRun(null);
    run.start('LIST', { house: 'estate' });
    expect(run.nightBosses().map((b) => [b.act, b.id])).toEqual([[1, 'sal'], [2, 'valentina'], [3, 'carmine'], [4, 'gaetano']]);
    for (const b of run.nightBosses()) expect(b.twist.id).toBe(run.state.twists[b.id]);
  });

  it('older saves and the tutorial keep the original rules', () => {
    expect(BOSS_IDS.map((id) => twistOf({}, id).id)).toEqual(['sal_shuffle', 'val_number', 'gae_charm', 'car_qualify']);
    const run = createRun(null);
    run.startTutorial();
    expect(run.state.twists).toEqual({});
  });

  it('the boss explains tonight\'s rule when you first meet', () => {
    const scene = { sal: 'sal', valentina: 'valentina', gaetano: 'gaetano_dawn', carmine: 'carmine_table' };
    for (const t of twists) {
      const ctx = sceneContext({ twists: { [t.boss]: t.id } }, 'table');
      const said = SCENE_BY_ID[scene[t.boss]].pages.map((p) => pageView(p, ctx).text);
      expect(said.some((x) => x.startsWith(t.quote))).toBe(true);
      for (const x of said) expect((x.match(/"/g) ?? []).length % 2).toBe(0);
    }
  });
});

describe('twists at the table', () => {
  it('Sal: the original rule reshuffles; the others deal from the pit shoe', () => {
    expect(atBoss('sal', null).state.session.rules).toMatchObject({ decks: 6, penetration: 0, hitSoft17: true });
    const even = atBoss('sal', 'sal_even');
    expect(even.state.session.rules).toMatchObject({ decks: 4, blackjackPays: 1, hitSoft17: false });
    expect(even.ctl.dealer().sub).toBe('Blackjack pays 1 to 1');
    expect(atBoss('sal', 'sal_even', { items: ['natural_talent'] }).state.session.rules.blackjackPays).toBeGreaterThan(1);
  });

  it('Sal: no doubling, and the strategy chart knows', () => {
    const run = atBoss('sal', 'sal_nodouble');
    const s = run.state.session;
    Object.assign(s, { phase: 'play', active: 0, hands: [{ cards: [{ rank: '6', suit: 'S' }, { rank: '5', suit: 'H' }], bet: 100 }] });
    expect(() => run.ctl.act('blackjack', { type: 'double' })).toThrow();
    const cells = (rules) => { const c = strategyChart(rules); return [...c.hard, ...c.soft, ...c.pairs].flatMap((r) => r.cells); };
    expect(cells({})).toContain('D');
    expect(cells(s.rules).filter((c) => c.startsWith('D'))).toEqual([]);
  });

  it('Valentina: her color pays nothing, the other pays as usual', () => {
    for (const [twist, dead, live] of [['val_red', 1, 2], ['val_black', 2, 1]]) {
      for (const [pocket, net] of [[dead, -10000], [live, 350000]]) {
        const run = atBoss('valentina', twist);
        const s = run.state.session;
        s.maximum = 1e6;
        expect(run.state.node.bossState.pocket).toBeUndefined();
        for (const p of s.wheel) p.weight = p.pocket === pocket ? 1 : 0;
        const r = run.ctl.act('roulette', { type: 'spin', bets: [{ id: `straight:${pocket}`, amount: s.minimum }] });
        expect(r.events.find((e) => e.type === 'spin').net / s.minimum).toBe(net / 10000);
      }
    }
    for (const color of ['red', 'black']) {
      // No bot bets on the color that pays nothing.
      const session = atBoss('valentina', `val_${color}`).state.session;
      const stream = createRng(color).stream('bot');
      for (let i = 0; i < 20; i++) for (const bot of ['casual', 'skilled']) {
        expect(policies[bot](session, [], stream).bets.map((b) => b.id)).not.toContain(color);
      }
    }
    const s = atBoss('valentina', 'val_red').state.session;
    expect(betEV(s, BET_BY_ID['straight:1'])).toBe(-1);
    expect(betEV(s, BET_BY_ID['straight:2'])).toBeGreaterThan(-0.1);
  });

  it('Gaetano: holds a charm only under his original rule', () => {
    expect(atBoss('gaetano', null, { items: ['lucky_penny'] }).state.node.bossState.taken).toBe('lucky_penny');
    const run = atBoss('gaetano', 'gae_natural', { items: ['lucky_penny'] });
    expect(run.state.node.bossState.taken).toBeUndefined();
    expect(run.state.session.rules.naturalPays).toBe(2);
    expect(atBoss('gaetano', 'gae_stand').state.session.rules.bankerStands).toBe(5.5);
  });

  it('Carmine: his dealer always qualifies, with no folding or no Ante Bonus on top', () => {
    for (const t of twistsFor('carmine')) expect(atBoss('carmine', t.id).state.session.rules.qualify).toBe(0);
    const run = atBoss('carmine', 'car_nofold');
    run.ctl.act('poker', { type: 'bet', amount: run.state.session.minimum });
    expect(() => run.ctl.act('poker', { type: 'fold' })).toThrow();
    expect(atBoss('carmine', 'car_nobonus').state.session.rules.anteBonus.straight).toBe(0);
  });
});
