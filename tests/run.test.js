import { describe, it, expect } from 'vitest';
import { createRng } from '../src/core/rng.js';
import { generateMap, minTablesOnPaths, isTable, isTierUp, GAMES, GAME_MIN, ROWS } from '../src/run/map.js';
import { quirks } from '../src/content/quirks.js';
import { createRun } from '../src/run/run.js';
import { BANK, ENGINES, nodeMinimum, compTier, rollRewards, HEAT, CAUGHT, clockLabel, rowClock } from '../src/run/economy.js';
import { ITEM_BY_ID } from '../src/content/items/index.js';
import { playRun } from '../tools/sim/run-bot.js';
import { BOUNTY_PAY } from '../src/content/bounties.js';
import { createFreePlay } from '../src/play/freeplay.js';

function memoryStorage() {
  const data = new Map();
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, String(v)), removeItem: (k) => data.delete(k) };
}

/** A run on the floor, Offer taken. */
function onFloor(seed = 'TEST-1', opts = {}, storage = null) {
  const run = createRun(storage);
  run.start(seed, { games: GAMES, twists: {}, ...opts });
  run.lightCandle();
  run.takeOffer(run.state.offers.find((o) => o !== 'wheel_remembers') ?? run.state.offers[0]);
  run.state.bankroll = 10000;
  run.state.run.heat = 0;
  run.state.markers = 0;
  run.toFloor();
  return run;
}

/** Put the run on the map just below a node of a type, then enter it. */
function enterType(run, type, { game, minRow = 2 } = {}) {
  const S = run.state;
  const nodes = Object.values(S.map.nodes);
  const target = nodes.find((n) => n.type === type && (!game || n.game === game) && n.row >= minRow);
  if (!target) return null;
  const parent = nodes.find((n) => n.next.includes(target.id));
  S.at = parent?.id ?? null;
  S.screen = 'map';
  S.node = null;
  run.enter(target.id);
  return target;
}

/** Finish one more node (in and out of the Bar), as a Turn Back requires before the next Scram. */
function passNode(run) {
  enterType(run, 'bar');
  run.leaveNode();
  expect(run.state.screen).toBe('map');
}

/** Play the current table session to the end with flat minimum bets. */
function playOut(run) {
  const s = run.state.session;
  const game = s.game;
  let r;
  do {
    const ses = run.state.session;
    const legal = ENGINES[game].legalActions(ses).filter((a) => a.type !== 'colorUp');
    let action;
    if (game === 'blackjack') action = ses.phase === 'bet' ? { type: 'bet', amount: ses.minimum } : ses.phase === 'insurance' ? { type: 'decline' } : { type: 'stand' };
    else if (game === 'roulette') action = { type: 'spin', bets: [{ id: 'red', amount: ses.minimum }] };
    else action = ses.phase === 'adjust' ? { type: 'collect' } : legal.find((a) => a.type === 'pull' && !a.hold);
    r = run.ctl.act(game, action);
  } while (!r.over);
  return r.summary;
}

describe('act map', () => {
  const maps = Array.from({ length: 150 }, (_, i) => generateMap(createRng(`MAP-${i}`).stream('map')));

  it('has fixed rows: tables first, the Booth on row 5, the Bar on row 10, then the boss', () => {
    for (const m of maps) {
      for (const n of Object.values(m.nodes)) {
        if (n.row === 1) expect(n.type).toBe('table');
        if (n.row === 5) expect(n.type).toBe('booth');
        if (n.row === ROWS) expect(n.type).toBe('bar');
        if (n.row === ROWS) expect(n.next).toEqual([m.boss]);
      }
      expect(m.nodes[m.boss].type).toBe('boss');
    }
  });

  it('keeps the constraints: 4+ tables per path, each game its minimum, no High Roller before row 4', () => {
    for (const m of maps) {
      expect(minTablesOnPaths(m)).toBeGreaterThanOrEqual(4);
      const tables = Object.values(m.nodes).filter(isTable);
      for (const g of GAMES) expect(tables.filter((n) => n.game === g).length).toBeGreaterThanOrEqual(GAME_MIN[g]);
      for (const n of Object.values(m.nodes)) if (n.type === 'highroller') expect(n.row).toBeGreaterThanOrEqual(4);
    }
  });

  it('never repeats a Bar, Shop or Booth back to back, and siblings differ outside the fixed rows', () => {
    for (const m of maps) {
      for (const n of Object.values(m.nodes)) {
        const kids = n.next.map((id) => m.nodes[id]);
        if (['bar', 'shop', 'booth'].includes(n.type)) for (const k of kids) expect(k.type).not.toBe(n.type);
        for (let i = 0; i < kids.length; i++) {
          for (let j = i + 1; j < kids.length; j++) {
            const a = kids[i];
            const b = kids[j];
            if (a.type === b.type && a.row !== 5 && a.row !== ROWS) expect(isTable(a) && a.game !== b.game).toBe(true);
          }
        }
      }
    }
  });

  it('has no crossing edges and offers 1–3 choices per node', () => {
    for (const m of maps) {
      const edges = [];
      for (const n of Object.values(m.nodes)) {
        if (n.type !== 'boss' && n.row < ROWS) {
          expect(n.next.length).toBeGreaterThanOrEqual(1);
          expect(n.next.length).toBeLessThanOrEqual(3);
          for (const c of n.next) edges.push([n.row, n.col, m.nodes[c].col]);
        }
      }
      for (const [r, a, b] of edges) {
        for (const [r2, c, d] of edges) if (r === r2) expect((a < c && b > d) || (a > c && b < d)).toBe(false);
      }
      expect(m.start.length).toBeGreaterThanOrEqual(2);
    }
  });

  it('gives every table a quirk of its game and every regular table a bounty', () => {
    for (const m of maps) {
      for (const n of Object.values(m.nodes).filter(isTable)) {
        expect(n.quirk.id).toBeTruthy();
        if (n.type === 'table') expect(n.bounty).toBeTruthy();
        if (n.game === 'slots') expect(n.bank).toHaveLength(BANK.size);
      }
    }
  });

  it('is the same map for the same seed', () => {
    const a = generateMap(createRng('SAME').stream('map'));
    const b = generateMap(createRng('SAME').stream('map'));
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });
});

describe('economy', () => {
  it('sets Act 1 minimums by row, slots at 25%, High Roller ×3, the boss at 10% of bankroll', () => {
    expect(nodeMinimum({ type: 'table', row: 2, game: 'blackjack' })).toBe(100);
    expect(nodeMinimum({ type: 'table', row: 5, game: 'roulette' })).toBe(250);
    expect(nodeMinimum({ type: 'table', row: 8, game: 'slots' })).toBe(125);
    expect(nodeMinimum({ type: 'highroller', row: 4, game: 'blackjack' })).toBe(750);
    expect(nodeMinimum({ type: 'boss', row: 11 }, 8000)).toBe(1000);
    expect(nodeMinimum({ type: 'boss', row: 11 }, 42000)).toBe(4200);
  });

  it('rates comps by action against the minimum', () => {
    expect(compTier(499, 100)).toBe(0);
    expect(compTier(500, 100)).toBe(1);
    expect(compTier(1500, 100)).toBe(2);
    expect(compTier(3500, 100)).toBe(3);
  });

  it('rolls the right number of reward options, without duplicates or owned items', () => {
    const stream = createRng('R').stream('rewards');
    for (let tier = 0; tier < 4; tier++) {
      for (let i = 0; i < 50; i++) {
        const opts = rollRewards(stream, { game: 'blackjack', tier, minimum: 100, owned: new Set(['peek']) });
        expect(opts.length).toBe([2, 3, 3, 4][tier]);
        const ids = opts.filter((o) => o.kind === 'item').map((o) => o.id);
        expect(new Set(ids).size).toBe(ids.length);
        expect(ids).not.toContain('peek');
        for (const id of ids) expect(['blackjack', 'any']).toContain(ITEM_BY_ID[id].game);
      }
    }
  });

  it('runs the clock from 8 PM to the boss at 11 PM', () => {
    expect(clockLabel(rowClock(1))).toBe('8:00 PM');
    expect(clockLabel(rowClock(10))).toBe('10:42 PM');
    expect(clockLabel(rowClock(11))).toBe('11:00 PM');
    expect(clockLabel(-15)).toBe('7:45 PM');
  });
});

