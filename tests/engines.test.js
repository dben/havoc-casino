import { describe, it, expect } from 'vitest';
import { createRng, restoreRng } from '../src/core/rng.js';
import { createHookBus } from '../src/core/hooks.js';
import { charms } from '../src/content/charms.js';
import * as bj from '../src/games/blackjack/engine.js';
import { basicStrategy, policies as bjBots } from '../src/games/blackjack/policies.js';
import * as rl from '../src/games/roulette/engine.js';
import { createWheel } from '../src/games/roulette/wheel.js';
import * as sl from '../src/games/slots/engine.js';
import * as ib from '../src/games/inbetween/engine.js';
import { solve } from '../src/games/inbetween/policies.js';
import { walkOutChance, walkOutChanceWithNudges, moodFor, takeHomeOptions, createWalkOut, record, judgeRound, STRICT_RULES } from '../src/run/walkout.js';
import * as sim from '../tools/sim/lib.js';

const card = (rank, suit = 'S') => ({ rank, suit });

/** A blackjack session whose shoe starts with the given ranks (deal order: P, D, P, D-hole, then hits). */
function rigged(ranks, config = {}) {
  const env = { rng: createRng('rig') };
  const s = bj.createSession({ bankroll: 10000, minimum: 100, ...config }, env);
  s.shoe = [...ranks.map((r) => card(r)), ...s.shoe];
  s.cut = s.shoe.length;
  return { s, env };
}

