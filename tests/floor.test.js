// Tonight's games: three of the five are open each night (docs/02-run-structure.md).
import { describe, it, expect } from 'vitest';
import { createRng } from '../src/core/rng.js';
import { createRun } from '../src/run/run.js';
import { GAMES, GAME_MIN, GAMES_PER_NIGHT, generateMap, isTable, rollGames } from '../src/run/map.js';
import { OFFER_BY_ID } from '../src/content/offers.js';
import { ENCOUNTER_BY_ID } from '../src/content/encounters.js';
import { ITEM_BY_ID, forGame } from '../src/content/items/index.js';

/** A run at Gaetano's Offer with these games open (rolled if none are given). */
function atOffer(seed, games = null, { archetype = null, house } = {}) {
  const run = createRun(null);
  run.start(seed, { games, house });
  if (archetype) run.state.archetype = archetype;
  run.lightCandle();
  return run;
}

function onFloor(seed, games, opts) {
  const run = atOffer(seed, games, opts);
  const S = run.state;
  run.takeOffer(S.offers.find((o) => !OFFER_BY_ID[o].choose) ?? S.offers[0], 17);
  S.markers = 0;
  S.items = [];
  run.toFloor();
  return run;
}

/** Walk into the first node that fits, from a parent. */
function enterNode(run, fits, bankroll = 1e6) {
  const S = run.state;
  const nodes = Object.values(S.map.nodes);
  const target = nodes.find(fits);
  if (!target) return null;
  S.at = nodes.find((n) => n.next.includes(target.id))?.id ?? null;
  S.screen = 'map';
  S.node = null;
  S.bankroll = bankroll;
  S.run.heat = 0;
  run.enter(target.id);
  return target;
}

const fits = (id, games) => ITEM_BY_ID[id].game === 'any' || games.some((g) => forGame(ITEM_BY_ID[id], g));

describe("rolling tonight's games", () => {
  it('opens three different games, and every game gets its nights', () => {
    const seen = Object.fromEntries(GAMES.map((g) => [g, 0]));
    for (let i = 0; i < 1000; i++) {
      const open = rollGames(createRng(`ROLL-${i}`).stream('floor'));
      expect(new Set(open).size).toBe(GAMES_PER_NIGHT);
      for (const g of open) seen[g]++;
    }
    for (const g of GAMES) expect(seen[g] / 1000).toBeGreaterThan(0.53), expect(seen[g] / 1000).toBeLessThan(0.67);
  });

  it("always opens the character's own game", () => {
    for (let i = 0; i < 60; i++) {
      expect(atOffer(`HOME-${i}`, null, { archetype: 'exdealer' }).state.games).toContain('blackjack');
      expect(atOffer(`HOME-${i}`, null, { archetype: 'nonna' }).state.games).toContain('slots');
    }
  });

  it('opens slots every night once the Black Book has three Reels contacts', () => {
    const nights = (book, archetype = 'regular') => Array.from({ length: 60 }, (_, i) => {
      const run = createRun(null);
      run.start(`REELS-${i}`);
      Object.assign(run.state, { book, archetype });
      run.lightCandle();
      return run.state.games;
    });
    const three = ['v_line', 'hold_button', 'lemon_squeezer'];
    expect(nights(three.slice(0, 2)).every((g) => g.includes('slots'))).toBe(false);
    expect(nights([...three.slice(0, 2), 'seed_1', 'la_partage']).every((g) => g.includes('slots'))).toBe(false);
    const open = nights(three);
    expect(open.every((g) => g.includes('slots') && g.length === GAMES_PER_NIGHT)).toBe(true);
    for (const g of GAMES) expect(open.some((x) => x.includes(g))).toBe(true);
    expect(nights(three, 'exdealer').every((g) => g.includes('slots') && g.includes('blackjack') && g.length === GAMES_PER_NIGHT)).toBe(true);
    expect(nights(three, 'nonna').every((g) => g.length === GAMES_PER_NIGHT)).toBe(true);
  });

  it('is the same for the same seed, and the tutorial and older saves keep every game', () => {
    expect(atOffer('SAME').state.games).toEqual(atOffer('SAME').state.games);
    const run = createRun(null);
    run.startTutorial();
    expect(run.games()).toEqual(GAMES);
    const old = onFloor('OLD-SAVE', GAMES);
    delete old.state.games;
    expect(old.games()).toEqual(GAMES);
  });
});

