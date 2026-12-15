import { describe, it, expect } from 'vitest';
import { createRng } from '../src/core/rng.js';
import * as bj from '../src/games/blackjack/engine.js';
import * as rl from '../src/games/roulette/engine.js';
import * as sl from '../src/games/slots/engine.js';
import { blunder, strategyChart } from '../src/games/blackjack/advice.js';
import { ITEMS, ITEM_BY_ID, busFor } from '../src/content/items/index.js';
import { createFreePlay } from '../src/play/freeplay.js';

const card = (rank, suit = 'S') => ({ rank, suit });
const memory = () => {
  const m = new Map();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) };
};

/** An env with owned items for one game, logging payouts. */
function envWith(game, ids, seed = 'items', params = {}) {
  const owned = ids.map((id) => ({ id, params: params[id], state: {} }));
  return { rng: createRng(seed), hooks: busFor(owned, game), run: { act: 1, heat: 0 }, table: { minimum: 100 }, log: [] };
}

/** Blackjack session with a stacked shoe (P, D, P, D-hole, then draws). */
function stacked(ranks, env, config = {}) {
  const s = bj.createSession({ bankroll: 10000, minimum: 100, ...config }, env);
  s.shoe = [...ranks.map((r) => (typeof r === 'string' ? card(r) : r)), ...s.shoe];
  s.cut = s.shoe.length;
  return s;
}

describe('items', () => {
  it('every item has the fields the UI and collection need', () => {
    for (const it of ITEMS) {
      expect(it.id && it.name && it.text && it.game && it.family && it.rarity).toBeTruthy();
    }
    expect(new Set(ITEMS.map((it) => it.id)).size).toBe(ITEMS.length);
    for (const g of ['blackjack', 'roulette', 'slots']) {
      expect(ITEMS.filter((it) => it.game === g && it.family !== 'aid').length).toBe(15);
    }
  });
});

describe('blackjack in M1', () => {
  it('takes any bet from the minimum to the max', () => {
    const env = { rng: createRng('bet') };
    const s = bj.createSession({ bankroll: 10000, minimum: 100 }, env);
    expect(() => bj.apply(s, { type: 'bet', amount: 75 }, env)).toThrow();
    bj.apply(s, { type: 'bet', amount: 175 }, env);
    expect(s.lastBet).toBe(175);
  });

  it('shuffles Shoe Cards into the top 40% of a new shoe, and takeShoe leaves unseen ones out', () => {
    const env = { rng: createRng('sc') };
    const s = bj.createSession({ bankroll: 1000, minimum: 10, shoeCards: [{ rank: 'A', suit: 'D', sc: 'gilded_ace' }] }, env);
    const at = s.shoe.findIndex((c) => c.sc === 'gilded_ace');
    expect(at).toBeGreaterThanOrEqual(0);
    expect(at).toBeLessThanOrEqual(Math.floor(312 * 0.4));
    expect(s.shoe.length).toBe(313);
    expect(bj.takeShoe(s).shoe.some((c) => c.sc)).toBe(false);
  });

  it('Gilded Ace adds +0.5 Mult and Lucky Penny adds flat cash', () => {
    const env = envWith('blackjack', ['gilded_ace', 'lucky_penny']);
    const s = stacked([{ rank: 'A', suit: 'D', sc: 'gilded_ace' }, '9', '9', '8'], env);
    bj.apply(s, { type: 'bet', amount: 100 }, env);
    bj.apply(s, { type: 'stand' }, env); // 20 vs 17
    expect(s.hands[0].result).toBe('win');
    expect(s.bankroll).toBe(10000 + Math.round((100 + 13) * 1.5)); // an eighth of $100 rounds to $13
    const p = env.log.find((e) => e.type === 'payout');
    expect(p.sources.map((x) => x.source)).toEqual(['Lucky Penny', 'Gilded Ace']);
  });

  it('Five-Card Charlie wins at five cards, and Natural Talent pays 2:1', () => {
    const env = { rng: createRng('ch') };
    const s = stacked(['2', 'K', '3', '9', '2', '3', '2'], env, { rules: { charlie: 5 } });
    bj.apply(s, { type: 'bet', amount: 100 }, env);
    bj.apply(s, { type: 'hit' }, env);
    bj.apply(s, { type: 'hit' }, env);
    bj.apply(s, { type: 'hit' }, env); // 2+3+2+3+2 = 12 in five cards
    expect(s.hands[0].result).toBe('charlie');
    expect(s.bankroll).toBe(10100);
    const n = stacked(['A', '9', 'K', '7'], env, { rules: { blackjackPays: 2 } });
    bj.apply(n, { type: 'bet', amount: 100 }, env);
    expect(n.bankroll).toBe(10200);
  });

  it('Peek and Burn use charges and reset each round', () => {
    const env = { rng: createRng('mv') };
    const s = stacked(['10', '9', '6', '8', '5'], env, { charges: { peek: 2, burn: 1 } });
    bj.apply(s, { type: 'bet', amount: 100 }, env);
    const ev = bj.apply(s, { type: 'peek' }, env);
    expect(ev[0].card.rank).toBe('8');
    expect(bj.legalActions(s).some((a) => a.type === 'peek')).toBe(false); // once a round
    const burned = bj.apply(s, { type: 'burn' }, env);
    expect(burned[0].card.rank).toBe('5');
    expect(s.charges).toEqual({ peek: 1, burn: 0 });
  });

  it('Splitsville doubles split hands that both win', () => {
    const env = envWith('blackjack', ['splitsville']);
    const s = stacked(['8', '6', '8', 'K', '3', '2', 'K', '10', 'Q'], env);
    bj.apply(s, { type: 'bet', amount: 100 }, env);
    bj.apply(s, { type: 'split' }, env); // 8+3, 8+2
    bj.apply(s, { type: 'hit' }, env); // 21
    bj.apply(s, { type: 'hit' }, env); // 20
    bj.apply(s, { type: 'stand' }, env); // dealer 16 draws Q and busts
    expect(s.hands.map((x) => x.result)).toEqual(['win', 'win']);
    expect(s.bankroll).toBe(10000 + 200 * 2);
  });
});