describe('run: start', () => {
  it('starts at the shrine with a generated sucker and three different offers', () => {
    const run = createRun(null);
    run.start('START-1');
    const S = run.state;
    expect(S.screen).toBe('shrine');
    expect(S.sucker.name).toMatch(/ /);
    expect(new Set(S.offers).size).toBe(3);
    expect(S.bankroll).toBe(10000);
  });

  it('applies an Offer, then draws the map', () => {
    const run = createRun(null);
    run.start('START-2');
    run.lightCandle();
    expect(() => run.toFloor()).toThrow();
    S_offer(run, 'trust_me');
    expect(run.state.bankroll).toBeGreaterThanOrEqual(5000);
    expect(run.state.bankroll).toBeLessThanOrEqual(20000);
    run.toFloor();
    expect(run.state.screen).toBe('map');
    expect(run.choices().length).toBeGreaterThanOrEqual(2);
  });

  it('The Wheel Remembers puts two Magnets on the chosen number', () => {
    const run = createRun(null);
    run.start('START-3');
    run.lightCandle();
    S_offer(run, 'wheel_remembers', 23);
    expect(run.state.items[0]).toMatchObject({ id: 'magnet', params: { pocket: 23, level: 2 } });
  });
});

/** Force an offer into the draw (tests only). */
function S_offer(run, id, choice) {
  run.state.offers = [id, ...run.state.offers.filter((o) => o !== id)].slice(0, 3);
  return run.takeOffer(id, choice);
}

describe('run: tables', () => {
  it('charges the seat fee, uses the row minimum and the session caps', () => {
    const run = onFloor('TABLE-1');
    const c = run.choices()[0];
    const before = run.state.bankroll;
    run.enter(c.id);
    const s = run.state.session;
    expect(run.state.screen).toBe('table');
    expect(s.minimum).toBe(nodeMinimum(c.node));
    expect(run.state.bankroll).toBe(before - c.fee);
    expect(s.minRounds).toBe(c.node.game === 'slots' ? 5 : 3);
    expect(s.rounds).toBe({ blackjack: 6, roulette: 5, slots: 10 }[c.node.game]);
  });

  it('makes you play the seat rounds before you color up', () => {
    const run = onFloor('TABLE-2');
    enterType(run, 'table', { game: 'roulette', minRow: 1 });
    expect(() => run.ctl.leave('roulette')).toThrow(/color up/);
    for (let i = 0; i < 4; i++) run.ctl.act('roulette', { type: 'spin', bets: [{ id: 'red', amount: run.state.session.minimum }] });
    const summary = run.ctl.leave('roulette');
    expect(summary.rounds).toBe(4);
  });

  it('pays comps as a reward pick after the session', () => {
    const run = onFloor('TABLE-3');
    enterType(run, 'table', { game: 'blackjack', minRow: 1 });
    const summary = playOut(run);
    expect(summary.rating).toBeDefined();
    run.collect();
    expect(run.state.screen).toBe('reward');
    const n = run.state.node;
    expect(n.rewards.length).toBe([2, 3, 3, 4][n.result.tier]);
    const cash = n.rewards.findIndex((o) => o.kind === 'cash');
    const before = run.state.bankroll;
    if (cash >= 0) {
      run.takeReward(cash);
      expect(run.state.bankroll).toBe(before + n.rewards[cash].amount);
    } else {
      const count = run.state.items.length;
      run.takeReward(0);
      expect(run.state.items.length).toBe(count + 1);
    }
    expect(run.state.screen).toBe('map');
    expect(run.state.done).toContain(n.id);
  });

  it('lets slot banks switch machines only before the first pull', () => {
    const run = onFloor('TABLE-4');
    const node = enterType(run, 'table', { game: 'slots', minRow: 1 });
    const other = node.bank[1].machine;
    run.ctl.switchMachine(other);
    expect(run.state.session.machine).toBe(other);
    expect(run.ctl.cabinet()).toBe(1);
    run.ctl.act('slots', { type: 'pull', lineBet: run.state.session.unit });
    if (run.state.session.phase === 'adjust') run.ctl.act('slots', { type: 'collect' });
    expect(() => run.ctl.switchMachine(node.bank[0].machine)).toThrow();
  });

  it('adds Heat for a bet jump at blackjack', () => {
    const run = onFloor('TABLE-5');
    enterType(run, 'table', { game: 'blackjack', minRow: 1 });
    const act = (a) => run.ctl.act('blackjack', a);
    const finishHand = () => {
      while (run.state.session && run.state.session.phase !== 'bet' && run.state.session.phase !== 'over') {
        act(run.state.session.phase === 'insurance' ? { type: 'decline' } : { type: 'stand' });
      }
    };
    const min = run.state.session.minimum;
    act({ type: 'bet', amount: min });
    finishHand();
    const heat = run.state.run.heat;
    const r = act({ type: 'bet', amount: min * 10 });
    expect(run.state.run.heat).toBeGreaterThanOrEqual(heat + 2);
    expect(r.log.some((e) => e.source === 'Bet jump')).toBe(true);
  });

  it('pays a met bounty at the end of the session', () => {
    const run = onFloor('TABLE-6');
    enterType(run, 'table', { game: 'roulette', minRow: 1 });
    run.state.node.bounty = { id: 'rl_straight', met: true, track: {} };
    const summary = playOut(run);
    expect(summary.bounty).toBe(BOUNTY_PAY * run.state.node.minimum);
  });
});

