import { describe, it, expect } from 'vitest';
import { createRng } from '../src/core/rng.js';
import * as bj from '../src/games/blackjack/engine.js';
import * as rl from '../src/games/roulette/engine.js';
import * as sl from '../src/games/slots/engine.js';
import { blunder, strategyChart } from '../src/games/blackjack/advice.js';
import { ITEMS, ITEM_BY_ID, busFor } from '../src/content/items/index.js';
import { createFreePlay } from '../src/play/freeplay.js';
import { DRINK_BY_ID } from '../src/content/drinks.js';

const card = (rank, suit = 'S') => ({ rank, suit });
const createWheelPockets = () => rl.createSession({ bankroll: 1, minimum: 1 }).wheel.map((p) => p.pocket);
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
      expect(ITEMS.filter((it) => it.game === g && it.family !== 'aid' && !it.unlock.startsWith('build:') && !it.tags.includes('legendary') && !it.tags.includes('infernal')).length).toBe(15);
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

  describe("generic bonuses pay on the spin's net profit", () => {
    const POCKETS = createWheelPockets();
    const tableEnv = (ids, params) => ({ ...envWith('roulette', ids, 'net', params), table: { minimum: 1000 } });
    const fresh = () => rl.createSession({ bankroll: 1e6, minimum: 1000 }); // straight-up limit $1,000
    const land = (s, pocket) => { for (const p of s.wheel) p.weight = p.pocket === pocket ? 1 : 0; };
    const spinNet = (env, pocket, bets) => {
      const s = fresh();
      land(s, pocket);
      const [e] = rl.apply(s, { type: 'spin', bets }, env);
      expect(s.bankroll - 1e6).toBe(e.net);
      return e;
    };

    it("Sal's Pen can't turn $1,000 on all 38 straight-ups into a sure profit", () => {
      const bets = POCKETS.map((n) => ({ id: `straight:${n}`, amount: 1000 }));
      for (const pocket of POCKETS) {
        const e = spinNet(tableEnv(['sals_pen']), pocket, bets);
        expect(e.net).toBe(35000 - 37000);
        expect(e.bonus).toBe(0);
      }
    });

    it("Sal's Pen can't make three dozens plus 0 and 00 a sure profit", () => {
      const bets = [1, 2, 3].map((d) => ({ id: `dozen:${d}`, amount: 12000 })).concat([{ id: 'straight:0', amount: 1000 }, { id: 'straight:00', amount: 1000 }]);
      for (const pocket of POCKETS) {
        const e = spinNet(tableEnv(['sals_pen']), pocket, bets);
        expect(e.net).toBe(-2000);
      }
    });

    it('Red + Black with Zero Tolerance and the Pen never wins or loses', () => {
      const bets = [{ id: 'red', amount: 5000 }, { id: 'black', amount: 5000 }];
      for (const pocket of POCKETS) {
        const env = tableEnv(['zero_tolerance', 'sals_pen', 'lucky_penny', 'velvet_glove']);
        const e = spinNet(env, pocket, bets);
        expect(e.net).toBe(0);
        expect(env.run.heat).toBe(0); // Velvet Glove never paid
      }
    });

    it('an ordinary single bet pays as before, with the receipt', () => {
      const env = tableEnv(['sals_pen']);
      const e = spinNet(env, 17, [{ id: 'straight:17', amount: 1000 }]);
      expect(e.net).toBe(38500);
      expect(e.results).toEqual([{ id: 'straight:17', result: 'win', amount: 35000 }]);
      expect(env.log.filter((x) => x.type === 'payout')).toEqual([
        expect.objectContaining({ base: 35000, total: 38500, label: 'Spin', sources: [{ kind: 'plus', amount: 0.1, source: "Sal's Pen" }] }),
      ]);
      expect(spinNet(tableEnv(['sals_pen']), 18, [{ id: 'straight:17', amount: 1000 }]).net).toBe(-1000);
    });

    it('a winning spin gets the bonus on what is left after its losing bets', () => {
      // 17: straight +35,000 and black +5,000, red −5,000: net 35,000, ×1.1.
      const e = spinNet(tableEnv(['sals_pen']), 17, [{ id: 'straight:17', amount: 1000 }, { id: 'black', amount: 5000 }, { id: 'red', amount: 5000 }]);
      expect(e.net).toBe(38500);
    });

    it('roulette-specific modifiers still pay per winning bet', () => {
      const env = tableEnv(['golden_chip', 'gold_leaf', 'sals_pen'], { gold_leaf: { pocket: 17 } });
      const s = rl.createSession({ bankroll: 1e6, minimum: 1000, chips: { golden: 1 } });
      land(s, 17);
      const [e] = rl.apply(s, { type: 'spin', bets: [{ id: 'straight:17', amount: 1000, chip: 'golden' }, { id: 'red', amount: 5000 }] }, env);
      // Straight: 35,000 × (1 + 1 Gold Leaf) × 2 Golden Chip = 140,000. With the Pen added to
      // its Mult as before: 35,000 × 2.1 × 2 = 147,000, so +7,000. Red loses 5,000: the
      // +7,000 is scaled to the 135,000 net of 140,000 won.
      expect(e.results[0].amount).toBe(140000);
      expect(e.net).toBe(135000 + Math.round(7000 * 135000 / 140000));
    });

    it('a flat spin bonus is independent of which winning bet was placed first', () => {
      const layout = [{ id: 'black', amount: 1000 }, { id: 'straight:17', amount: 1000, chip: 'golden' }];
      for (const bets of [layout, [...layout].reverse()]) {
        const s = rl.createSession({ bankroll: 10000, minimum: 1000, chips: { golden: 1 } });
        land(s, 17);
        const [e] = rl.apply(s, { type: 'spin', bets }, tableEnv(['lucky_penny', 'golden_chip']));
        expect(e.net).toBe(1000 + 35000 * 2 + 125);
      }
    });

    it('a lone winning bet pays exactly the single combined pipeline', () => {
      // Gold Leaf +1 and Troll Doll +0.5 add (×2.5), they don't compound (×3).
      const env = tableEnv(['gold_leaf', 'troll_doll', 'lucky_penny', 'sals_pen'], { gold_leaf: { pocket: 17 } });
      const e = spinNet(env, 17, [{ id: 'straight:17', amount: 1000 }]);
      expect(e.net).toBe(Math.round((35000 + 125) * (1 + 1 + 0.5 + 0.1)));
      // Pinky Ring reads the bet's base winnings, not winnings after Red Dress.
      const red = spinNet(tableEnv(['red_dress', 'pinky_ring']), 1, [{ id: 'red', amount: 4500 }]);
      expect(red.net).toBe(Math.round(4500 * 1.15));
      const big = spinNet(tableEnv(['red_dress', 'pinky_ring', 'loaded_dice']), 1, [{ id: 'red', amount: 10000 }]);
      expect(big.net).toBe(Math.round(10000 * 1.4 * 1.5));
    });

    it('Neighbors pays on the net but earns no generic bonus, as before', () => {
      const s = fresh();
      const [left] = rl.wheelNeighbors(s, 17);
      const env = tableEnv(['neighbors', 'sals_pen']);
      const e = spinNet(env, 17, [{ id: `straight:${left}`, amount: 1000 }]);
      expect(e.net).toBe(1000);
      // Stake back plus 1:1, logged as a payout (receipt: "Neighbors pays $2,000").
      expect(env.log).toEqual([{ type: 'pay', amount: 2000, source: 'Neighbors' }]);
    });

    it("Neighbors can't turn $1,000 on all 38 straight-ups into a sure profit", () => {
      const bets = POCKETS.map((n) => ({ id: `straight:${n}`, amount: 1000 }));
      const first = POCKETS[0];
      const sides = rl.wheelNeighbors(fresh(), first);
      for (const pocket of POCKETS) {
        const env = tableEnv(['neighbors']);
        const e = spinNet(env, pocket, bets);
        const pays = env.log.filter((l) => l.source === 'Neighbors');
        // Direct win is unchanged (+$35,000 − 37 × $1,000 = −$2,000); only the first bet's neighbors add $2,000.
        expect(pays).toEqual(sides.includes(pocket) ? [{ type: 'pay', amount: 2000, source: 'Neighbors' }] : []);
        expect(e.net).toBe(sides.includes(pocket) ? 0 : -2000);
      }
    });

    it('Neighbors pays only the first positive straight-up, chosen before the spin', () => {
      const s = fresh();
      const [a, b] = [17, 1]; // not wheel neighbors of each other
      const [aLeft] = rl.wheelNeighbors(s, a);
      const [bLeft] = rl.wheelNeighbors(s, b);
      const layout = [
        { id: 'red', amount: 1000 }, // not a straight-up: skipped
        { id: 'split:1-2', amount: 500 },
        { id: `straight:${a}`, amount: 1000 }, // designated
        { id: `straight:${b}`, amount: 1000 },
      ];
      expect(rl.designatedStraight(layout)).toBe(2);
      expect(rl.designatedStraight([{ id: 'red', amount: 1000 }])).toBe(-1);
      expect(rl.designatedStraight([{ id: 'straight:0', amount: 0 }, { id: 'straight:00', amount: 5 }])).toBe(1);
      // A non-designated straight-up's neighbor pays nothing.
      expect(rl.wheelNeighbors(s, a)).not.toContain(bLeft);
      const other = tableEnv(['neighbors']);
      spinNet(other, bLeft, layout);
      expect(other.log.filter((l) => l.source === 'Neighbors')).toEqual([]);
      const env = tableEnv(['neighbors']);
      spinNet(env, aLeft, layout);
      expect(env.log.filter((l) => l.source === 'Neighbors')).toEqual([{ type: 'pay', amount: 2000, source: 'Neighbors' }]);
      // Placing B first moves the designation.
      const swapped = tableEnv(['neighbors']);
      spinNet(swapped, bLeft, [layout[3], layout[2]]);
      expect(swapped.log.filter((l) => l.source === 'Neighbors')).toEqual([{ type: 'pay', amount: 2000, source: 'Neighbors' }]);
    });

    it('Neighbors on 0 and 00, duplicate entries, no item, and the next spin', () => {
      const s = fresh();
      for (const z of [0, '00']) {
        const [left, right] = rl.wheelNeighbors(s, z);
        for (const p of [left, right]) {
          const env = tableEnv(['neighbors']);
          spinNet(env, p, [{ id: `straight:${z}`, amount: 1000 }]);
          expect(env.log).toEqual([{ type: 'pay', amount: 2000, source: 'Neighbors' }]);
        }
      }
      // The same bet twice: only the first entry is designated, so it pays once.
      const [left] = rl.wheelNeighbors(s, 17);
      const dup = tableEnv(['neighbors']);
      spinNet(dup, left, [{ id: 'straight:17', amount: 300 }, { id: 'straight:17', amount: 700 }]);
      expect(dup.log).toEqual([{ type: 'pay', amount: 600, source: 'Neighbors' }]);
      // No item: nothing extra.
      const none = spinNet(tableEnv([]), left, [{ id: 'straight:17', amount: 1000 }]);
      expect(none.net).toBe(-1000);
      // A direct win on the designated number is a normal 35:1 win, no Neighbors payout.
      const hit = tableEnv(['neighbors']);
      expect(spinNet(hit, 17, [{ id: 'straight:17', amount: 1000 }]).net).toBe(35000);
      expect(hit.log).toEqual([]);
      // The designation is per spin: the next layout picks its own first straight-up.
      const env = tableEnv(['neighbors']);
      const t = fresh();
      const [bLeft] = rl.wheelNeighbors(t, 1);
      land(t, left);
      rl.apply(t, { type: 'spin', bets: [{ id: 'straight:17', amount: 1000 }, { id: 'straight:1', amount: 1000 }] }, env);
      land(t, bLeft);
      rl.apply(t, { type: 'spin', bets: [{ id: 'straight:1', amount: 1000 }, { id: 'straight:17', amount: 1000 }] }, env);
      expect(env.log.filter((l) => l.source === 'Neighbors').map((l) => l.amount)).toEqual([2000, 2000]);
    });

    it('pushes count toward the net before the bonus', () => {
      const z = spinNet(tableEnv(['zero_tolerance', 'sals_pen']), 0, [{ id: 'red', amount: 5000 }, { id: 'straight:0', amount: 1000 }]);
      expect(z.results.map((r) => r.result)).toEqual(['push', 'win']);
      expect(z.net).toBe(38500);
    });
  });

  describe("refunds can't make a spin profitable (docs/05 rule 4)", () => {
    const POCKETS = createWheelPockets();
    const land = (s, pocket) => { for (const p of s.wheel) p.weight = p.pocket === pocket ? 1 : 0; };
    const session = (chips) => rl.createSession({ bankroll: 1e6, minimum: 1000, rounds: 50, chips });
    /** Owned items plus an env for a $1,000 table; `owned[i].state` is the live item state. */
    const withItems = (ids, params = {}) => {
      const owned = ids.map((id) => ({ id, params: params[id], state: {} }));
      return { owned, env: { rng: createRng('refund'), hooks: busFor(owned, 'roulette'), run: { act: 1, heat: 0 }, table: { minimum: 1000 }, log: [] } };
    };
    const stateOf = (owned, id) => owned.find((e) => e.id === id).state;
    const spin = (s, env, pocket, bets) => {
      land(s, pocket);
      const before = s.bankroll;
      const [e] = rl.apply(s, { type: 'spin', bets }, env);
      expect(s.bankroll - before).toBe(e.net);
      return e;
    };
    /** The same spin with no items. */
    const plain = (pocket, bets) => spin(session(), { rng: createRng('plain') }, pocket, bets);
    const refundsIn = (env) => env.log.filter((x) => x.type === 'refund').map((x) => [x.source, x.amount]);
    const permutations = (xs) => (xs.length <= 1 ? [xs] : xs.flatMap((x, i) => permutations([...xs.slice(0, i), ...xs.slice(i + 1)]).map((p) => [x, ...p])));

    it("Rabbit's Foot can't turn Red + Black + 0 + 00 into a sure profit, in any bet order", () => {
      const layout = [{ id: 'red', amount: 10000 }, { id: 'black', amount: 10000 }, { id: 'straight:0', amount: 500 }, { id: 'straight:00', amount: 500 }];
      for (const bets of permutations(layout)) {
        for (const pocket of POCKETS) {
          const { owned, env } = withItems(['rabbits_foot']);
          const e = spin(session(), env, pocket, bets);
          const p = plain(pocket, bets);
          const first = bets[p.results.findIndex((r) => r.result === 'lose')];
          expect(p.net).toBeLessThan(0); // the layout loses on every pocket
          // The foot pays half the first losing bet, but never past the spin's loss.
          expect(e.net).toBe(p.net + Math.min(Math.ceil(first.amount / 2), -p.net));
          expect(e.net).toBeLessThanOrEqual(0);
          expect(stateOf(owned, 'rabbits_foot').used).toBe(true);
        }
      }
    });

    it("keeps Rabbit's Foot through pushes and winning or even spins, then pays a real loss", () => {
      const { owned, env } = withItems(['rabbits_foot', 'zero_tolerance']);
      const s = session();
      env.hooks.fire('session:start', { session: s });
      const foot = stateOf(owned, 'rabbits_foot');
      const hedge = [{ id: 'red', amount: 5000 }, { id: 'black', amount: 5000 }];
      for (const pocket of POCKETS) expect(spin(s, env, pocket, hedge).net).toBe(0); // even, or both pushed on green
      expect(spin(s, env, 17, [{ id: 'red', amount: 5000 }, { id: 'straight:17', amount: 1000 }]).net).toBe(30000);
      expect(foot.used).toBe(false);
      expect(refundsIn(env)).toEqual([]);
      // A real loss: half the first losing bet (red, $5,000) comes back.
      expect(spin(s, env, 17, [{ id: 'red', amount: 5000 }, { id: 'straight:5', amount: 1000 }]).net).toBe(-3500);
      expect(foot.used).toBe(true);
      expect(refundsIn(env)).toEqual([["Rabbit's Foot", 2500]]);
      // Spent for the session.
      expect(spin(s, env, 17, [{ id: 'red', amount: 5000 }]).net).toBe(-5000);
    });

    it("pays only the first losing bet on a wide loss, not the whole wheel", () => {
      const { env } = withItems(['rabbits_foot']);
      const bets = POCKETS.filter((n) => n !== 17).map((n) => ({ id: `straight:${n}`, amount: 1000 }));
      expect(spin(session(), env, 17, bets).net).toBe(-37000 + 500);
      expect(refundsIn(env)).toEqual([["Rabbit's Foot", 500]]);
    });

    it('stacks refunds up to the loss: every-loss refunds first, then one-use ones, which stay unspent if not needed', () => {
      const { owned, env } = withItems(['rabbits_foot', 'rubber_chip', 'copper_pocket'], { copper_pocket: { pocket: 17 } });
      const whiskey = {};
      env.hooks.register({ ...DRINK_BY_ID.whiskey_sour, state: whiskey }, 'consumable');
      const s = session({ rubber: 2 });
      // Lose $3,000. Rubber Chip 1,000 + Copper Pocket 1,000 + 500 = 2,500, then the foot fills the last 500.
      expect(spin(s, env, 17, [{ id: 'red', amount: 2000, chip: 'rubber' }, { id: 'straight:5', amount: 1000 }]).net).toBe(0);
      expect(refundsIn(env)).toEqual([['Rubber Chip', 1000], ['Copper Pocket', 1000], ['Copper Pocket', 500], ["Rabbit's Foot", 500]]);
      expect(stateOf(owned, 'rabbits_foot').used).toBe(true);
      expect(whiskey.done).toBeFalsy(); // nothing left to refund: the drink keeps
      // Even spin: no refunds at all, the Rubber Chip charge is still spent.
      env.log.length = 0;
      expect(spin(s, env, 17, [{ id: 'red', amount: 2000, chip: 'rubber' }, { id: 'black', amount: 2000 }]).net).toBe(0);
      expect(refundsIn(env)).toEqual([]);
      expect(s.charges.rubber).toBe(0);
      // The next real loss uses the Whiskey Sour.
      expect(spin(s, env, 18, [{ id: 'straight:5', amount: 1000 }]).net).toBe(0);
      expect(whiskey.done).toBe(true);
    });

    it('a lost hedge with Copper Pocket gets back no more than it lost', () => {
      const bets = [{ id: 'red', amount: 5000 }, { id: 'black', amount: 5000 }, { id: 'straight:0', amount: 1000 }];
      for (const pocket of POCKETS) {
        const { env } = withItems(['copper_pocket', 'rabbits_foot'], { copper_pocket: { pocket } });
        const e = spin(session(), env, pocket, bets);
        const p = plain(pocket, bets);
        expect(e.net).toBeGreaterThanOrEqual(p.net);
        expect(e.net).toBeLessThanOrEqual(Math.max(0, p.net)); // a winning spin (0) gets no refunds
        // 00: lose 11,000; Copper Pocket 2,500 + 2,500 + 500, then the foot's 2,500. Else even.
        expect(e.net).toBe(pocket === '00' ? -3000 : pocket === 0 ? 25000 : 0);
      }
    });

    it("other games refund half of Rabbit's Foot's first losing bet, uncapped", () => {
      const env = envWith('slots', ['rabbits_foot']);
      const loser = sl.createSession({ bankroll: 1000, minimum: 50, strips: [['lemon'], ['cherry'], ['bell']] }, env);
      sl.apply(loser, { type: 'pull', lineBet: 10 }, env);
      expect(loser.net).toBe(-25);
      sl.apply(loser, { type: 'pull', lineBet: 10 }, env);
      expect(loser.net).toBe(-75);
    });
  });

  it('special chips need charges and do what they say', () => {
    const env = envWith('roulette', ['rubber_chip', 'golden_chip']);
    const s = rl.createSession({ bankroll: 10000, minimum: 100, chips: { rubber: 1, golden: 1 } });
    for (const p of s.wheel) p.weight = p.pocket === 17 ? 1 : 0;
    expect(rl.validateBets(s, [{ id: 'red', amount: 100, chip: 'rubber' }, { id: 'black', amount: 100, chip: 'rubber' }])).toMatch(/rubber/);
    rl.apply(s, { type: 'spin', bets: [{ id: 'straight:17', amount: 10, chip: 'golden' }, { id: 'red', amount: 100, chip: 'rubber' }] }, env);
    // 17 is black: the straight pays 350 × 2; red loses. The spin is up $600, so the
    // Rubber Chip's refund isn't paid (refunds never take a spin above $0).
    expect(s.bankroll).toBe(10000 + 700 - 100);
    expect(s.charges).toEqual({ rubber: 0, golden: 0 });
    const lose = rl.createSession({ bankroll: 10000, minimum: 100, chips: { rubber: 1 } });
    for (const p of lose.wheel) p.weight = p.pocket === 17 ? 1 : 0;
    rl.apply(lose, { type: 'spin', bets: [{ id: 'red', amount: 100, chip: 'rubber' }] }, env);
    expect(lose.bankroll).toBe(10000 - 50);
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