describe('strategy help', () => {
  const session = (ranks, up) => ({ phase: 'play', active: 0, hands: [{ cards: ranks.map((r) => card(r)) }], dealer: [card(up)] });

  it('warns only on clear mistakes', () => {
    expect(blunder(session(['10', '8'], '7'), { type: 'hit' })).toMatch(/hard 18/);
    expect(blunder(session(['5', '3'], '7'), { type: 'stand' })).toMatch(/bust/);
    expect(blunder(session(['10', 'K'], '6'), { type: 'split' })).toMatch(/20/);
    expect(blunder(session(['10', '6'], '10'), { type: 'stand' })).toBeNull(); // wrong, but close
    expect(blunder(session(['A', '7'], '9'), { type: 'stand' })).toBeNull();
  });

  it('builds a basic-strategy chart for the rules', () => {
    const c = strategyChart(bj.DEFAULT_RULES);
    const col = (u) => c.ups.indexOf(u);
    expect(c.hard.find((r) => r.label === '11').cells[col('6')]).toBe('D');
    expect(c.hard.find((r) => r.label === '16').cells[col('10')]).toBe('H'); // no surrender
    expect(c.soft.find((r) => r.label === 'A,7').cells[col('3')]).toBe('Ds');
    expect(c.pairs.find((r) => r.label === '9,9').cells[col('7')]).toBe('S');
    expect(c.pairs.find((r) => r.label === 'A,A').cells[col('A')]).toBe('P');
  });
});

describe('Lucky Penny', () => {
  it('pays an eighth of the table minimum once per winning round', () => {
    const env = envWith('roulette', ['lucky_penny']);
    const s = rl.createSession({ bankroll: 10000, minimum: 100 });
    for (const p of s.wheel) p.weight = p.pocket === 17 ? 1 : 0;
    // Three winning bets on one spin: one bonus.
    rl.apply(s, { type: 'spin', bets: [{ id: 'straight:17', amount: 10 }, { id: 'black', amount: 100 }, { id: 'odd', amount: 100 }] }, env);
    expect(s.net).toBe(350 + 100 + 100 + 13);
    rl.apply(s, { type: 'spin', bets: [{ id: 'black', amount: 100 }] }, env);
    expect(s.net).toBe(563 + 100 + 13);
  });

  it('weighs the same on slots as at a table', () => {
    const env = { ...envWith('slots', ['lucky_penny']), table: { minimum: 25 } };
    const strips = [['seven'], ['seven'], ['seven']];
    const s = sl.createSession({ bankroll: 1000, minimum: 25, strips }, env);
    sl.apply(s, { type: 'pull', lineBet: 5 }, env);
    expect(env.log.find((e) => e.type === 'payout').sources).toEqual([{ kind: 'flat', amount: 3, source: 'Lucky Penny' }]);
  });
});