describe('run: Heat and the Back Office', () => {
  it('sends you to the Back Office when Heat hits 100 after a round', () => {
    const run = onFloor('HEAT-1');
    run.state.items.push({ id: 'magnet', params: { pocket: 17, level: 1 }, state: {} });
    enterType(run, 'table', { game: 'roulette', minRow: 1 });
    run.state.run.heat = 99;
    run.state.node.minimum = 1; // any win counts as a big win (+3 Heat)
    let r;
    do r = run.ctl.act('roulette', { type: 'spin', bets: [{ id: 'red', amount: run.state.session.minimum }] });
    while (!r.over);
    expect(r.summary.office).toBe(true);
    run.collect();
    expect(run.state.screen).toBe('office');
    expect(run.state.office.returnTo).toBe('reward');
  });

  /** Into the Back Office from the Bar, with a Magnet, a Velvet Glove and a Rabbit's Foot, then lose to Carmine. */
  function loseToCarmine(seed) {
    const run = onFloor(seed);
    run.state.items.push(
      { id: 'magnet', params: { pocket: 17, level: 1 }, state: {} },
      { id: 'rabbits_foot', state: {} },
      { id: 'velvet_glove', state: {} },
    );
    run.state.run.heat = 100;
    run.state.drinks = [];
    run.state.screen = 'bar';
    run.state.node = { id: Object.keys(run.state.map.nodes)[0], type: 'bar', drinks: [], stan: [], tuned: false, trimmed: false };
    run.leaveNode();
    expect(run.state.screen).toBe('office');
    const s = run.state.office.session;
    s.rules.losses = 1; // one lost hand ends it
    while (s.phase !== 'over') run.officeAct({ type: 'play' });
    return run;
  }

  it('Heat drops to 40 after Carmine, win or lose', () => {
    const run = onFloor('HEAT-2');
    run.state.run.heat = 100;
    run.state.screen = 'bar';
    run.state.node = { id: Object.keys(run.state.map.nodes)[0], type: 'bar', drinks: [], stan: [], tuned: false, trimmed: false };
    run.leaveNode();
    const s = run.state.office.session;
    while (s.phase !== 'over') run.officeAct({ type: 'play' });
    expect(run.state.run.heat).toBe(HEAT.afterOffice);
    expect(run.state.bankroll).toBe(s.bankroll);
    // No Cheat items: nothing more to give.
    expect(run.state.office.penalty).toBe(null);
    run.leaveOffice();
    expect(run.state.screen).toBe('map');
  });

  it('an old save in the middle of In-Between with Carmine is dealt in at poker, score kept', () => {
    const mem = new Map();
    const storage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v), removeItem: (k) => mem.delete(k) };
    const run = onFloor('HEAT-OLD', {}, storage);
    run.state.run.heat = 100;
    run.state.screen = 'bar';
    run.state.node = { id: Object.keys(run.state.map.nodes)[0], type: 'bar', drinks: [], stan: [], tuned: false, trimmed: false };
    run.leaveNode();
    const old = JSON.parse(mem.get('havoc:run:v2'));
    old.office.session = { game: 'inbetween', bankroll: 8500, wins: 4, losses: 1, lost: 1500, phase: 'decide', pair: [] };
    mem.set('havoc:run:v2', JSON.stringify(old));
    const again = createRun(storage);
    const s = again.state.office.session;
    expect(s.game).toBe('threecard');
    expect([s.wins, s.losses, s.bankroll, s.lost]).toEqual([2, 1, 8500, 1500]);
    expect(again.officeOdds().overall).toBeGreaterThan(0);
    again.officeAct({ type: 'play' });
  });

  it('losing to Carmine costs one Cheat item of your choice', () => {
    for (let k = 0; ; k++) {
      const run = loseToCarmine(`HEAT-4-${k}`);
      if (run.state.office.session.won) continue;
      expect(() => run.leaveOffice()).toThrow(/Cheat item or a marker/);
      expect(() => run.officePay({ item: run.state.items.findIndex((e) => e.id === 'rabbits_foot') })).toThrow(/Cheat item/);
      run.officePay({ item: run.state.items.findIndex((e) => e.id === 'velvet_glove') });
      expect(run.state.items.map((e) => e.id)).toEqual(expect.arrayContaining(['magnet', 'rabbits_foot']));
      expect(run.owns('velvet_glove')).toBe(false);
      expect(run.state.office.taken).toEqual(['velvet_glove']);
      expect(run.state.markers).toBe(0);
      run.leaveOffice();
      break;
    }
  });

  it('or a marker for a quarter of the bankroll you walked in with', () => {
    for (let k = 0; ; k++) {
      const run = loseToCarmine(`HEAT-5-${k}`);
      if (run.state.office.session.won) continue;
      expect(run.state.office.penalty.marker).toBe(2500); // walked in with $10,000
      run.officePay({ marker: true });
      expect(run.state.markers).toBe(2500);
      expect(run.owns('magnet') && run.owns('velvet_glove')).toBe(true);
      expect(() => run.officePay({ marker: true })).toThrow(/isn't asking/);
      run.leaveOffice();
      break;
    }
  });

  it('drops Heat 2 per node moved', () => {
    const run = onFloor('HEAT-3');
    run.state.run.heat = 20;
    run.enter(run.choices()[0].id);
    expect(run.state.run.heat).toBe(18);
  });
});

describe('run: nodes', () => {
  it('Stan sells drinks, cools Heat, trims reels and tunes items', () => {
    const run = onFloor('BAR-1');
    run.state.items.push({ id: 'peek', state: {} });
    run.state.run.heat = 30;
    enterType(run, 'bar', { minRow: 2 });
    const n = run.state.node;
    run.barDrink(n.drinks[0]);
    expect(run.state.drinks).toEqual([n.drinks[0]]);
    run.coolOff();
    expect(run.state.run.heat).toBe(13); // −2 for the move, −15 at the bar
    run.trim('lemon');
    expect(run.state.trims).toEqual({ lemon: -1 });
    expect(() => run.trim('cherry')).toThrow();
    run.tuneUp(run.state.items.findIndex((e) => e.id === 'peek'));
    expect(run.state.items.find((e) => e.id === 'peek').up).toBe(1);
    run.leaveNode();
    expect(run.state.screen).toBe('map');
  });

  it('a tuned Move gets its charges twice', () => {
    const run = onFloor('BAR-2');
    run.state.items.push({ id: 'peek', state: {}, up: 1 });
    enterType(run, 'table', { game: 'blackjack', minRow: 1 });
    expect(run.state.session.charges.peek).toBe(4);
  });

  it('the Gift Shop sells, removes and rerolls', () => {
    const run = onFloor('SHOP-1');
    run.state.bankroll = 50000;
    if (!enterType(run, 'shop')) return;
    const st = run.state.node.stock;
    expect(st.items.length).toBe(6);
    expect(st.drinks.length).toBe(2);
    run.buyItem(0);
    expect(run.state.items.map((e) => e.id)).toContain(st.items[0].id);
    run.sellBack(0);
    expect(run.state.items.length).toBe(0);
    expect(run.removePrice()).toBe(750);
    run.reroll();
    expect(run.rerollPrice()).toBe(300);
  });

  it("Gaetano's Booth lends up to the credit line and clears Heat", () => {
    const run = onFloor('BOOTH-1');
    enterType(run, 'booth', { minRow: 5 });
    run.borrow(5000);
    run.borrow(5000);
    expect(() => run.borrow(1000)).toThrow(/credit/);
    expect(run.state.markers).toBe(10000);
    expect(run.netWorth()).toBe(run.state.bankroll - 10000);
    run.repay(2500);
    expect(run.state.markers).toBe(7500);
    run.state.run.heat = 60;
    run.clearHeat();
    expect(run.state.run.heat).toBe(0);
  });

  it('runs an encounter choice once', () => {
    const run = onFloor('EVENT-1');
    enterType(run, 'encounter');
    const text = run.choose(run.state.node.event === 'old_lady' ? 2 : run.state.node.event === 'lost_chip' ? 1 : 0);
    expect(typeof text).toBe('string');
    expect(() => run.choose(0)).toThrow();
    run.leaveNode();
  });

  it('forces a Security Sweep at Marked Heat', () => {
    const run = onFloor('EVENT-2');
    run.state.run.heat = 80;
    enterType(run, 'encounter');
    expect(run.state.node.event).toBe('security');
  });
});

describe('run: drinks', () => {
  it('Espresso adds two rounds, up to the cap', () => {
    const run = onFloor('DRINK-1');
    enterType(run, 'table', { game: 'roulette', minRow: 1 });
    run.state.session.rounds = 9; // two extensions reach the hard cap, even from an odd length
    run.state.drinks = ['espresso', 'espresso', 'espresso'];
    run.drink(0);
    run.drink(0);
    expect(run.state.session.rounds).toBe(12);
    expect(() => run.drink(0)).toThrow(/round limit/);
  });

  it('Whiskey Sour refunds the next losing bet', () => {
    const run = onFloor('DRINK-2');
    enterType(run, 'table', { game: 'roulette', minRow: 1 });
    run.state.drinks = ['whiskey_sour'];
    run.drink(0);
    let r;
    const amount = run.state.session.minimum;
    do r = run.ctl.act('roulette', { type: 'spin', bets: [{ id: 'red', amount }] });
    while (!r.log.some((e) => e.type === 'refund') && !r.over);
    expect(r.log.find((e) => e.type === 'refund')).toMatchObject({ amount, source: 'Whiskey Sour' });
    expect(run.state.effects.whiskey_sour).toBeUndefined();
  });

  it("can't be drunk mid-round, and a table drink needs a table", () => {
    const run = onFloor('DRINK-3');
    run.state.drinks = ['espresso', 'club_soda'];
    expect(() => run.drink(0)).toThrow(/table/);
    run.state.run.heat = 15;
    run.drink(1);
    expect(run.state.run.heat).toBe(5);
  });
});