describe('a night with three games', () => {
  it('maps only hold open games, enough of each, in every act', () => {
    for (let i = 0; i < 60; i++) {
      const rng = createRng(`FLOOR-${i}`);
      const games = rollGames(rng.stream('floor'));
      for (const act of [1, 2, 3, 4]) {
        const map = generateMap(rng.stream('map'), { act, acts: 4, games, noHighRoller: ['blackjack'] });
        const tables = Object.values(map.nodes).filter(isTable);
        expect(tables.every((n) => games.includes(n.game))).toBe(true);
        if (act < 4) for (const g of games) expect(tables.filter((n) => n.game === g).length).toBeGreaterThanOrEqual(GAME_MIN[g]);
      }
    }
  });

  it('swaps out offers for closed games and still makes three', () => {
    for (let i = 0; i < 60; i++) {
      const S = atOffer(`OFFERS-${i}`, ['slots', 'craps']).state;
      expect(new Set(S.offers).size).toBe(3);
      expect(S.offers).not.toContain('wheel_remembers');
      expect(S.offers).not.toContain('old_friends_shoe');
    }
  });

  it("stocks shops for the open games and the act's boss", () => {
    for (let i = 0; i < 40; i++) {
      const games = ['roulette', 'slots', 'craps'];
      const run = onFloor(`SHOP-${i}`, games);
      if (!enterNode(run, (n) => n.type === 'shop')) continue;
      const ids = run.state.node.stock.items.map((x) => x.id);
      expect(ids).toHaveLength(7);
      expect(ids.every((id) => fits(id, [...games, 'blackjack']))).toBe(true);
      expect(ids.some((id) => forGame(ITEM_BY_ID[id], 'blackjack'))).toBe(true); // Sal's game
    }
  });

  it('a boss with a closed game pays in items for the open ones', () => {
    const games = ['roulette', 'slots', 'craps'];
    for (let i = 0; i < 25; i++) {
      const run = onFloor(`SAL-${i}`, games);
      enterNode(run, (n) => n.type === 'boss');
      const S = run.state;
      expect(S.node.game).toBe('blackjack');
      Object.assign(S.session, { roundsPlayed: S.session.minRounds, phase: 'bet', action: S.session.minimum * 60, net: S.session.minimum * 5 });
      run.ctl.leave('blackjack');
      run.collect();
      const items = S.node.rewards.filter((r) => r.kind === 'item');
      expect(S.node.rewards.length).toBeGreaterThan(1);
      expect(items.every((r) => fits(r.id, games))).toBe(true);
      expect(S.node.result.beaten).toBe(true);
      expect(S.node.bossCharms).not.toContain('marked_queen'); // no card tables left to play it at
    }
  });

  it('Booths skip Favors for closed games', () => {
    for (let i = 0; i < 40; i++) {
      const run = onFloor(`FAVOR-${i}`, ['slots', 'poker', 'craps']);
      enterNode(run, (n) => n.type === 'booth');
      expect(run.state.node.favors.slice().sort()).toEqual(['lucky_table', 'pit_boss']);
    }
  });

  it("won't sell a build whose game is closed", () => {
    const run = createRun(null, { buildTest: true });
    run.start('BUILD-CLOSED', { games: ['roulette', 'slots', 'craps'] });
    run.lightCandle();
    expect(run.buildChoices().filter((b) => b.closed).map((b) => b.id)).toEqual(['sharp']);
    expect(() => run.takeBuild('sharp')).toThrow(/closed tonight/);
    run.takeBuild('martyr');
  });

  it('the dealer on break teaches something you can use tonight', () => {
    const learn = ENCOUNTER_BY_ID.dealer_break.choices[0];
    for (const at of [0, 0.4, 0.9]) {
      const given = [];
      const api = {
        minimum: 100, roll: () => at, cash() {}, name: (x) => x, give: (id) => given.push(id),
        pick: ({ family }) => (family === 'control' ? 'nudge' : null),
      };
      learn.run(api);
      expect(given).toEqual(['nudge']);
    }
  });
});