describe('roulette in M1', () => {
  it('weights come from hooks each spin and never pile up on the wheel', () => {
    const env = envWith('roulette', ['the_physicist', 'hot_sector', 'magnet'], 'w', { magnet: { pocket: 17, level: 2 } });
    const s = rl.createSession({ bankroll: 10000, minimum: 100 });
    const w = rl.spinWeights(s, env);
    const i = s.wheel.findIndex((p) => p.pocket === 17);
    expect(w[i]).toBe(10 + 3 * 2);
    expect(w[i - 1]).toBe(11);
    expect(w[i + 1]).toBe(11);
    for (let k = 0; k < 5; k++) rl.apply(s, { type: 'spin', bets: [{ id: 'red', amount: 100 }] }, env);
    expect(s.wheel.every((p) => p.weight === 10)).toBe(true);
    expect(rl.spinWeights(s, env)[i]).toBe(16);
  });

  it('Zero Tolerance returns outside bets on zero', () => {
    const env = envWith('roulette', ['zero_tolerance']);
    const s = rl.createSession({ bankroll: 10000, minimum: 100 });
    for (const p of s.wheel) p.weight = p.pocket === 0 ? 1 : 0;
    const [e] = rl.apply(s, { type: 'spin', bets: [{ id: 'red', amount: 100 }, { id: 'dozen:1', amount: 100 }, { id: 'straight:5', amount: 10 }] }, env);
    expect(s.bankroll).toBe(10000 - 10);
    expect(e.results.map((r) => r.result)).toEqual(['push', 'push', 'lose']);
  });

  it('Zero Tolerance gives a Red + Black hedge no edge', () => {
    const env = envWith('roulette', ['zero_tolerance', 'rabbits_foot', 'cheap_cigar']);
    const s = rl.createSession({ bankroll: 10000, minimum: 100 });
    for (const pocket of [0, '00']) {
      for (const p of s.wheel) p.weight = p.pocket === pocket ? 1 : 0;
      const before = s.bankroll;
      rl.apply(s, { type: 'spin', bets: [{ id: 'red', amount: 100 }, { id: 'black', amount: 100 }] }, env);
      expect(s.bankroll).toBe(before);
    }
  });

  it('special chips need charges and do what they say', () => {
    const env = envWith('roulette', ['rubber_chip', 'golden_chip']);
    const s = rl.createSession({ bankroll: 10000, minimum: 100, chips: { rubber: 1, golden: 1 } });
    for (const p of s.wheel) p.weight = p.pocket === 17 ? 1 : 0;
    expect(rl.validateBets(s, [{ id: 'red', amount: 100, chip: 'rubber' }, { id: 'black', amount: 100, chip: 'rubber' }])).toMatch(/rubber/);
    rl.apply(s, { type: 'spin', bets: [{ id: 'straight:17', amount: 10, chip: 'golden' }, { id: 'red', amount: 100, chip: 'rubber' }] }, env);
    // 17 is black: the straight pays 350 × 2; red loses and refunds 50.
    expect(s.bankroll).toBe(10000 + 700 - 50);
    expect(s.charges).toEqual({ rubber: 0, golden: 0 });
  });
});