describe("run: Sal's Walk Out", () => {
  it('opens Scram at the house price and resolves the attempt', () => {
    const run = onFloor('WALK-1');
    expect(run.canScram()).toBe(false);
    run.state.bankroll = 260000;
    expect(run.canScram()).toBe(true);
    run.scram();
    const w = run.state.walkout;
    expect(w.mood).toBe('annoyed');
    expect([w.need, w.limit, w.session.passesLeft]).toEqual([3, 2, 2]);
    while (run.state.screen === 'walkout') run.walkAct({ type: 'call' });
    expect(['scrammed', 'cutOff']).toContain(run.state.ending.id);
  });

  it('Turn Back costs 15 Heat and makes Sal one step worse', () => {
    const run = onFloor('WALK-2');
    run.state.bankroll = 260000;
    run.scram();
    run.turnBack();
    expect(run.state.run.heat).toBe(15);
    expect(run.state.screen).toBe('map');
    passNode(run);
    run.scram();
    expect(run.state.walkout.mood).toBe('sore');
  });

  it('a Turn Back locks Scram until another node is finished', () => {
    const run = onFloor('WALK-LOCK-1');
    run.state.bankroll = 260000;
    run.scram();
    run.turnBack();
    expect(run.scramLocked()).toBe(true);
    expect(run.canScram()).toBe(false);
    expect(() => run.scram()).toThrow(/turned back/);
    expect(() => run.scram({ takeHome: 260000 })).toThrow(/turned back/);
    expect(run.state.screen).toBe('map');
    expect(run.state.run.heat).toBe(15); // refused retries cost nothing extra
    passNode(run);
    expect(run.scramLocked()).toBe(false);
    expect(run.canScram()).toBe(true);
    run.scram();
    expect(run.state.walkout.phase).toBe('play');
  });

  it('Mirror Shades no longer allow back-to-back Turn Backs', () => {
    const run = onFloor('WALK-LOCK-2');
    run.state.bankroll = 260000;
    run.state.items.push({ id: 'mirror_shades', state: {} });
    run.scram();
    run.turnBack();
    expect(() => run.scram()).toThrow(/turned back/);
    expect(run.state.turnBacks).toBe(1);
  });

  it('cancelling the take-home choice is free and does not lock Scram', () => {
    const run = onFloor('WALK-LOCK-3');
    run.state.bankroll = 750000;
    run.scram();
    run.walkCancel();
    expect(run.scramLocked()).toBe(false);
    expect(run.state.turnBacks).toBe(0);
    run.scram();
    expect(run.state.walkout.phase).toBe('choose');
  });

  it('the lock survives a reload', () => {
    const storage = memoryStorage();
    const run = onFloor('WALK-LOCK-4', {}, storage);
    run.state.bankroll = 260000;
    run.scram();
    run.turnBack();
    const again = createRun(storage);
    expect(again.scramLocked()).toBe(true);
    expect(() => again.scram()).toThrow(/turned back/);
    passNode(again);
    again.scram();
    expect(again.state.walkout.mood).toBe('sore');
  });

  it('the lock carries past the rope into the next act until a node is finished', () => {
    const run = onFloor('WALK-LOCK-5');
    const S = run.state;
    S.bankroll = 1000000; // over the Act 2 rope and the house price
    S.node = null;
    S.screen = 'actEnd';
    expect(run.canScram()).toBe(true);
    run.scram();
    if (run.state.walkout.phase === 'choose') run.walkChoose(run.state.walkout.options[0].amount);
    run.turnBack();
    expect(run.state.screen).toBe('actEnd');
    expect(run.canScram()).toBe(false);
    run.rope();
    expect(run.state.run.act).toBe(2);
    expect(run.state.screen).toBe('map');
    expect(run.canScram()).toBe(false);
    expect(() => run.scram()).toThrow(/turned back/);
    passNode(run);
    expect(run.canScram()).toBe(true);
  });

  it('the House Key counts one win and is used up', () => {
    const run = onFloor('WALK-3');
    run.state.bankroll = 260000;
    run.state.items.push({ id: 'house_key', state: {} });
    run.scram();
    expect(run.state.walkout.wins).toBe(1);
    expect(run.owns('house_key')).toBe(false);
  });

  it("Sal's Pen starts the Walk Out one mood calmer, and offsets a Turn Back", () => {
    const run = onFloor('WALK-PEN');
    run.state.bankroll = 450000; // Sore without the pen
    run.state.items.push({ id: 'sals_pen', state: {} });
    run.scram();
    // Both amounts clamp to Annoyed, so only the larger one is offered: no choice to make.
    expect(run.state.walkout.mood).toBe('annoyed');
    expect(run.state.walkout.takeHome).toBe(450000);
    expect(run.state.walkout.pen).toBe(true);
    run.turnBack();
    passNode(run);
    run.scram();
    // The pen cancels the Turn Back: the plain bands come back, with a choice.
    expect(run.state.walkout.options.map((o) => [o.amount, o.mood.id])).toEqual([[375000, 'annoyed'], [450000, 'sore']]);
  });

  it('offers a take-home choice past the Annoyed band, and cancelling it is free', () => {
    const run = onFloor('WALK-5');
    run.state.bankroll = 750000;
    run.scram();
    const w = run.state.walkout;
    expect(w.phase).toBe('choose');
    expect(w.options.map((o) => [o.amount, o.mood.id])).toEqual([[375000, 'annoyed'], [500000, 'sore'], [750000, 'furious']]);
    const odds = run.walkOdds();
    expect(odds.options[0]).toBeGreaterThan(odds.options[2]);
    run.walkCancel();
    expect(run.state.screen).toBe('map');
    expect(run.state.run.heat).toBe(0);
  });

  it('leaves the rest behind only on the way out, with the milestones above it', () => {
    const run = onFloor('WALK-6');
    run.state.bankroll = 750000;
    run.scram();
    run.walkChoose(375000);
    const w = run.state.walkout;
    expect(w.mood).toBe('annoyed');
    expect(w.leave).toBe(375000);
    expect(run.state.milestones.map((m) => m.id)).toContain('x2');
    w.limit = 99; // never cut off: keep playing until out
    w.session.rules.losses = 99;
    while (run.state.screen === 'walkout') run.walkAct({ type: 'callOutside' });
    const e = run.state.ending;
    expect(e.id).toBe('scrammed');
    expect(e.netWorth).toBe(375000);
    expect(e.leftBehind).toBe(375000);
    expect(e.milestones.find((m) => m.id === 'x2').awarded).toBe(false);
  });

  it('a Turn Back after choosing keeps every dollar', () => {
    const run = onFloor('WALK-7');
    run.state.bankroll = 750000;
    run.scram({ takeHome: 375000 });
    run.turnBack();
    expect(run.netWorth()).toBe(750000);
    passNode(run);
    expect(() => run.scram({ takeHome: 200000 })).toThrow(/Take home/);
  });

  it("Sal deals In-Between: calls count, Passes skip a pair, and the odds come from the solver", () => {
    const run = onFloor('WALK-8');
    run.state.bankroll = 260000;
    run.scram();
    const w = run.state.walkout;
    const pair = w.session.pair;
    const odds = run.walkOdds();
    expect(odds.between + odds.outside).toBeLessThanOrEqual(1);
    expect(odds.overall).toBeGreaterThan(0.6);
    expect(odds.advice).toBe(null); // no Strategy Card
    run.walkAct({ type: 'pass' });
    expect(w.session.passesLeft).toBe(1);
    expect(w.session.pair).not.toBe(pair);
    expect(w.history).toHaveLength(0);
    const r = run.walkAct({ type: 'call' });
    expect(['win', 'loss']).toContain(r.result);
    expect(w.wins + w.losses).toBe(1);
  });

  it("exit items: Stan's Medal adds a Pass, Peek with Card Mechanic brings a Peek, the Strategy Card advises", () => {
    const run = onFloor('WALK-10');
    run.state.bankroll = 260000;
    run.state.items.push({ id: 'stans_medal', state: {} }, { id: 'peek', state: {} }, { id: 'card_mechanic', state: {} }, { id: 'strategy_card', state: {} });
    run.scram();
    const s = run.state.walkout.session;
    expect([s.passesLeft, s.peeksLeft]).toEqual([3, 1]);
    expect(run.walkOdds().advice).toBeTruthy();
    run.walkAct({ type: 'peek' });
    expect(s.peeked).toBeTruthy();
    expect(() => run.turnBack()).toThrow(/peeked/);
    const odds = run.walkOdds();
    expect([odds.between, odds.outside]).toContain(odds.between + odds.outside); // one of them is certain or both are 0
    const next = s.peeked;
    const r = run.walkAct({ type: odds.outside === 1 ? 'callOutside' : odds.between === 1 ? 'call' : 'pass' });
    if (r.result) expect(r.result).toBe('win');
    expect(run.state.walkout?.history.at(-1)?.third ?? next).toEqual(next);
  });

  it('Peek alone brings no Peek to the door', () => {
    const run = onFloor('WALK-11');
    run.state.bankroll = 260000;
    run.state.items.push({ id: 'peek', state: {} });
    run.scram();
    expect(run.state.walkout.session.peeksLeft).toBe(0);
  });

  it('a Walk Out survives a reload, and an old save gets Sal dealing at the same score', () => {
    const mem = new Map();
    const storage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v), removeItem: (k) => mem.delete(k) };
    const run = onFloor('WALK-9', {}, storage);
    run.state.bankroll = 260000;
    run.scram();
    run.walkAct({ type: 'call' });
    const again = createRun(storage);
    expect(again.state.walkout.session.pair).toEqual(run.state.walkout.session.pair);
    // A save from before In-Between: a blackjack round at the door, one win in.
    const old = JSON.parse(mem.get('havoc:run:v2'));
    Object.assign(old.walkout, { wins: 1, losses: 0, game: 'blackjack', session: { game: 'blackjack', phase: 'over' } });
    mem.set('havoc:run:v2', JSON.stringify(old));
    const upgraded = createRun(storage);
    expect(upgraded.state.walkout.session.game).toBe('inbetween');
    expect(upgraded.state.walkout.session.wins).toBe(1);
    expect(['win', 'loss']).toContain(upgraded.walkAct({ type: 'call' }).result);
  });
});

