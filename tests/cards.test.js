import { describe, it, expect } from 'vitest';
import * as sm from '../src/games/settemezzo/engine.js';
import * as bj from '../src/games/blackjack/engine.js';
import { handValue as bjValue } from '../src/games/blackjack/cards.js';
import { ITEMS, ITEM_BY_ID, busFor, mazzoCard, itemsFor } from '../src/content/items/index.js';
import { rollRewards, isOpen, bossCharms } from '../src/run/economy.js';
import { createRng } from '../src/core/rng.js';

const c = (rank, suit = 'coppe', extra = {}) => ({ rank, suit, ...extra });
/** A Sette e Mezzo env whose shuffle deals `cards` in order, with the given items' hooks. */
function env(cards, ids = []) {
  const log = [];
  return {
    rng: { stream: () => ({ shuffle: () => cards.map((x) => ({ ...x })), next: () => 0.99, int: () => 0 }) },
    hooks: busFor(ids.map((id) => ({ id, state: {} })), 'settemezzo'),
    table: { minimum: 10 }, log,
  };
}
const table = () => sm.createSession({ bankroll: 1000, minimum: 10, maximum: 500, rounds: 8, minRounds: 4 });
const twin = (id) => mazzoCard(ITEM_BY_ID[id]);

describe('Italian twins', () => {
  it('every Shoe Card has a twin, and card items play at Gaetano\'s table', () => {
    const shoe = ITEMS.filter((it) => it.family === 'shoe');
    for (const it of shoe) expect(it.twin, it.id).toBeTruthy();
    const owned = shoe.map((it) => ({ id: it.id, state: {} }));
    expect(itemsFor(owned, 'settemezzo').map((it) => it.id).sort()).toEqual(shoe.map((it) => it.id).sort());
    expect(itemsFor(owned, 'roulette')).toEqual([]);
  });

  it('join the mazzo: 40 cards plus yours', () => {
    const s = sm.createSession({ bankroll: 1000, minimum: 10, mazzoCards: [twin('gilded_ace'), twin('la_matta_nera')] });
    sm.apply(s, { type: 'bet', amount: 10 }, { rng: createRng('MAZZO') });
    expect(s.deck).toHaveLength(42);
    expect(s.deck.filter((x) => x.sc).map((x) => x.sc).sort()).toEqual(['gilded_ace', 'la_matta_nera']);
  });

  it('Asso d\'Oro: a winning hand holding it gets +0.5 Mult', () => {
    const s = table();
    // You: Asso d'Oro then 6 (7); Gaetano: 5, stands. 
    const e = env([twin('gilded_ace'), c(5), c(6)], ['gilded_ace']);
    sm.apply(s, { type: 'bet', amount: 100 }, e);
    sm.apply(s, { type: 'hit' }, e);
    sm.apply(s, { type: 'stand' }, e);
    expect(s.result).toBe('win');
    expect(s.bankroll).toBe(1000 + 150);
  });

  it('Sette di Coppe: a two-card 7½ holding it pays 4 to 1', () => {
    const s = table();
    const e = env([twin('lucky_seven'), c(5), c('F')], ['lucky_seven']);
    sm.apply(s, { type: 'bet', amount: 100 }, e);
    sm.apply(s, { type: 'hit' }, e); // 7½ stands itself
    expect(s.result).toBe('natural');
    expect(s.bankroll).toBe(1000 + 400);
  });

  it('Fante di Ferro: a losing hand holding it gets half the bet back', () => {
    const s = table();
    const e = env([twin('iron_queen'), c(6), c(3)], ['iron_queen']);
    sm.apply(s, { type: 'bet', amount: 100 }, e);
    sm.apply(s, { type: 'stand' }, e);
    expect(s.result).toBe('lose');
    expect(s.bankroll).toBe(1000 - 50);
  });
});

