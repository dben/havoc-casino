// Gaetano's Terms (docs/09-meta-progression.md, section 6).
import { describe, it, expect } from 'vitest';
import { createRun } from '../src/run/run.js';
import { loadProfile, saveProfile, recordNight } from '../src/meta/profile.js';
import { TERMS, TERMS_MAX } from '../src/content/terms.js';
import { generateMap, GAMES } from '../src/run/map.js';
import { createRng } from '../src/core/rng.js';
import { ropeFor, nodeMinimum } from '../src/run/economy.js';

function storage() {
  const data = new Map();
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v), removeItem: (k) => data.delete(k) };
}

/** A profile whose Regular has won the Estate (and Terms up to `won`). */
function veteran(won = 0) {
  const store = storage();
  saveProfile({ ...loadProfile(store), archetype: 'regular', tierWins: { regular: 4 }, termsWon: won ? { regular: won } : {} }, store);
  return store;
}

/** At the shrine with Terms `level`, then on the floor. */
function night(level, seed = 'TERMS-1', store = veteran(TERMS_MAX - 1)) {
  const run = createRun(store);
  run.start(seed, { games: GAMES });
  if (level) run.setTerms(level);
  run.lightCandle();
  run.takeOffer(run.state.offers.find((o) => o !== 'wheel_remembers') ?? run.state.offers[0]);
  run.toFloor();
  return run;
}

describe('opening Terms', () => {
  it('lists 15 levels in order', () => {
    expect(TERMS.map((t) => t.level)).toEqual(Array.from({ length: 15 }, (_, i) => i + 1));
  });

  it('stays closed until the character wins the Estate, then opens one level past the best won', () => {
    const fresh = createRun(storage());
    fresh.start('TERMS-0');
    expect(fresh.termsChoice()).toMatchObject({ open: false, max: 0 });
    expect(() => fresh.setTerms(1)).toThrow(/Estate/);
    const run = createRun(veteran(3));
    run.start('TERMS-0');
    expect(run.termsChoice()).toMatchObject({ open: true, won: 3, max: 4 });
    run.setTerms(4);
    expect(() => run.setTerms(5)).toThrow(/up to 4/);
  });

  it('a won night stamps the character with its Terms', () => {
    const store = veteran(2);
    recordNight('n1', { won: true, tier: 2, archetype: 'regular', terms: 3 }, store);
    recordNight('n2', { won: true, tier: 1, archetype: 'regular', terms: 1 }, store);
    recordNight('n3', { won: false, tier: 4, archetype: 'regular', terms: 9 }, store);
    expect(loadProfile(store).termsWon.regular).toBe(3);
  });
});

describe('the rules', () => {
  it('1, 2, 4: a tighter rope, 35% vig, 10 Heat at the start', () => {
    const plain = night(0, 'TERMS-A');
    const hard = night(4, 'TERMS-A');
    expect(hard.state.run.heat).toBe(plain.state.run.heat + 10);
    for (const run of [plain, hard]) Object.assign(run.state, { screen: 'actEnd', bankroll: 10_000_000, markers: 10000 });
    plain.rope();
    hard.rope();
    expect(plain.state.markers).toBe(12500);
    expect(hard.state.markers).toBe(13500);
    expect(Math.round(ropeFor(hard.state.house, 2) * 1.1)).toBeGreaterThan(ropeFor(hard.state.house, 2));
  });

  it('5, 8, 9, 12: shop prices, table minimums, boss share, charm slots', () => {
    const plain = night(0, 'TERMS-B');
    const hard = night(12, 'TERMS-B');
    expect(hard.tableStakes()).toBe(plain.tableStakes() * 1.25);
    expect(hard.bossShare()).toBe(0.15);
    expect(nodeMinimum({ type: 'boss' }, 1_000_000, 1, hard.tableStakes(), hard.bossShare())).toBe(150000);
    expect(hard.charmSlots()).toBe(plain.charmSlots() - 1);
    const id = 'lucky_penny';
    expect(hard.shopItemPrice(id)).toBe(Math.round(plain.shopItemPrice(id) * 1.2 / 10) * 10);
  });

  it('7 and 14: High Rollers roll two quirks, and the last row has no promised Bar', () => {
    const plain = generateMap(createRng('T7').stream('map'), { act: 2 });
    expect(Object.values(plain.nodes).filter((n) => n.row === 10).every((n) => n.type === 'bar')).toBe(true);
    let barless = false;
    for (let i = 0; i < 10 && !barless; i++) {
      const map = generateMap(createRng(`T14-${i}`).stream('map'), { act: 2, noLastBar: true, doubleQuirk: true });
      barless = Object.values(map.nodes).some((n) => n.row === 10 && n.type !== 'bar');
      for (const n of Object.values(map.nodes).filter((x) => x.type === 'highroller')) {
        expect(n.quirk2).toBeTruthy();
        expect(n.quirk2.id).not.toBe(n.quirk.id);
      }
    }
    expect(barless).toBe(true);
  });

  it('10 and 11: 6 to 5 blackjack (Natural Talent still pays 2 to 1) and tighter slots', () => {
    const run = night(11, 'TERMS-C');
    const S = run.state;
    const sit = (game) => {
      const node = Object.values(S.map.nodes).find((n) => n.type === 'table' && n.game === game);
      S.at = Object.values(S.map.nodes).find((n) => n.next.includes(node.id))?.id ?? null;
      S.screen = 'map';
      S.bankroll = 1_000_000;
      run.enter(node.id);
      return S.session;
    };
    expect(sit('blackjack').rules.blackjackPays).toBe(1.2);
    S.session = null;
    S.items.push({ id: 'natural_talent', state: {}, up: 0 });
    expect(sit('blackjack').rules.blackjackPays).toBe(2);
    S.session = null;
    expect(sit('slots').payScale).toBeCloseTo(0.97 * (S.session.payScale / 0.97));
    expect(S.session.payScale).toBeLessThan(1);
  });

  it('15: Gaetano takes 10% of the night\'s winnings at dawn', () => {
    const run = night(15, 'TERMS-D');
    while (run.state.run.act < 3) {
      Object.assign(run.state, { screen: 'actEnd', bankroll: 10_000_000 });
      run.rope();
    }
    const start = run.state.nightStart;
    expect(start).toBeGreaterThan(0);
    Object.assign(run.state, { bankroll: start + 500_000, markers: 0, screen: 'dawn' });
    run.state.safe.amount = 0;
    run.state.dawn = { beaten: true, net: 5000, repaid: 0, mustWalk: false, settled: false };
    run.settleDawn();
    expect(run.state.dawn.cut).toBe(50_000);
    expect(run.state.ending.bankroll).toBe(start + 450_000);
    expect(run.state.ending.terms).toBe(15);
    expect(run.state.ending.clout.lines.at(-1).label).toBe("Gaetano's Terms 15");
  });
});