describe('run: losing and the end of the act', () => {
  it('offers a marker when you can afford nothing ahead, then busts you', () => {
    const run = onFloor('BUST-1');
    run.state.bankroll = 10; // the cheapest seat in row 1 is a $25 slot bank plus its $25 fee
    const st = run.stuck();
    expect(st.lend).toBeGreaterThan(0);
    run.state.markers = run.state.credit;
    expect(run.stuck()).toEqual({ busted: true });
    run.end('busted');
    expect(run.state.screen).toBe('end');
    expect(run.active()).toBe(false);
  });

  it('Sal plays eight hands with his rules, and the rope follows', () => {
    const run = onFloor('BOSS-1');
    run.state.bankroll = 20000;
    enterType(run, 'boss', { minRow: 11 });
    const s = run.state.session;
    expect(s.minimum).toBe(2000); // 10% of the bankroll, at least $1,000
    expect(s.rules.hitSoft17).toBe(true);
    expect(s.minRounds).toBe(8);
    expect(run.state.bankroll).toBe(20000); // no seat fee
    const summary = playOut(run);
    expect(summary.boss).toBe(true);
    run.collect();
    run.takeReward(null);
    if (run.state.node?.stage === 'boss') run.takeReward(0);
    expect(run.state.screen).toBe('actEnd');
    run.state.bankroll = 30000; // the rope into Act 2 is 8% of $250k
    run.rope();
    expect(run.state.run.act).toBe(2);
    expect(run.state.screen).toBe('map');
  });
});

describe('run: save and resume', () => {
  it('resumes mid-session and plays on exactly as if never closed', () => {
    const storage = memoryStorage();
    const a = onFloor('SAVE-1', {}, storage);
    enterType(a, 'table', { game: 'blackjack', minRow: 1 });
    const min = a.state.session.minimum;
    a.ctl.act('blackjack', { type: 'bet', amount: min });
    const snapshot = storage.getItem('havoc:run:v2');

    const b = createRun(storage);
    expect(b.state.screen).toBe('table');
    expect(b.state.session.hands.length).toBe(1);

    const c = createRun({ getItem: () => snapshot, setItem: () => {}, removeItem: () => {} });
    const play = (run) => {
      const out = [];
      for (let i = 0; i < 6 && run.state.session; i++) {
        const s = run.state.session;
        const action = s.phase === 'bet' ? { type: 'bet', amount: min } : s.phase === 'insurance' ? { type: 'decline' } : { type: 'hit' };
        out.push(JSON.stringify(run.ctl.act('blackjack', action).events));
      }
      return out;
    };
    expect(play(b)).toEqual(play(c));
  });

  it('abandons a night', () => {
    const storage = memoryStorage();
    const run = onFloor('SAVE-2', {}, storage);
    run.abandon();
    expect(createRun(storage).state).toBeNull();
  });
});

describe('run: whole nights', () => {
  it('bots play full nights to an ending without errors', () => {
    for (const style of ['random', 'casual', 'skilled', 'bold']) {
      for (let i = 0; i < 5; i++) {
        const r = playRun(`NIGHT-${style}-${i}`, { style });
        expect(['rope', 'busted', 'scrammed', 'cutOff', 'dawnWin', 'dawnShort', 'collected']).toContain(r.ending);
        expect(r.won).toBe(['scrammed', 'dawnWin'].includes(r.ending));
      }
    }
  });

  it('bots play the tutorial to an ending', () => {
    for (const style of ['random', 'casual', 'skilled']) {
      expect(['scrammed', 'cutOff', 'short', 'busted']).toContain(playRun('FRANKIE-12', { style, tutorial: true }).ending);
    }
  });
});

