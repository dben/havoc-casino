import { describe, expect, it } from 'vitest';
import { createRng } from '../src/core/rng.js';
import * as pk from '../src/games/poker/engine.js';
import { policies, pairPlusEdge, playValue } from '../src/games/poker/policies.js';
import { ITEM_BY_ID, appliesTo, busFor, itemsFor } from '../src/content/items/index.js';
import { generateMap, isTable } from '../src/run/map.js';
import { rollRewards, ENGINES } from '../src/run/economy.js';
import { createRun } from '../src/run/run.js';

const c = (code) => {
  const suit = code.slice(-1);
  return { rank: code.slice(0, -1), suit };
};
const cards = (s) => s.split(' ').map(c);

function session(config = {}, items = []) {
  const cfg = { bankroll: 100000, minimum: 100, rules: {}, shoeCards: [], charges: {}, ...config };
  for (const it of itemsFor(items, 'poker')) it.setup?.(cfg, it);
  const s = pk.createSession(cfg);
  const env = { rng: createRng('poker-test'), hooks: busFor(items, 'poker'), run: { act: 1, heat: 0 }, table: { minimum: 100, maximum: 5000 }, log: [] };
  env.hooks.fire('session:start', { session: s, run: env.run, table: env.table, rng: env.rng, note: () => {} });
  return { s, env };
}

/** Deal a hand, then set the cards. */
function deal(s, env, hand, dealer, { ante = 100, pairPlus = 0 } = {}) {
  pk.apply(s, { type: 'bet', amount: ante, pairPlus }, env);
  s.hand = cards(hand);
  s.dealer = cards(dealer);
}
const settle = (events) => events.find((e) => e.type === 'settle');

describe('Three Card Poker on the floor: hands', () => {
  it('scores a wild card as the best hand it can make', () => {
    const wild = { rank: 'K', suit: 'S', wild: true, sc: 'la_matta_nera' };
    expect(pk.category([wild, c('AS'), c('AH')])).toBe('trips');
    expect(pk.category([wild, c('9S'), c('10S')])).toBe('straightFlush');
    expect(pk.handName([wild, c('2D'), c('7C')])).toBe('Pair of 7s');
  });

  it('qualifies the dealer at Queen-high, or Jack-high with The Low Bar', () => {
    const q = pk.qualifyScore(pk.DEFAULT_RULES);
    expect(pk.pokerScore(cards('QS 3H 2D')) >= q).toBe(true);
    expect(pk.pokerScore(cards('JS 10H 8D')) >= q).toBe(false);
    expect(pk.pokerScore(cards('JS 3H 2D')) >= pk.qualifyScore({ qualify: 11 })).toBe(true);
  });
});

describe('Three Card Poker on the floor: payouts', () => {
  it('pays Ante and Play 1:1 on a win and takes both on a loss', () => {
    const { s, env } = session();
    deal(s, env, 'KS KH 2D', 'QS 9H 4C');
    expect(settle(pk.apply(s, { type: 'play' }, env))).toMatchObject({ result: 'win', net: 200 });
    deal(s, env, 'KS 9H 2D', 'AS AH 4C');
    expect(settle(pk.apply(s, { type: 'play' }, env))).toMatchObject({ result: 'lose', net: -200 });
  });

  it('pays the Ante and pushes Play when the dealer does not qualify', () => {
    const { s, env } = session();
    deal(s, env, '4S 6H 9D', 'JS 9H 4C');
    expect(settle(pk.apply(s, { type: 'play' }, env))).toMatchObject({ result: 'noqualify', qualified: false, net: 100 });
  });

  it('pays the Ante Bonus on a losing straight, and Pair Plus even on a fold', () => {
    const { s, env } = session();
    deal(s, env, '4S 5H 6D', 'AS AH AC', { pairPlus: 100 });
    // Ante and Play lose (−200), the Ante Bonus pays 1 (+100), Pair Plus pays 6 (+600).
    expect(settle(pk.apply(s, { type: 'play' }, env))).toMatchObject({ result: 'lose', bonus: 100, pairPlusWon: 600, net: 500 });
    deal(s, env, '4S 4H 9D', 'AS AH AC', { pairPlus: 100 });
    expect(settle(pk.apply(s, { type: 'fold' }, env))).toMatchObject({ result: 'fold', pairPlusWon: 100, net: 0 });
  });

  it('needs room for the Play bet before it deals', () => {
    const { s } = session({ bankroll: 250 });
    expect(pk.validBet(s, 100)).toBe(true);
    expect(pk.validBet(s, 100, 100)).toBe(false);
    expect(pk.createSession({ bankroll: 150, minimum: 100 }).phase).toBe('over');
  });

  it('plays Queen-6-4 or better, which costs about 3.4% of the Ante', () => {
    const { s, env } = session({ rounds: Infinity });
    s.stayTo = Infinity;
    const stream = createRng('bot').stream('bot');
    for (let i = 0; i < 20000; i++) {
      pk.apply(s, policies.skilled(s, pk.legalActions(s), stream), env);
      pk.apply(s, policies.skilled(s, pk.legalActions(s), stream), env);
    }
    const perAnte = s.net / s.roundsPlayed / 100;
    expect(perAnte).toBeGreaterThan(-0.08);
    expect(perAnte).toBeLessThan(0.01);
    expect(pairPlusEdge(pk.DEFAULT_RULES)).toBeCloseTo(-0.0728, 3);
  });
});