describe('legendary cards', () => {
  it('are five, legendary, with a shoe face and a mazzo face, and none start open', () => {
    const legend = ITEMS.filter((it) => it.tags.includes('legendary'));
    expect(legend.map((it) => it.id).sort()).toEqual(['black_queen', 'devils_ace', 'la_matta_nera', 'marked_queen', 'stans_seven']);
    for (const it of legend) {
      expect(it.rarity).toBe('legendary');
      expect(it.card && it.twin).toBeTruthy();
      expect(isOpen(it)).toBe(false);
    }
  });

  it('wilds: two in the mazzo share the room; La Matta Nera makes 21 in the shoe', () => {
    const king = c('R', 'denari');
    const nera = twin('la_matta_nera');
    expect(sm.handValue([king, nera]).total).toBe(7.5);
    expect(sm.handValue([king, nera, c(5)]).total).toBe(7.5); // 5 + 2 + ½
    expect(sm.handValue([king, nera, c(7)])).toMatchObject({ total: 8, bust: true });
    const wild = { rank: 'K', suit: 'S', wild: true };
    expect(bjValue([wild, { rank: '9', suit: 'H' }]).total).toBe(20);
    expect(bjValue([wild, { rank: '10', suit: 'H' }]).total).toBe(21);
    expect(bjValue([wild, { rank: 'A', suit: 'H' }, { rank: 'K', suit: 'H' }]).total).toBe(21); // A as 1, wild 10
    expect(bjValue([wild, { rank: 'K', suit: 'H' }, { rank: 'Q', suit: 'H' }]).total).toBe(21);
    expect(bjValue([wild, { rank: 'K', suit: 'H' }, { rank: 'Q', suit: 'H' }, { rank: '5', suit: 'H' }]).total).toBe(26);
  });

  it("The Devil's Ace: wild at dawn and ×2 on a win", () => {
    const s = table();
    const e = env([twin('devils_ace'), c(5), c('F')], ['devils_ace']);
    sm.apply(s, { type: 'bet', amount: 100 }, e);
    expect(sm.handValue(s.hand).total).toBe(7);
    sm.apply(s, { type: 'stand' }, e);
    expect(s.result).toBe('win');
    expect(s.bankroll).toBe(1000 + 200);
  });

  it("Stan's Lucky Seven: a bust holding it gets the bet back", () => {
    const s = table();
    const e = env([twin('stans_seven'), c(5), c(3)], ['stans_seven']);
    sm.apply(s, { type: 'bet', amount: 100 }, e);
    sm.apply(s, { type: 'hit' }, e);
    expect(s.result).toBe('bust');
    expect(s.bankroll).toBe(1000);
  });

  it("Sal's Marked Queen: Gaetano's card face up when it's dealt; the hole card at blackjack", () => {
    const s = table();
    s.cheats = true;
    const e = env([twin('marked_queen'), c(5), c(3)], ['marked_queen']);
    sm.apply(s, { type: 'bet', amount: 100 }, e);
    expect(s.peeked).toBe(true);
    expect(sm.legalActions(s).map((a) => a.type)).not.toContain('peek');
    const q = { rank: 'Q', suit: 'D', sc: 'marked_queen' };
    const deck = [q, { rank: '9', suit: 'S' }, { rank: '5', suit: 'H' }, { rank: '7', suit: 'C' }];
    const b = bj.createSession({ bankroll: 1000, minimum: 10 }, { rng: createRng('MQ') });
    b.shoe = [...deck, ...Array.from({ length: 60 }, () => ({ rank: '2', suit: 'C' }))];
    b.pos = 0;
    b.cut = 50;
    bj.apply(b, { type: 'bet', amount: 10 }, { rng: createRng('MQ'), hooks: busFor([{ id: 'marked_queen', state: {} }], 'blackjack'), log: [] });
    expect(b.holeShown).toBe(true);
  });

  it("Valentina's Black Queen: the first losing hand holding it each table gets the whole bet back", () => {
    const owned = [{ id: 'black_queen', state: {} }];
    const run = (cards) => {
      const s = table();
      const e = { ...env(cards), hooks: busFor(owned, 'settemezzo') };
      sm.apply(s, { type: 'bet', amount: 100 }, e);
      sm.apply(s, { type: 'stand' }, e);
      return s.bankroll;
    };
    busFor(owned, 'settemezzo').fire('session:start', {});
    expect(run([twin('black_queen'), c(6)])).toBe(1000);
    expect(run([twin('black_queen'), c(6)])).toBe(900); // used for this table
    busFor(owned, 'settemezzo').fire('session:start', {});
    expect(run([twin('black_queen'), c(6)])).toBe(1000);
  });

  it("Introductions offers a legendary from outside the pool; boss charm lists hold charms only", () => {
    const seen = new Set();
    for (let i = 0; i < 40; i++) {
      const r = rollRewards(createRng(`INTRO-${i}`).stream('r'), { game: 'blackjack', tier: 1, minimum: 100, owned: [], legendary: true, highRoller: true, open: (d) => isOpen(d) });
      expect(ITEM_BY_ID[r[0].id].rarity).toBe('legendary');
      seen.add(r[0].id);
    }
    expect(seen.has('devils_ace')).toBe(true);
    for (const b of ['sal', 'valentina']) for (const id of bossCharms(b)) expect(ITEM_BY_ID[id].family).toBe('charm');
  });
});