describe('live table decisions', () => {
  function table(game, items = [], storage = null) {
    const r = onFloor('TABLE-2', {}, storage);
    r.state.items = items.map((id) => ({ id, state: {} }));
    const node = enterType(r, 'table', { game, minRow: 1 });
    expect(node).toBeTruthy();
    r.state.node.bounty = null;
    return r;
  }

  it('locks the paid layout through reload and settles only the bumped pocket once', () => {
    const storage = memoryStorage();
    const run = table('roulette', [], storage);
    const s = run.state.session;
    const bets = [{ id: 'red', amount: s.minimum }];
    const cash = s.bankroll;
    const { events } = run.ctl.act('roulette', { type: 'spin', bets, review: true });
    expect(events[0].type).toBe('land');
    expect(s.roundsPlayed).toBe(0);
    expect(s.bankroll).toBe(cash - s.minimum);
    expect(() => run.ctl.leave('roulette')).toThrow(/round/);
    expect(() => run.ctl.act('roulette', { type: 'spin', bets })).toThrow(/pending/);
    const restored = createRun(storage);
    const t = restored.state.session;
    const bump = () => restored.ctl.act('roulette', { type: 'bump' });
    const [final] = bump().events;
    expect(ENGINES.roulette.wheelNeighbors(s, events[0].pocket, 2)).toContain(final.pocket);
    expect(t.history).toEqual([final.pocket]);
    expect(t.action).toBe(s.minimum);
    expect(t.bankroll).toBe(cash + final.net);
    expect(restored.state.run.heat).toBe(18);
    expect(() => bump()).toThrow();
    restored.ctl.act('roulette', { type: 'spin', bets, review: true });
    expect(t.roundsPlayed).toBe(2);
  });

  it('bumps to the same pocket or a neighbor with 60/10/10/10/10 odds, rescuing red or black at most a third of the time', () => {
    const s = table('roulette').state.session;
    const { BUMP_ODDS, BET_BY_ID, wheelNeighbors, apply } = ENGINES.roulette;
    expect(BUMP_ODDS).toEqual([60, 10, 10, 10, 10]);
    let typical = 0;
    for (const { pocket } of s.wheel) {
      const options = [pocket, ...wheelNeighbors(s, pocket, 2)];
      expect(new Set(options).size).toBe(5);
      for (const color of ['red', 'black']) {
        const numbers = BET_BY_ID[color].numbers;
        if (numbers.includes(pocket)) continue;
        const rescue = options.reduce((t, p, i) => t + (numbers.includes(p) ? BUMP_ODDS[i] : 0), 0);
        expect(rescue).toBeLessThanOrEqual(40);
        if (rescue === 20) typical++;
      }
      for (const [k, option] of options.entries()) {
        const t = structuredClone(s);
        t.phase = 'review';
        t.pendingSpin = { start: t.bankroll + t.minimum, pocket };
        t.lastBets = [{ id: 'black', amount: t.minimum }];
        const rng = { stream: () => ({ weighted: (w) => { expect(w).toEqual(BUMP_ODDS); return k; } }) };
        expect(apply(t, { type: 'bump' }, { rng })[0].pocket).toBe(option);
      }
    }
    // Away from the green pockets, neighbors alternate colors: next door rescues, two over doesn't.
    expect(typical).toBeGreaterThan(30);
  });

  it('can get you pulled aside below 100 Heat, more likely the hotter you are', () => {
    const r = table('slots');
    const s = r.state.session;
    r.state.run.heat = 0;
    expect(r.ctl.catchChance('kick')).toBe(0);
    r.state.run.heat = 50;
    expect(r.ctl.catchChance('kick')).toBeCloseTo((58 - CAUGHT.from) * CAUGHT.perPoint);
    r.state.run.heat = 90;
    expect(r.ctl.catchChance('kick')).toBeCloseTo((98 - CAUGHT.from) * CAUGHT.perPoint);
    r.state.run.heat = 30;
    const per = CAUGHT.perPoint;
    CAUGHT.perPoint = 1; // certain
    try {
      r.ctl.act('slots', { type: 'pull', lineBet: s.unit, review: true });
      const kicked = r.ctl.act('slots', { type: 'kick' });
      expect(kicked.log.some((e) => e.source === 'Caught')).toBe(true);
      expect(kicked.over).toBe(false); // the pull still waits for Collect
      const done = r.ctl.act('slots', { type: 'collect' });
      expect(done.over).toBe(true);
      expect(done.summary.office).toBe(true);
    } finally {
      CAUGHT.perPoint = per;
    }
    r.collect();
    expect(r.state.screen).toBe('office');
    expect(r.state.office.caught).toBe(true);
    expect(r.state.run.caught).toBe(false);
    const o = r.state.office.session;
    while (o.phase !== 'over') r.officeAct({ type: 'play' });
    expect(r.state.run.heat).toBe(38); // pulled aside below 40: Carmine adds no Heat
  });

  it('takes back the table winnings, bounty and comps when you are caught', () => {
    const r = table('blackjack');
    const s = r.state.session;
    const n = r.state.node;
    n.bounty = { id: 'bj_streak', track: {}, met: true };
    const start = r.state.bankroll;
    s.shoe.splice(s.pos, 5, ...['10', '7', '10', '10', '5'].map((rank) => ({ rank, suit: 'C' })));
    r.state.run.heat = 30;
    const per = CAUGHT.perPoint;
    CAUGHT.perPoint = 1;
    let done;
    try {
      r.ctl.act('blackjack', { type: 'bet', amount: s.minimum * 5 });
      r.ctl.act('blackjack', { type: 'peek' });
      done = r.ctl.act('blackjack', { type: 'stand' });
    } finally {
      CAUGHT.perPoint = per;
    }
    expect(done.over).toBe(true);
    expect(s.net).toBe(s.minimum * 5);
    const fine = Math.floor(start * CAUGHT.fine / 10) * 10;
    expect(done.summary).toMatchObject({ caught: true, office: true, confiscated: s.minimum * 5, fine, bounty: 0, tier: 0 });
    expect(r.state.bankroll).toBe(start - fine);
  });

  it('never rolls a catch for free Peek charges', () => {
    const r = table('blackjack', ['peek']);
    r.state.run.heat = 90;
    expect(r.ctl.catchChance('peek')).toBe(0);
  });

  it('keeps a pocket for free and tracks actual comp, bounty, fee, rope and item dollars', () => {
    const r = table('roulette', ['whale_watch', 'sals_pen']);
    const { session: s, node: n } = r.state;
    n.bounty = { id: 'rl_dozen', track: {}, met: false };
    s.bias = null; // the croupier's habit would add weight elsewhere
    for (const p of s.wheel) p.weight = p.pocket === 1 ? 1 : 0;
    const start = r.ctl.tableProgress();
    expect(start.profit).toBe(-n.fee);
    expect(start.left).toBe(Math.ceil(5 * s.minimum / 1.5));
    for (let i = 1; i <= 3; i++) {
      r.ctl.act('roulette', { type: 'spin', bets: [{ id: 'dozen:1', amount: s.minimum }], review: true });
      r.ctl.act('roulette', { type: 'keep' });
      if (i === 1) expect(r.ctl.tableProgress().count).toBe('1/2');
    }
    const live = r.ctl.tableProgress();
    expect(live.met).toBe(true);
    expect(live.profit).toBe(s.net + 3 * s.minimum - n.fee);
    expect(live.gap).toBe(start.gap - s.net - 3 * s.minimum);
    expect(r.state.run.heat).toBe(0);
    const result = r.ctl.leave('roulette');
    expect(result.rating).toBe(live.rating);
    expect(result.credits["Sal's Pen"]).toBe(3 * s.minimum * 0.2);
  });

  it('kicks repeatedly without using Nudges, changing the stake or letting the player change machine', () => {
    const r = table('slots', ['nudge']);
    const s = r.state.session;
    const act = (type) => r.ctl.act('slots', { type, lineBet: s.unit, review: true });
    act('pull');
    expect(r.ctl.canSwitch()).toBe(false);
    expect(() => r.ctl.switchMachine(r.ctl.machines()[0])).toThrow(/first pull/);
    const before = s.bankroll;
    for (let i = 1; i <= 4; i++) {
      const stops = s.stops.slice();
      const [e] = act('kick').events;
      const moved = stops.filter((v, j) => v !== s.stops[j]);
      expect([1, 2]).toContain(moved.length);
      expect(moved.length).toBe(e.moves.length);
      for (const { reel, dir } of e.moves) {
        expect(Math.abs(dir)).toBe(1);
        const len = s.reels[reel].length;
        expect(s.stops[reel]).toBe((stops[reel] + dir + len) % len);
      }
      expect(s.charges.nudge).toBe(1);
      expect(s.bankroll).toBe(before);
      expect(r.state.run.heat).toBe(8 * i);
    }
    act('collect');
    expect(s.roundsPlayed).toBe(1);
    expect(() => act('kick')).toThrow();
  });

  it('cannot farm kicks at the Heat cap and can still collect', () => {
    const r = table('slots', ['mirror_shades']);
    const s = r.state.session;
    r.ctl.act('slots', { type: 'pull', lineBet: s.unit, review: true });
    r.state.run.heat = 66;
    r.ctl.act('slots', { type: 'kick' });
    expect(r.state.run.heat).toBe(74);
    expect(() => r.ctl.act('slots', { type: 'kick' })).toThrow(/Heat/);
    // Heat that the clamp would discard doesn't buy a cheat: 73 + 8 won't fit under 74.
    r.state.run.heat = 73;
    expect(r.ctl.canCheat('kick')).toBe(false);
    expect(() => r.ctl.act('slots', { type: 'kick' })).toThrow(/Heat/);
    r.ctl.act('slots', { type: 'collect' });
    expect(s.roundsPlayed).toBe(1);
  });

  it('spends free Peek charges first and replaces only the last card once per round', () => {
    for (const items of [[], ['peek']]) {
      const r = table('blackjack', items);
      const s = r.state.session;
      s.shoe.splice(s.pos, 5, ...['10', '7', '5', '10', '8'].map((rank) => ({ rank, suit: 'H' })));
      const act = (type) => r.ctl.act('blackjack', { type, amount: s.minimum });
      act('bet');
      act('peek');
      expect(r.state.run.heat).toBe(items.length ? 0 : 5);
      expect(s.charges.peek).toBe(items.length ? 1 : 0);
      act('sleight');
      expect(s.hands[0].cards.map((c) => c.rank)).toEqual(['10', '8']);
      expect(r.state.run.heat).toBe(items.length ? 15 : 20);
      expect(() => act('sleight')).toThrow();
    }
  });

  it('never turns a sleight into a natural: a two-card 21 pays even money', () => {
    const r = table('blackjack');
    const s = r.state.session;
    s.shoe.splice(s.pos, 6, ...['10', '7', '5', '9', 'A', '10'].map((rank) => ({ rank, suit: 'S' })));
    r.ctl.act('blackjack', { type: 'bet', amount: s.minimum });
    r.ctl.act('blackjack', { type: 'sleight' });
    expect(s.hands[0].cards.map((c) => c.rank)).toEqual(['10', 'A']);
    expect(s.phase).toBe('bet');
    expect(s.net).toBe(s.minimum);
  });

  it('halves cheat Heat with Pit Pass and shows the halved cost', () => {
    const r = table('slots', ['pit_pass']);
    const s = r.state.session;
    expect(r.ctl.heatCost('kick')).toBe(4);
    r.ctl.act('slots', { type: 'pull', lineBet: s.unit, review: true });
    r.ctl.act('slots', { type: 'kick' });
    expect(r.state.run.heat).toBe(4);
  });

  it('lets the last bump reach the Back Office, after the spin settles', () => {
    const r = table('roulette');
    const s = r.state.session;
    r.state.run.heat = 95;
    expect(r.ctl.canCheat('bump')).toBe(true);
    const first = r.ctl.act('roulette', { type: 'spin', bets: [{ id: 'red', amount: s.minimum }], review: true });
    expect(first.over).toBe(false);
    const res = r.ctl.act('roulette', { type: 'bump' });
    expect(res.events.some((e) => e.type === 'spin')).toBe(true);
    expect(res.over).toBe(true);
    expect(res.summary.office).toBe(true);
    expect(r.ctl.canCheat('peek')).toBe(false);
  });

  it('keeps cheats out of the tutorial and Free Play', () => {
    const run = createRun(null);
    run.startTutorial();
    run.enter(run.choices().filter((c) => c.ok)[0].id);
    expect(run.state.session.cheats).toBe(false);
    expect(run.ctl.canCheat('peek')).toBe(false);
    expect(run.state.session.rounds).toBe(ENGINES.blackjack.SESSION_DEFAULTS.rounds);

    const fp = createFreePlay(null);
    const bj = fp.sit('blackjack');
    fp.act('blackjack', { type: 'bet', amount: bj.minimum });
    expect(ENGINES.blackjack.legalActions(bj).map((a) => a.type)).not.toContain('sleight');
    const fp2 = createFreePlay(null);
    const rl = fp2.sit('roulette');
    const { events } = fp2.act('roulette', { type: 'spin', bets: [{ id: 'red', amount: rl.minimum }], review: true });
    expect(events.some((e) => e.type === 'spin')).toBe(true);
    expect(rl.phase).not.toBe('review');
  });
});