describe('slots in M1', () => {
  it('strip adds and pattern lines change the machine', () => {
    const env = { rng: createRng('m') };
    const s = sl.createSession({ bankroll: 1000, minimum: 25, stripAdds: { lemon: 2 }, extraLines: ['v'] }, env);
    expect(s.reels[0].filter((x) => x === 'lemon').length).toBe(6);
    expect(s.lines.length).toBe(6);
  });

  it('Wild Card and Loose wilds add a Wild to the middle reel only', () => {
    const wilds = (s) => s.reels.map((r) => r.filter((x) => x === 'wild').length);
    const env = { rng: createRng('m') };
    expect(wilds(sl.createSession({ bankroll: 1000, minimum: 25, middleAdds: { wild: 2 } }, env))).toEqual([1, 3, 1]);
    expect(wilds(sl.createSession({ bankroll: 1000, minimum: 25, reels: 5, middleAdds: { wild: 1 } }, env))).toEqual([1, 1, 2, 1, 1]);
    const cfg = { extraLines: [], stripAdds: {}, middleAdds: {} };
    ITEM_BY_ID.wild_card.setup(cfg);
    expect(cfg).toEqual({ extraLines: [], stripAdds: {}, middleAdds: { wild: 1 } });
    // Close to the 89% bare machine: a Wild on every reel took it to about 150%.
    const m = sl.createSession({ bankroll: 1000, minimum: 25, middleAdds: { wild: 1 } }, { rng: createRng('rtp') });
    expect(sl.exactRtp(m.reels, 3, m.lines).rtp).toBeLessThan(1.12);
  });

  it('Tenth Pull doubles the profit on the 10th paid pull, Coin Cup refunds losses', () => {
    const env = envWith('slots', ['tenth_pull', 'coin_cup']);
    const strips = [['seven', 'seven', 'seven'], ['seven', 'seven', 'seven'], ['seven', 'seven', 'seven']];
    const s = sl.createSession({ bankroll: 100000, minimum: 50, strips }, env);
    s.roundsPlayed = 9;
    sl.apply(s, { type: 'pull', lineBet: 10 }, env);
    // 5 lines of Sevens × 100 × $10 = 5000 back on a $50 stake; the $4,950 profit doubles.
    expect(s.net).toBe(4950 * 2);
    const loser = sl.createSession({ bankroll: 1000, minimum: 50, strips: [['lemon'], ['cherry'], ['bell']] }, env);
    sl.apply(loser, { type: 'pull', lineBet: 10 }, env);
    expect(loser.net).toBe(-50 + 5);
  });
});

describe('free play', () => {
  it('moves the bankroll to a table and back', () => {
    const fp = createFreePlay(null);
    fp.set({ minimum: 25 });
    const s = fp.sit('blackjack');
    expect(fp.bankroll()).toBe(10000);
    fp.act('blackjack', { type: 'bet', amount: 50 });
    while (fp.midRound('blackjack')) {
      const legal = bj.legalActions(s);
      fp.act('blackjack', legal.some((a) => a.type === 'decline') ? { type: 'decline' } : { type: 'stand' });
    }
    const summary = fp.leave('blackjack');
    expect(summary.rounds).toBe(1);
    expect(fp.state.bankroll).toBe(10000 + summary.net);
    expect(fp.seatedAt()).toBeNull();
  });

  it('saves after every action and resumes a session with item state', () => {
    const store = memory();
    const a = createFreePlay(store);
    a.setItem('hot_streak', true);
    a.setItem('rabbits_foot', true);
    a.sit('slots');
    for (let i = 0; i < 6; i++) a.act('slots', { type: 'pull', lineBet: a.session('slots').unit });
    const b = createFreePlay(store);
    expect(b.session('slots').roundsPlayed).toBe(6);
    expect(b.item('hot_streak').state).toEqual(a.item('hot_streak').state);
    expect(b.item('rabbits_foot').state.used).toBe(a.item('rabbits_foot').state.used);
    // Both continue the same way.
    const next = (fp) => fp.act('slots', { type: 'pull', lineBet: fp.session('slots').unit }).events;
    expect(next(b)).toEqual(next(a));
  });

  it('applies item setup to new sessions only', () => {
    const fp = createFreePlay(null);
    fp.setItem('lazy_dealer', true);
    fp.setItem('peek', true);
    const s = fp.sit('blackjack');
    expect(s.rules.penetration).toBe(0.9);
    expect(s.charges.peek).toBe(2);
    expect(s.pit).toBeUndefined(); // a 90% table deals its own shoe
  });
});