describe('Three Card Poker on the floor: Moves', () => {
  it('Peek turns one dealer card face up, once a hand', () => {
    const { s, env } = session({ charges: { peek: 2 } });
    pk.apply(s, { type: 'bet', amount: 100 }, env);
    const e = pk.apply(s, { type: 'peek' }, env)[0];
    expect(e).toMatchObject({ type: 'peek', index: 0 });
    expect(s.shown).toEqual([true, false, false]);
    expect(pk.legalActions(s).some((a) => a.type === 'peek')).toBe(false);
    expect(playValue(s)).toBeGreaterThan(-3);
  });

  it('Burn uses two charges to swap the card you choose', () => {
    const { s, env } = session({ charges: { burn: 3 } });
    pk.apply(s, { type: 'bet', amount: 100 }, env);
    const before = s.hand.slice();
    const e = pk.apply(s, { type: 'burn', index: 1 }, env)[0];
    expect(e.out).toEqual(before[1]);
    expect(s.hand[1]).toEqual(e.card);
    expect(s.charges.burn).toBe(1);
    expect(pk.legalActions(s).some((a) => a.type === 'burn')).toBe(false);
  });
});

describe('Three Card Poker on the floor: the shared deck', () => {
  it('plays Shoe Cards and the Moves at poker, and leaves blackjack rules items behind', () => {
    for (const id of ['gilded_ace', 'silver_ten', 'golden_king', 'iron_queen', 'devils_ace', 'black_queen', 'peek', 'burn', 'card_mechanic',
      'lucky_seven', 'stans_seven', 'marked_queen', 'la_matta_nera', 'dealers_friend', 'strategy_card', 'cold_read']) {
      expect(appliesTo(ITEM_BY_ID[id], 'poker')).toBe(true);
    }
    for (const id of ['lazy_dealer', 'count_book', 'natural_talent', 'splitsville', 'five_card_charlie', 'surrender_flag', 'soft_touch', 'marked_deck']) {
      expect(appliesTo(ITEM_BY_ID[id], 'poker')).toBe(false);
    }
  });

  it('shuffles your Shoe Cards into every deck', () => {
    const { s, env } = session({}, [{ id: 'gilded_ace' }, { id: 'la_matta_nera' }]);
    pk.apply(s, { type: 'bet', amount: 100 }, env);
    expect(s.deck.filter((x) => x.sc)).toHaveLength(2);
    expect(s.deck).toHaveLength(54);
  });

  it('Iron Queen and Stan\'s Lucky Seven give money back on a hand you play and lose', () => {
    const iron = session({}, [{ id: 'iron_queen' }]);
    deal(iron.s, iron.env, 'KS 9H 2D', 'AS AH 4C');
    iron.s.hand[0] = { rank: 'Q', suit: 'C', sc: 'iron_queen' };
    // Ante and Play lose $200; the Iron Queen gives half back.
    expect(settle(pk.apply(iron.s, { type: 'play' }, iron.env)).net).toBe(-100);
    const stan = session({}, [{ id: 'stans_seven' }]);
    deal(stan.s, stan.env, 'KS 9H 2D', 'AS AH 4C');
    stan.s.hand[2] = { rank: '7', suit: 'C', sc: 'stans_seven' };
    pk.apply(stan.s, { type: 'play' }, stan.env);
    expect(stan.s.net).toBe(-100);
  });

  it('Lucky Seven pays Pair Plus twice on three 7s', () => {
    const { s, env } = session({}, [{ id: 'lucky_seven' }]);
    deal(s, env, '7S 7D 7C', 'AS KH 4C', { pairPlus: 100 });
    s.hand[2] = { rank: '7', suit: 'H', sc: 'lucky_seven' };
    const e = settle(pk.apply(s, { type: 'play' }, env));
    // Ante + Play +200, Ante Bonus 4 to 1 +400, Pair Plus 30 to 1 twice +6,000.
    expect(e.net).toBe(6600);
  });

  it('Marked Queen shows one of the dealer\'s cards when it is dealt', () => {
    const { s, env } = session({}, [{ id: 'marked_queen' }]);
    let shown = 0;
    for (let i = 0; i < 300 && !shown; i++) {
      pk.apply(s, { type: 'bet', amount: 100 }, env);
      if ([...s.hand, ...s.dealer].some((x) => x.sc === 'marked_queen')) shown = s.shown.filter(Boolean).length;
      pk.apply(s, { type: 'fold' }, env);
      s.stayTo = Infinity;
    }
    expect(shown).toBe(1);
  });
});