describe('expert edges: the pit shoe, one more hand, the Count Book and croupiers', () => {
  function table(game, items = [], storage = null) {
    const r = onFloor('EDGE-1', {}, storage);
    r.state.items = items.map((id) => ({ id, state: {} }));
    const node = enterType(r, 'table', { game, minRow: 1 });
    expect(node).toBeTruthy();
    r.state.node.bounty = null;
    return r;
  }

  it('deals run blackjack from a 4-deck pit shoe cut at 85%, but Free Play keeps 6 decks', () => {
    const s = table('blackjack').state.session;
    expect(s.rules.decks).toBe(4);
    expect(s.rules.penetration).toBe(0.85);
    expect(s.pit).toBe(true);
    const fp = createFreePlay(null);
    expect(fp.sit('blackjack').rules.decks).toBe(6);
  });

  it('offers one more hand past the session for Heat, up to the max, and Free Play never does', () => {
    const r = table('blackjack');
    const s = r.state.session;
    const { extraHand, legalActions } = ENGINES.blackjack;
    const play = () => {
      r.ctl.act('blackjack', { type: 'bet', amount: s.minimum });
      while (s.phase === 'insurance' || s.phase === 'play') r.ctl.act('blackjack', { type: s.phase === 'insurance' ? 'decline' : 'stand' });
    };
    for (let i = 0; i < s.rounds; i++) play();
    expect(s.phase).toBe('bet');
    expect(extraHand(s)).toBe(true);
    expect(legalActions(s).some((a) => a.type === 'colorUp')).toBe(true);
    const heat = r.state.run.heat;
    play();
    expect(r.state.run.heat).toBe(heat + 2);
    while (s.phase !== 'over') play();
    expect(s.roundsPlayed).toBe(12);
    const fp = createFreePlay(null);
    const f = fp.sit('blackjack');
    expect(f.stayTo).toBe(f.rounds);
  });

  it('shows the pit count only with the Count Book', () => {
    expect(table('blackjack').pitCount()).toBe(null);
    const r = table('blackjack', ['count_book']);
    expect(r.pitCount()).toBeCloseTo(ENGINES.blackjack.trueCount(r.state.pit));
  });

  it('gives each run roulette table a hidden croupier sector that the odds never show', () => {
    const storage = memoryStorage();
    const r = table('roulette', [], storage);
    const s = r.state.session;
    const { wheelNeighbors, spinWeights, withBias } = ENGINES.roulette;
    expect(s.bias.pockets).toHaveLength(5);
    expect(wheelNeighbors(s, s.bias.pockets[0], 2).sort()).toEqual(s.bias.pockets.slice(1).sort());
    expect(s.board).toHaveLength(36);
    // The odds the table shows are the plain wheel's.
    expect(new Set(spinWeights(s, null))).toEqual(new Set([10]));
    expect(withBias(s, spinWeights(s, null)).filter((w) => w === 20)).toHaveLength(5);
    // The board and the habit survive a reload.
    const t = createRun(storage).state.session;
    expect(t.board).toEqual(s.board);
    expect(t.bias).toEqual(s.bias);
    // The croupier's sector comes up about twice as often per pocket.
    const rng = createRng('croupier-test');
    const probe = ENGINES.roulette.createSession({ bankroll: 1e7, minimum: 1, maximum: 1e6, rounds: 4000, bias: s.bias });
    for (let i = 0; i < 4000; i++) ENGINES.roulette.apply(probe, { type: 'spin', bets: [{ id: 'red', amount: 1 }] }, { rng });
    const inSector = probe.history.filter((p) => s.bias.pockets.includes(p)).length / 4000;
    expect(inSector).toBeGreaterThan(0.19);
    expect(inSector).toBeLessThan(0.28);
  });

  it('keeps croupiers off Free Play tables', () => {
    const fp = createFreePlay(null);
    expect(fp.sit('roulette').bias).toBe(null);
  });

  it('pays a sector bet like five straight-ups, with its own limit and stakes in fifths', () => {
    const { createSession, apply, validateBets, betLimit, BET_BY_ID, wheelNeighbors } = ENGINES.roulette;
    const s = createSession({ bankroll: 100000, minimum: 100, maximum: 5000 });
    const bet = BET_BY_ID['sector:17'];
    expect(bet.numbers[2]).toBe(17);
    expect(bet.numbers.filter((p) => p !== 17).sort()).toEqual(wheelNeighbors(s, 17, 2).sort());
    expect(betLimit(s, bet)).toBe(5 * 300); // 3 minimums a pocket at a 50x table
    expect(betLimit(s, BET_BY_ID['straight:17'])).toBe(100);
    expect(validateBets(s, [{ id: 'sector:17', amount: 1505 }])).toMatch(/limit/);
    expect(validateBets(s, [{ id: 'sector:17', amount: 502 }])).toMatch(/evenly/);
    const land = (pocket) => { for (const p of s.wheel) p.weight = p.pocket === pocket ? 1 : 0; };
    land(bet.numbers[0]);
    const [win] = apply(s, { type: 'spin', bets: [{ id: 'sector:17', amount: 500 }] }, { rng: createRng('sector') });
    expect(win.net).toBe(3100); // $100 of the $500 on the pocket pays 35:1, the other $400 lose
    land(18);
    const [loss] = apply(s, { type: 'spin', bets: [{ id: 'sector:17', amount: 500 }] }, { rng: createRng('sector') });
    expect(loss.net).toBe(-500);
  });

  it("lets a reader find a croupier's sector from a board that shows it", async () => {
    const { readCroupier } = await import('../src/games/roulette/policies.js');
    const { CROUPIER } = await import('../src/run/economy.js');
    const s = table('roulette').state.session;
    const chances = readCroupier(s, CROUPIER);
    const best = [...chances.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([p]) => p);
    // With a 36-spin board the read usually overlaps the true sector.
    expect(best.filter((p) => s.bias.pockets.includes(p)).length).toBeGreaterThan(0);
    // The Expert bets its read as a sector bet.
    const { policies } = await import('../src/games/roulette/policies.js');
    const strong = { ...s, board: Array.from({ length: 40 }, (_, i) => s.bias.pockets[i % 5]), history: [] };
    const layout = policies.expert({ ...strong, read: readCroupier(strong, CROUPIER) });
    expect(layout.bets[0].id).toBe(`sector:${s.bias.pockets[0]}`);
    const fair = ENGINES.roulette.createSession({ bankroll: 1000, minimum: 10 });
    expect(Math.max(...readCroupier(fair, CROUPIER).values())).toBeCloseTo(1 / 38, 5);
  });
});