describe('blackjack engine', () => {
  it('pays a natural 3:2', () => {
    const { s, env } = rigged(['A', '9', 'K', '7']);
    bj.apply(s, { type: 'bet', amount: 100 }, env);
    expect(s.hands[0].result).toBe('blackjack');
    expect(s.bankroll).toBe(10150);
    expect(s.phase).toBe('bet');
  });

  it('pushes a natural against a dealer natural, and insurance pays 2:1', () => {
    const { s, env } = rigged(['A', 'A', 'K', 'Q']);
    bj.apply(s, { type: 'bet', amount: 100 }, env);
    expect(s.phase).toBe('insurance');
    bj.apply(s, { type: 'insure' }, env);
    expect(s.hands[0].result).toBe('push');
    expect(s.bankroll).toBe(10100); // +50 insurance × 2
  });

  it('doubles, splits aces to one card each, and the dealer stands on soft 17', () => {
    const d = rigged(['6', '9', '5', '7', 'K', '10']);
    bj.apply(d.s, { type: 'bet', amount: 100 }, d.env);
    bj.apply(d.s, { type: 'double' }, d.env);
    expect(d.s.hands[0].result).toBe('win'); // 21 vs a dealer who draws to 26
    expect(d.s.bankroll).toBe(10200);
    const a = rigged(['A', '6', 'A', 'A', 'K', '9']);
    bj.apply(a.s, { type: 'bet', amount: 100 }, a.env);
    bj.apply(a.s, { type: 'split' }, a.env);
    expect(a.s.hands.map((h) => h.cards.length)).toEqual([2, 2]);
    expect(a.s.dealer.map((c) => c.rank)).toEqual(['6', 'A']); // soft 17 stands
    expect(a.s.hands.map((h) => h.result)).toEqual(['win', 'win']);
  });

  it('rejects illegal actions and ends after 8 hands', () => {
    const env = { rng: createRng('end') };
    const s = bj.createSession({ bankroll: 10000, minimum: 100 }, env);
    expect(() => bj.apply(s, { type: 'hit' }, env)).toThrow();
    const bot = createRng('b').stream('bot');
    while (!bj.isOver(s)) bj.apply(s, bjBots.skilled(s, bj.legalActions(s), bot), env);
    expect(s.roundsPlayed).toBe(8);
  });

  it('resumes identically from a saved session and RNG', () => {
    const env = { rng: createRng('save') };
    const s = bj.createSession({ bankroll: 10000, minimum: 100, rounds: 50 }, env);
    const bot = createRng('b').stream('bot');
    for (let i = 0; i < 5; i++) do bj.apply(s, bjBots.skilled(s, bj.legalActions(s), bot), env); while (s.phase !== 'bet');
    const saved = JSON.stringify({ s, rng: env.rng.save() });
    const play = (sess, e) => {
      for (let i = 0; i < 10; i++) do bj.apply(sess, bjBots.skilled(sess, bj.legalActions(sess), createRng('b2').stream('bot')), e); while (sess.phase !== 'bet');
      return sess.bankroll;
    };
    const copy = JSON.parse(saved);
    expect(play(copy.s, { rng: restoreRng(copy.rng) })).toBe(play(s, env));
  });

  it('runs wins through the payout pipeline (Lucky Penny: +an eighth of the minimum)', () => {
    const hooks = createHookBus();
    hooks.register({ ...charms.find((c) => c.id === 'lucky_penny'), state: {} }, 'charm');
    const env = { rng: createRng('rig'), hooks, run: { act: 2 }, table: { minimum: 200 } };
    const s = bj.createSession({ bankroll: 10000, minimum: 100 }, env);
    s.shoe = ['10', '9', 'K', '7', '10'].map((r) => card(r)).concat(s.shoe);
    bj.apply(s, { type: 'bet', amount: 100 }, env);
    bj.apply(s, { type: 'stand' }, env);
    expect(s.bankroll).toBe(10125); // 20 beats a dealer bust: $100 win + $25 Lucky Penny (an eighth of $200)
  });

  it('deals from the pit shoe across sessions, and other players move it on', () => {
    const env = { rng: createRng('pit') };
    let pit = bj.createPitShoe(env);
    const bot = createRng('b').stream('bot');
    const s = bj.createSession({ bankroll: 10000, minimum: 100, shoe: pit }, env);
    while (!bj.isOver(s)) bj.apply(s, bjBots.skilled(s, bj.legalActions(s), bot), env);
    pit = bj.takeShoe(s);
    expect(pit.pos).toBeGreaterThan(20);
    const before = pit.pos;
    bj.burnCards(pit, 40, env);
    expect(pit.pos).toBe(before + 40);
    const next = bj.createSession({ bankroll: 10000, minimum: 100, shoe: pit }, env);
    expect(next.pos).toBe(pit.pos);
    expect(next.count.running).toBe(pit.count.running);
    // A table with other rules deals from its own fresh shoe.
    expect(bj.createSession({ bankroll: 10000, minimum: 100, shoe: pit, rules: { decks: 8 } }, env).pos).toBe(0);
  });

  it('the counting bot leaves a cold shoe once it may', () => {
    const env = { rng: createRng('cold') };
    const s = bj.createSession({ bankroll: 10000, minimum: 100 }, env);
    s.roundsPlayed = 4;
    s.count.running = -30;
    expect(bjBots.expert(s, bj.legalActions(s))).toEqual({ type: 'colorUp' });
  });

  it('knows basic strategy', () => {
    const rules = bj.DEFAULT_RULES;
    const bs = (a, b, up) => basicStrategy([card(a), card(b)], up, rules);
    expect(bs('10', '6', 10)).toBe('R');
    expect(bs('10', '2', 4)).toBe('S');
    expect(bs('6', '5', 11)).toBe('H'); // S17: 11 vs ace hits
    expect(bs('A', '7', 9)).toBe('H');
    expect(bs('A', '7', 4)).toBe('Ds');
    expect(bs('8', '8', 10)).toBe('P');
    expect(bs('9', '9', 7)).toBe('S');
    expect(bs('2', '2', 3)).toBe('H'); // no double after split
  });

  it('measures about a 0.6% edge for basic strategy', () => {
    const r = sim.blackjackEdge('skilled', 300_000, 'test');
    expect(r.edgePerHand).toBeGreaterThan(0.0);
    expect(r.edgePerHand).toBeLessThan(0.013);
  });
});

