import { describe, it, expect } from 'vitest';
import {
  createDeck, createSession, apply, legalActions, handValue, isOver, bustChance, isWild, totalText,
} from '../src/games/settemezzo/engine.js';
import { policies } from '../src/games/settemezzo/policies.js';
import { createRng } from '../src/core/rng.js';
import { createHookBus } from '../src/core/hooks.js';
import { addMult } from '../src/core/payout.js';

const c = (rank, suit = 'coppe') => ({ rank, suit });
/** An env whose shuffle deals `cards` in order: player, Gaetano, then the draws. */
const stacked = (cards) => ({ rng: { stream: () => ({ shuffle: () => cards.map((x) => ({ ...x })) }) } });
const table = (opts = {}) => createSession({ bankroll: 1000, minimum: 10, maximum: 500, rounds: 8, minRounds: 4, ...opts });

describe('Sette e Mezzo: cards and totals', () => {
  it('uses a 40-card Italian deck with one wild King of Coins', () => {
    const deck = createDeck();
    expect(deck).toHaveLength(40);
    expect(deck.filter(isWild)).toEqual([{ rank: 'R', suit: 'denari' }]);
  });

  it('counts face cards as ½, busts over 7½, and calls a two-card 7½ a natural', () => {
    expect(handValue([c(3), c('F')]).total).toBe(3.5);
    expect(handValue([c(7), c('C')])).toMatchObject({ total: 7.5, natural: true, bust: false });
    expect(handValue([c(5), c(2), c('F')])).toMatchObject({ total: 7.5, natural: false });
    expect(handValue([c(6), c(2)]).bust).toBe(true);
    expect(totalText([c(3), c('F')])).toBe('3½');
    expect(totalText([c('F')])).toBe('½');
  });

  it('gives the wild King the best value that keeps the hand under 7½', () => {
    const king = c('R', 'denari');
    expect(handValue([king]).total).toBe(7);
    expect(handValue([king, c('F')]).total).toBe(7.5);
    expect(handValue([king, c(3)]).total).toBe(7); // 3 + 4
    expect(handValue([king, c(7)]).total).toBe(7.5); // 7 + ½
    expect(handValue([king, c(7), c(1)])).toMatchObject({ total: 8.5, bust: true });
  });
});

describe('Sette e Mezzo: a round', () => {
  it('Gaetano draws below 5 and stands on 5', () => {
    const s = table();
    apply(s, { type: 'bet', amount: 10 }, stacked([c(6), c(2), c(1), c(3), c(4)]));
    expect(s.phase).toBe('play');
    const events = apply(s, { type: 'stand' }, stacked([]));
    expect(s.banker.map((x) => x.rank)).toEqual([2, 1, 3]); // 2, 3, then 6: stands
    expect(events.at(-1)).toMatchObject({ type: 'settle', result: 'push', net: 0 });
  });

  it('pays a two-card 7½ at 3 to 1, and a bust loses before Gaetano draws', () => {
    const s = table();
    apply(s, { type: 'bet', amount: 10 }, stacked([c(7), c(5), c('F')]));
    apply(s, { type: 'hit' }, stacked([]));
    expect(s.result).toBe('natural');
    expect(s.net).toBe(30);
    apply(s, { type: 'bet', amount: 10 }, stacked([c(6), c(5), c(4)]));
    apply(s, { type: 'hit' }, stacked([]));
    expect(s.result).toBe('bust');
    expect(s.banker).toHaveLength(1);
    expect(s.net).toBe(20);
  });

  it('lets a cheat Peek at Gaetano\'s card only when cheats are on', () => {
    const s = table();
    apply(s, { type: 'bet', amount: 10 }, stacked([c(4), c(6), c(2)]));
    expect(legalActions(s).map((a) => a.type)).toEqual(['hit', 'stand']);
    s.cheats = true;
    expect(apply(s, { type: 'peek' }, stacked([]))).toEqual([{ type: 'peek', card: c(6) }]);
    expect(() => apply(s, { type: 'peek' }, stacked([]))).toThrow();
  });

  it('runs any-game charm hooks on wins and ends after the session\'s hands', () => {
    const hooks = createHookBus();
    hooks.register({ id: 'test', name: 'Test', state: {}, hooks: { 'payout:mult': ({ payout }) => addMult(payout, 1, 'Test') } }, 'charm');
    const s = table({ rounds: 2, minRounds: 2 });
    const env = { ...stacked([c(6), c(5), c(1), c(3)]), hooks, log: [] };
    apply(s, { type: 'bet', amount: 10 }, env);
    apply(s, { type: 'stand' }, env); // Gaetano 5 + 3 = 8: bust
    expect(s.result).toBe('win');
    expect(s.net).toBe(20); // 10 × 2 Mult
    apply(s, { type: 'bet', amount: 10 }, env);
    apply(s, { type: 'stand' }, env);
    expect(isOver(s)).toBe(true);
    expect(s.roundsPlayed).toBe(2);
  });

  it('counts Gaetano\'s face-down card among the cards that might come', () => {
    const s = table();
    apply(s, { type: 'bet', amount: 10 }, stacked([c(7), ...createDeck().filter((x) => !(x.rank === 7 && x.suit === 'coppe'))]));
    // From a 7, only face cards (and the wild King, as ½) don't bust: 12 of 39.
    expect(bustChance(s)).toBeCloseTo(27 / 39);
  });

  it('bots finish sessions on a real shuffle', () => {
    for (const bot of Object.keys(policies)) {
      const rng = createRng(`sm-${bot}`);
      const stream = rng.stream('bot');
      const s = table({ rounds: 20, minRounds: 20 });
      s.cheats = true;
      while (!isOver(s)) apply(s, policies[bot](s, legalActions(s), stream), { rng });
      expect(s.roundsPlayed).toBeGreaterThan(0);
    }
  });
});