describe('cash tables', () => {
  it('mark some ordinary tables past row 1, more in later acts', () => {
    const share = (act) => {
      let cash = 0; let tables = 0;
      for (let i = 0; i < 60; i++) {
        const rng = createRng(`CASH-${act}-${i}`);
        const m = generateMap(rng.stream('map'), { act, prize: rng.stream('prize') });
        for (const n of Object.values(m.nodes)) {
          if (n.prize) {
            expect(n.type).toBe('table');
            expect(n.row).toBeGreaterThan(1);
          }
          // Harsh tables are tiered tables, never cash ones; the share is of the rest.
          if (n.type === 'table' && n.row > 1 && !isTierUp(n) || n.prize === 'cash') { tables++; if (n.prize === 'cash') cash++; }
        }
      }
      return cash / tables;
    };
    expect(share(1)).toBeGreaterThan(0.2);
    expect(share(3)).toBeGreaterThan(share(1));
    // Without a prize stream (older callers), no cash tables.
    expect(Object.values(generateMap(createRng('CASH-NONE').stream('map')).nodes).some((n) => n.prize)).toBe(false);
  });

  it('pay one cash comp by rating, with no Skip and no item', () => {
    const run = onFloor('CASH-RUN');
    const S = run.state;
    const target = Object.values(S.map.nodes).find((n) => n.prize === 'cash');
    expect(target).toBeTruthy();
    S.at = Object.values(S.map.nodes).find((n) => n.next.includes(target.id))?.id ?? null;
    run.enter(target.id);
    playOut(run);
    run.collect();
    expect(S.screen).toBe('reward');
    expect(S.node.rewards).toHaveLength(1);
    const o = S.node.rewards[0];
    expect(o).toMatchObject({ kind: 'cash', comp: true });
    const per = target.game === 'slots' ? S.node.minimum * 4 : S.node.minimum;
    expect(o.amount % per).toBe(0);
    const before = S.bankroll;
    run.takeReward(0);
    expect(S.bankroll).toBe(before + o.amount);
  });
});

describe('tiered tables', () => {
  it('are the ordinary tables with a harsh quirk, never cash tables', () => {
    let tiered = 0;
    for (let i = 0; i < 40; i++) {
      const rng = createRng(`TIER-${i}`);
      const m = generateMap(rng.stream('map'), { act: 3, prize: rng.stream('prize') });
      for (const n of Object.values(m.nodes)) {
        if (!isTierUp(n)) continue;
        tiered++;
        expect(n.type).toBe('table');
        expect(n.prize).toBeUndefined();
      }
      expect(Object.values(m.nodes).some((n) => n.type === 'highroller' && isTierUp(n))).toBe(false);
    }
    expect(tiered).toBeGreaterThan(40);
  });

  it('raise the reward tier, or add a pick at Gold', () => {
    const rolls = (harsh, tier) => {
      const run = onFloor('TIER-RUN');
      const S = run.state;
      const target = Object.values(S.map.nodes).find((n) => n.type === 'table' && n.row > 1 && ['blackjack', 'roulette'].includes(n.game));
      delete target.prize;
      target.quirk = { id: quirks.find((q) => q.game === target.game && !!q.harsh === harsh).id };
      S.at = Object.values(S.map.nodes).find((n) => n.next.includes(target.id))?.id ?? null;
      run.enter(target.id);
      playOut(run);
      S.node.result.tier = tier;
      run.collect();
      return S.node.rewards;
    };
    expect(rolls(true, 3)).toHaveLength(rolls(false, 3).length + 1);
    expect(rolls(true, 0)).toHaveLength(rolls(false, 0).length);
  });
});

describe('slot banks', () => {
  const slotsNodes = (act) => {
    const out = [];
    for (let i = 0; i < 40; i++) {
      const rng = createRng(`BANK-${act}-${i}`);
      const m = generateMap(rng.stream('map'), { act, prize: rng.stream('prize') });
      out.push(...Object.values(m.nodes).filter((n) => isTable(n) && n.game === 'slots'));
    }
    return out;
  };

  it('loop the three machines, with meters in each setting\'s range', () => {
    for (const n of slotsNodes(2)) {
      expect(n.bank).toHaveLength(BANK.size);
      expect(new Set(n.bank.slice(0, 3).map((c) => c.machine)).size).toBe(3);
      n.bank.forEach((c, i) => {
        expect(c.machine).toBe(n.bank[i % 3].machine);
        const [lo, hi] = BANK.settings[c.setting].meter;
        expect(c.meter).toBeGreaterThanOrEqual(lo);
        expect(c.meter).toBeLessThanOrEqual(hi);
      });
    }
  });

  it('give tiered slots tables the Tight bank, and High Rollers a flat penalty', () => {
    const hard = (ns) => ns.flatMap((n) => n.bank).filter((c) => c.setting === 'hard').length / ns.flatMap((n) => n.bank).length;
    const nodes = slotsNodes(3);
    const tight = nodes.filter((n) => n.quirk.id === 'tight_bank');
    for (const n of tight) expect(n.type).toBe('table');
    for (const n of nodes.filter((x) => x.type === 'highroller')) expect(n.quirk.id).not.toBe('tight_bank');
    const plain = nodes.filter((n) => n.type === 'table' && n.quirk.id !== 'tight_bank');
    expect(tight.length).toBeGreaterThan(5);
    expect(hard(tight)).toBeGreaterThan(0.5);
    expect(hard(plain)).toBeLessThan(0.25);
  });

  it('seat you at the first cabinet with its setting and meter, and step either way', () => {
    const run = onFloor('BANK-RUN');
    const node = enterType(run, 'table', { game: 'slots', minRow: 1 });
    const s = run.state.session;
    const cab = node.bank[0];
    expect(s.payScale).toBe(BANK.settings[cab.setting].pays);
    expect(s.meter).toBe(cab.meter * run.state.node.minimum);
    expect(run.ctl.bank()).toHaveLength(BANK.size);
    expect(run.ctl.bank()[0]).not.toHaveProperty('setting');
    // The machines either side are the other two, so stepping by machine id walks the loop.
    const [here, left, right] = [0, BANK.size - 1, 1].map((i) => node.bank[i].machine);
    expect(run.ctl.machines()).toEqual([here, left, right]);
    run.ctl.switchMachine(left);
    expect(run.ctl.cabinet()).toBe(BANK.size - 1);
    run.ctl.switchMachine(4);
    expect(run.state.session.meter).toBe(node.bank[4].meter * run.state.node.minimum);
  });

  it('turn an older save\'s machine list into Medium cabinets', () => {
    const run = onFloor('BANK-OLD');
    const S = run.state;
    const target = Object.values(S.map.nodes).find((n) => n.type === 'table' && n.game === 'slots' && n.row > 1);
    target.machines = ['fruitStand', 'standard'];
    delete target.bank;
    enterType(run, 'table', { game: 'slots' });
    expect(S.session.machine).toBe('fruitStand');
    expect(S.session.payScale).toBe(BANK.settings.medium.pays);
    run.ctl.switchMachine('standard');
    expect(S.session.machine).toBe('standard');
  });
});