describe('roulette engine', () => {
  const only = (pocket) => createWheel().map((p) => ({ ...p, weight: p.pocket === pocket ? 1 : 0 }));

  it('has every bet on an American layout', () => {
    const count = (k) => rl.BETS.filter((b) => b.kind === k).length;
    expect(count('straight')).toBe(38);
    expect(count('split')).toBe(62);
    expect(count('street')).toBe(12);
    expect(count('corner')).toBe(22);
    expect(count('line')).toBe(11);
    expect(count('even')).toBe(6);
  });

  it('pays 35:1 straight up and settles every bet on the layout', () => {
    const env = { rng: createRng('r') };
    const s = rl.createSession({ bankroll: 10000, minimum: 100, wheel: only(17) });
    rl.apply(s, { type: 'spin', bets: [{ id: 'straight:17', amount: 100 }, { id: 'red', amount: 100 }, { id: 'corner:13-14-16-17', amount: 100 }] }, env);
    expect(s.net).toBe(3500 - 100 + 800);
  });

  it('enforces limits and applies La Partage', () => {
    const env = { rng: createRng('r') };
    const s = rl.createSession({ bankroll: 10000, minimum: 100, maximum: 5000, wheel: only(0), rules: { laPartage: true } });
    expect(rl.validateBets(s, [{ id: 'straight:5', amount: 500 }])).toMatch(/limit/);
    rl.apply(s, { type: 'spin', bets: [{ id: 'red', amount: 100 }] }, env);
    expect(s.net).toBe(-50);
  });

  it('a Level 1 magnet makes the straight-up bet profitable', () => {
    const s = rl.createSession({ bankroll: 1, minimum: 100 });
    s.wheel.find((p) => p.pocket === 17).weight += 2;
    expect(rl.betEV(s, rl.BET_BY_ID['straight:17'])).toBeCloseTo(36 * 12 / 382 - 1, 6);
    expect(rl.betEV(s, rl.BET_BY_ID['straight:18'])).toBeLessThan(-0.05);
  });
});

describe('slots engine', () => {
  it('evaluates runs from the left with wilds', () => {
    expect(sl.evaluateLine(['seven', 'wild', 'seven'])).toMatchObject({ symbol: 'seven', run: 3, pays: 100 });
    expect(sl.evaluateLine(['wild', 'wild', 'wild'])).toMatchObject({ symbol: 'seven', run: 3 });
    expect(sl.evaluateLine(['bar', 'bar', 'bell'])).toBeNull();
    expect(sl.evaluateLine(['cherry', 'cherry', 'bell'], sl.PAYTABLE, { cherryTwo: true })).toMatchObject({ pays: 1 });
    expect(sl.evaluateLine(['scatter', 'scatter', 'scatter'])).toBeNull();
    expect(sl.evaluateLine(['lemon', 'lemon', 'lemon', 'lemon', 'bar'])).toMatchObject({ run: 4, pays: 10 });
  });

  it('stretches line shapes to any grid', () => {
    expect(sl.defaultLines(3, 3)).toHaveLength(5);
    expect(sl.LINE_SHAPES.diagDown()(5, 3)).toEqual([0, 1, 1, 2, 2]);
    expect(sl.LINE_SHAPES.v()(5, 3)).toEqual([2, 1, 0, 1, 2]);
    expect(sl.defaultLines(8, 5)).toHaveLength(7);
  });

  it('every machine sits near 89% RTP on 3x3', () => {
    for (const m of Object.keys(sl.MACHINES)) {
      const { rtp } = sim.slotsExact(3, 3, m, 'test');
      expect(rtp).toBeGreaterThan(0.88);
      expect(rtp).toBeLessThan(0.905);
    }
  });

  it('awards free spins for three Scatters and does not charge for them', () => {
    const env = { rng: createRng('fs') };
    const strips = [0, 1, 2].map(() => ['scatter', 'bell', 'lemon', 'bar', 'cherry', 'bell']);
    const s = sl.createSession({ bankroll: 1e6, minimum: 25, strips, rounds: 1000 }, env);
    while (s.freeSpins === 0) sl.apply(s, { type: 'pull', lineBet: s.unit }, env);
    const before = s.action;
    while (s.freeSpins > 0) sl.apply(s, { type: 'pull', lineBet: s.unit }, env);
    expect(s.action).toBe(before);
  });

  it('nudges move one reel one stop', () => {
    const env = { rng: createRng('n') };
    const s = sl.createSession({ bankroll: 1000, minimum: 25, nudges: 1 }, env);
    sl.apply(s, { type: 'pull', lineBet: s.unit }, env);
    expect(s.phase).toBe('adjust');
    const stop = s.stops[1];
    sl.apply(s, { type: 'nudge', reel: 1, dir: 1 }, env);
    expect(s.stops[1]).toBe((stop + 1) % s.reels[1].length);
    expect(sl.legalActions(s)).toEqual([{ type: 'collect' }]);
  });
});