describe('Three Card Poker on the floor: new items', () => {
  it('changes the paytable, the deck and the qualifier', () => {
    expect(session({}, [{ id: 'fat_pairs' }]).s.rules.pairPlus.pair).toBe(2);
    expect(session({}, [{ id: 'triple_crown' }]).s.rules).toMatchObject({ pairPlus: { trips: 100 }, anteBonus: { trips: 10 } });
    expect(session({}, [{ id: 'low_bar' }]).s.rules.qualify).toBe(11);
    const { s, env } = session({}, [{ id: 'stripped_deck' }]);
    pk.apply(s, { type: 'bet', amount: 100 }, env);
    expect(s.deck.some((x) => x.rank === '2')).toBe(false);
    expect(pairPlusEdge({ ...pk.DEFAULT_RULES, pairPlus: { ...pk.DEFAULT_RULES.pairPlus, pair: 2 } })).toBeGreaterThan(0);
  });

  it('Flush Pin doubles a round won holding a flush', () => {
    const { s, env } = session({}, [{ id: 'flush_pin' }]);
    deal(s, env, '2S 7S 9S', 'QH 8D 4C');
    expect(settle(pk.apply(s, { type: 'play' }, env)).net).toBe(400);
  });
});

describe('Three Card Poker on the floor: the run', () => {
  it('puts poker tables on the map and offers Shoe Cards there', () => {
    const maps = Array.from({ length: 30 }, (_, i) => generateMap(createRng(`pk-map-${i}`).stream('map'), { act: 1 + (i % 3) }));
    for (const m of maps) expect(Object.values(m.nodes).filter((n) => isTable(n) && n.game === 'poker').length).toBeGreaterThanOrEqual(1);
    const stream = createRng('pk-rewards').stream('rewards');
    const ids = new Set();
    for (let i = 0; i < 200; i++) for (const o of rollRewards(stream, { game: 'poker', tier: 2, minimum: 100, owned: [] })) if (o.kind === 'item') ids.add(o.id);
    expect([...ids].some((id) => ITEM_BY_ID[id].game === 'poker')).toBe(true);
    expect([...ids].some((id) => ITEM_BY_ID[id].family === 'shoe')).toBe(true);
    expect([...ids].some((id) => ['lazy_dealer', 'natural_talent'].includes(id))).toBe(false);
  });

  it('plays a poker table through the run controller', () => {
    const run = createRun(null);
    let t;
    for (let i = 0; !t; i++) {
      run.start(`PK-RUN-${i}`);
      run.lightCandle();
      run.takeOffer(run.state.offers.find((o) => o !== 'wheel_remembers') ?? run.state.offers[0], 17);
      run.toFloor();
      t = Object.values(run.state.map.nodes).find((n) => n.type === 'table' && n.game === 'poker' && n.row <= 3);
    }
    const S = run.state;
    S.at = Object.values(S.map.nodes).find((n) => n.next.includes(t.id))?.id ?? null;
    run.enter(t.id);
    expect(S.session.game).toBe('poker');
    expect(ENGINES.poker.isOver(S.session)).toBe(false);
    for (let i = 0; i < S.session.minRounds; i++) {
      run.ctl.act('poker', { type: 'bet', amount: S.session.minimum });
      run.ctl.act('poker', { type: 'play' });
    }
    const summary = run.ctl.leave('poker');
    expect(summary).toMatchObject({ game: 'poker', rounds: 5 });
  });
});
