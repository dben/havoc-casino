// Blackjack items for M1: charms, Shoe Cards, Moves and the Strategy Card.
// Schema (docs/14-expansion-points.md):
//   id, name, text, game, family, rarity, tags, unlock
//   setup(config, self)  changes the session config before the session starts
//   hooks                handlers on the hook list (docs/11-tech-architecture.md)
//   charges              for Moves: uses per session

import { addFlat, addMult, timesMult } from '../../core/payout.js';

const has = (hand, sc) => hand?.cards.some((c) => c.sc === sc);
const shoeCard = (rank, suit, sc) => (cfg) => cfg.shoeCards.push({ rank, suit, sc });

export const blackjackItems = [
  // ---------- Charms ----------
  {
    id: 'lazy_dealer',
    name: 'Lazy Dealer',
    text: 'Shoe penetration 90%.',
    game: 'blackjack',
    family: 'charm',
    rarity: 'common',
    tags: ['blackjack'],
    unlock: 'start',
    setup: (cfg) => { cfg.rules.penetration = 0.9; },
  },
  {
    id: 'dealers_friend',
    name: "Dealer's Friend",
    text: 'The dealer shows the hole card on 10% of hands.',
    game: 'blackjack',
    family: 'charm',
    rarity: 'common',
    tags: ['blackjack'],
    unlock: 'start',
    hooks: {
      'bj:deal': ({ session, rng, note }) => {
        if (rng.stream('items').next() < 0.1) {
          session.holeShown = true;
          note('The dealer flashes the hole card.', "Dealer's Friend");
        }
      },
    },
  },
  {
    id: 'natural_talent',
    name: 'Natural Talent',
    text: 'Blackjacks pay 2:1.',
    game: 'blackjack',
    family: 'charm',
    rarity: 'uncommon',
    tags: ['blackjack'],
    unlock: 'start',
    setup: (cfg) => { cfg.rules.blackjackPays = 2; },
  },
  {
    id: 'splitsville',
    name: 'Splitsville',
    text: 'Split hands that both win get ×2 Mult.',
    game: 'blackjack',
    family: 'charm',
    rarity: 'uncommon',
    tags: ['blackjack'],
    unlock: 'start',
    hooks: {
      'payout:xmult': ({ session, payout }) => {
        const won = (h) => h.result === 'win' || h.result === 'charlie';
        if (session.hands.length > 1 && session.hands.every(won)) timesMult(payout, 2, 'Splitsville');
      },
    },
  },
  {
    id: 'five_card_charlie',
    name: 'Five-Card Charlie',
    text: 'A 5-card hand that hasn\'t busted wins at once.',
    game: 'blackjack',
    family: 'charm',
    rarity: 'rare',
    tags: ['blackjack'],
    unlock: 'start',
    setup: (cfg) => { cfg.rules.charlie = 5; },
  },

  // ---------- Shoe Cards ----------
  {
    id: 'gilded_ace',
    name: 'Gilded Ace',
    text: 'Shoe Card (Ace). Winning hands holding it get +1 Mult.',
    game: 'blackjack',
    family: 'shoe',
    rarity: 'common',
    tags: ['blackjack'],
    unlock: 'start',
    card: { rank: 'A', suit: 'D' },
    setup: shoeCard('A', 'D', 'gilded_ace'),
    hooks: {
      'payout:mult': ({ hand, payout }) => { if (has(hand, 'gilded_ace')) addMult(payout, 1, 'Gilded Ace'); },
    },
  },
  {
    id: 'silver_ten',
    name: 'Silver Ten',
    text: 'Shoe Card (10). Winning hands holding it get +$ equal to the table minimum.',
    game: 'blackjack',
    family: 'shoe',
    rarity: 'common',
    tags: ['blackjack'],
    unlock: 'start',
    card: { rank: '10', suit: 'S' },
    setup: shoeCard('10', 'S', 'silver_ten'),
    hooks: {
      'payout:flat': ({ hand, payout, table }) => { if (has(hand, 'silver_ten')) addFlat(payout, table.minimum, 'Silver Ten'); },
    },
  },
  {
    id: 'lucky_seven',
    name: 'Lucky Seven',
    text: 'Shoe Card (7). A winning hand of three 7s with it pays 7:1.',
    game: 'blackjack',
    family: 'shoe',
    rarity: 'common',
    tags: ['blackjack'],
    unlock: 'start',
    card: { rank: '7', suit: 'H' },
    setup: shoeCard('7', 'H', 'lucky_seven'),
    hooks: {
      'payout:base': ({ hand, payout }) => {
        const sevens = hand?.cards.filter((c) => c.rank === '7').length ?? 0;
        if (sevens >= 3 && has(hand, 'lucky_seven')) payout.base = Math.max(payout.base, hand.bet * 7);
      },
    },
  },

  // ---------- Moves ----------
  {
    id: 'peek',
    name: 'Peek',
    text: "Move, 2 per session. See the dealer's hole card.",
    game: 'blackjack',
    family: 'move',
    rarity: 'common',
    tags: ['blackjack'],
    unlock: 'start',
    charges: 2,
    setup: (cfg) => { cfg.charges.peek = (cfg.charges.peek ?? 0) + 2; },
  },
  {
    id: 'burn',
    name: 'Burn',
    text: 'Move, 2 per session. Discard the top card of the shoe.',
    game: 'blackjack',
    family: 'move',
    rarity: 'common',
    tags: ['blackjack'],
    unlock: 'start',
    charges: 2,
    setup: (cfg) => { cfg.charges.burn = (cfg.charges.burn ?? 0) + 2; },
  },

  // ---------- Aids ----------
  {
    id: 'strategy_card',
    name: 'Strategy Card',
    text: 'A pocket basic-strategy chart. Open it at any blackjack table.',
    game: 'blackjack',
    family: 'aid',
    rarity: 'common',
    tags: ['blackjack'],
    unlock: 'start',
  },
];