describe('In-Between', () => {
  it('a called pair always loses a Call Between and costs 15% of the bankroll', () => {
    const env = { rng: createRng('ib') };
    const s = ib.createSession({ bankroll: 10000 }, env);
    s.pair = [card('7'), card('7', 'H')];
    ib.apply(s, { type: 'call' }, env);
    expect(s.losses).toBe(1);
    expect(s.bankroll).toBe(8500);
  });

  it('the solver agrees with simulated optimal play', () => {
    const exact = solve({ ...ib.DEFAULT_RULES }).V(0, 0, 3);
    const played = sim.inBetween('skilled', 20000, { seed: 'test' }).winRate;
    expect(Math.abs(exact - played)).toBeLessThan(0.02);
  });
});

describe("Sal's Walk Out", () => {
  it('matches the odds table in docs/02', () => {
    expect(walkOutChance(0.5, 2, 3)).toBeCloseTo(0.6875, 4);
    expect(walkOutChance(0.6, 3, 2)).toBeCloseTo(0.4752, 4);
    expect(walkOutChance(0.5, 5, 2)).toBeCloseTo(0.1094, 3);
  });

  it('picks the mood from net worth and Turn Backs', () => {
    expect(moodFor(300000, 250000).id).toBe('annoyed');
    expect(moodFor(600000, 250000).id).toBe('furious');
    expect(moodFor(300000, 250000, 1).id).toBe('sore');
    expect(moodFor(5e6, 250000).id).toBe('gaetano');
  });

  it('counts only the nudges left in the overall Walk Out chance', () => {
    // No nudges: the plain formula at the best game.
    expect(walkOutChanceWithNudges(0.52, 0.44, 0.33, 2, 3, 0)).toBeCloseTo(walkOutChance(0.52, 2, 3), 10);
    // One nudge helps, but less than nudging every round.
    const one = walkOutChanceWithNudges(0.52, 0.44, 0.33, 3, 2, 1);
    expect(one).toBeGreaterThan(walkOutChance(0.52, 3, 2));
    expect(one).toBeLessThan(walkOutChance(0.77, 3, 2));
  });

  it('includes the top of each band, so the edge is no $1 cliff', () => {
    expect(moodFor(375000, 250000).id).toBe('annoyed');
    expect(moodFor(375001, 250000).id).toBe('sore');
    expect(moodFor(2e6, 250000).id).toBe('upstairs');
  });

  it('offers a take-home at the top of each lower band, then everything', () => {
    expect(takeHomeOptions(260000, 250000).map((o) => o.amount)).toEqual([260000]);
    const opts = takeHomeOptions(1e6, 250000);
    expect(opts.map((o) => [o.amount, o.leave, o.mood.id])).toEqual([
      [375000, 625000, 'annoyed'], [500000, 500000, 'sore'], [1e6, 0, 'furious'],
    ]);
    expect(takeHomeOptions(1e6, 250000, 1).map((o) => o.mood.id)).toEqual(['sore', 'furious', 'upstairs']);
    // One step calmer (Sal's Pen): 375k and 500k are both Annoyed, so the larger is kept.
    expect(takeHomeOptions(1e6, 250000, -1).map((o) => [o.amount, o.mood.id])).toEqual([[500000, 'annoyed'], [1e6, 'sore']]);
    expect(moodFor(300000, 250000, -1).id).toBe('annoyed');
  });

  it("judges rounds by Sal's rules", () => {
    const settle = (net) => [{ type: 'settle', net }];
    expect(judgeRound('blackjack', settle(0))).toBe('win');
    expect(judgeRound('blackjack', settle(0), STRICT_RULES)).toBe('replay');
    const spin = (pocket, won) => [{ type: 'spin', pocket, net: won ? 100 : -100, results: [{ result: won ? 'win' : 'lose' }] }];
    expect(judgeRound('roulette', spin('00', false))).toBe('replay');
    expect(judgeRound('roulette', spin(0, true))).toBe('win');
    expect(judgeRound('roulette', spin(0, false), STRICT_RULES)).toBe('loss');
    const pull = [{ type: 'settle', wins: [{ pays: 1 }], net: -20 }];
    expect(judgeRound('slots', pull)).toBe('win');
    expect(judgeRound('slots', pull, STRICT_RULES)).toBe('loss');
  });

  it('ends on W wins or L losses', () => {
    const w = createWalkOut({ id: 'annoyed', wins: 2, losses: 3 });
    record(w, 'loss');
    record(w, 'win');
    record(w, 'win');
    expect(w.result).toBe('out');
  });
});
