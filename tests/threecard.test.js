// Carmine's Three Card Poker in the Back Office (docs/17-sal-carmine-games.md).
import { describe, it, expect } from 'vitest';
import * as tc from '../src/games/threecard/engine.js';
import { policies, startChance, bestMove } from '../src/games/threecard/policies.js';
import { HAND_BUCKETS } from '../src/games/threecard/table.js';
import { createRng } from '../src/core/rng.js';

const card = (t) => ({ rank: t.slice(0, -1), suit: t.slice(-1) });
const hand = (s) => s.split(' ').map(card);
const score = (s) => tc.handScore(hand(s));
/** An env whose shuffles deal these hands in order: each entry is "yours | his". */
const stacked = (deals) => {
  let i = 0;
  return { rng: { stream: () => ({ shuffle: () => { const [a, b] = deals[i++ % deals.length].split(' | '); return [...hand(a), ...hand(b)]; } }) } };
};

describe('Three Card Poker hands', () => {
  it('ranks straight flush > trips > straight > flush > pair > high card', () => {
    const order = ['5S 6S 7S', '4H 4D 4C', '9H TD JC'.replace(/T/g, '10'), 'KD 8D 3D', 'QH QS 2D', 'AH KS 9D'];
    for (let i = 1; i < order.length; i++) expect(score(order[i - 1])).toBeGreaterThan(score(order[i]));
  });

  it('A-2-3 is the lowest straight; pairs compare pair first, then kicker', () => {
    expect(score('AH 2S 3D')).toBeLessThan(score('2H 3S 4D'));
    expect(score('AH 2S 3D')).toBeGreaterThan(score('AH AS KD'));
    expect(score('8H 8S 2D')).toBeGreaterThan(score('7H 7S AD'));
    expect(score('8H 8S 3D')).toBeGreaterThan(score('8D 8C 2H'));
    expect(score('KH QS 2D')).toBe(score('KD QC 2H'));
  });

  it('Carmine qualifies with Queen-high', () => {
    expect(tc.qualifies(hand('QH 3S 2D'))).toBe(true);
    expect(tc.qualifies(hand('JH 10S 8D'))).toBe(false);
    expect(tc.qualifies(hand('2H 2S 3D'))).toBe(true);
  });

  it('names hands', () => {
    expect(tc.handName(hand('AH 2S 3D'))).toBe('Straight to the 3');
    expect(tc.handName(hand('8H 8S KD'))).toBe('Pair of 8s');
    expect(tc.handName(hand('QS 6S 4S'))).toBe('Queen-high flush');
    expect(tc.handName(hand('KH 9S 2D'))).toBe('King high');
  });

  it('hand odds are exact over all 18,424 hands Carmine could hold', () => {
    const aces = tc.handOdds(hand('AH AS AD'));
    expect(aces.win + aces.loss + aces.push).toBeCloseTo(1, 10);
    expect(aces.win).toBeGreaterThan(0.99);
    // A weak hand still wins when Carmine doesn't qualify (about 41% of his hands).
    const junk = tc.handOdds(hand('2H 3S 5D'));
    expect(junk.win).toBeGreaterThan(0.25);
    expect(junk.win).toBeLessThan(0.45);
  });
});

describe("Carmine's table", () => {
  it('a won hand counts, a lost one costs 15% of the bankroll, Carmine without a Queen counts as a win', () => {
    const env = stacked(['QH QS 2D | KH 9S 3D', '2H 3S 5D | AH AS 4D', '2H 3S 5D | JH 9S 3D']);
    const s = tc.createSession({ bankroll: 10000 }, env);
    tc.apply(s, { type: 'play' }, env);
    expect([s.wins, s.losses]).toEqual([1, 0]);
    tc.apply(s, { type: 'play' }, env);
    expect([s.wins, s.losses, s.bankroll, s.lost]).toEqual([1, 1, 8500, 1500]);
    const e = tc.apply(s, { type: 'play' }, env);
    expect(e[0]).toMatchObject({ type: 'hand', result: 'win', qualified: false });
    expect(s.wins).toBe(2);
  });

  it('ties replay; Folds are limited and cost nothing; three wins before two losses', () => {
    const env = stacked(['KH QS 2D | KD QC 2H', 'QH QS 2D | KH 9S 3D']);
    const s = tc.createSession({ bankroll: 10000 }, env);
    expect(tc.apply(s, { type: 'play' }, env)[0].result).toBe('push');
    expect([s.wins, s.losses]).toEqual([0, 0]);
    for (let i = 0; i < 3; i++) tc.apply(s, { type: 'fold' }, env);
    expect(s.foldsLeft).toBe(0);
    expect(tc.legalActions(s).map((a) => a.type)).toEqual(['play']);
    expect(s.bankroll).toBe(10000);
    while (!tc.isOver(s)) tc.apply(s, { type: 'play' }, env);
    expect(s.won).toBe(true);
    expect(s.wins).toBe(3);
  });

  it('the fold solver: about 61% from the start, folds junk early and plays it with no Folds left', () => {
    const q = HAND_BUCKETS.reduce((a, b) => a + b[0], 0);
    expect(q).toBeCloseTo(1, 4);
    expect(startChance(tc.DEFAULT_RULES)).toBeGreaterThan(0.58);
    expect(startChance(tc.DEFAULT_RULES)).toBeLessThan(0.66);
    const junk = tc.handOdds(hand('2H 3S 5D'));
    expect(bestMove(3, 2, 3, junk).type).toBe('fold');
    expect(bestMove(3, 2, 0, junk).type).toBe('play');
    expect(bestMove(3, 2, 3, tc.handOdds(hand('QH QS 2D'))).type).toBe('play');
  });

  it('careful play beats Carmine far more often than playing every hand', () => {
    const run = (bot, n) => {
      const env = { rng: createRng(`TC-${bot}`) };
      const st = env.rng.stream('p');
      let won = 0;
      for (let g = 0; g < n; g++) {
        const s = tc.createSession({ bankroll: 1000 }, env);
        while (!tc.isOver(s)) tc.apply(s, policies[bot](s, tc.legalActions(s), st), env);
        if (s.won) won++;
      }
      return won / n;
    };
    const casual = run('casual', 4000);
    const skilled = run('skilled', 600);
    expect(casual).toBeGreaterThan(0.33);
    expect(casual).toBeLessThan(0.44);
    expect(skilled).toBeGreaterThan(casual + 0.15);
  });
});
