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
    text: 'The dealer deals 90% of the shoe before reshuffling, not 75%.',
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
    unlock: 'feat:back_to_back',
    setup: (cfg) => { cfg.rules.blackjackPays = 2; },
  },
  {
    id: 'splitsville',
    name: 'Splitsville',
    text: 'When both split hands win, they get ×2 Mult.',
    game: 'blackjack',
    family: 'charm',
    rarity: 'uncommon',
    tags: ['blackjack'],
    unlock: 'feat:split_sweep',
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
    text: 'A 5-card hand that hasn\'t busted wins on the spot.',
    game: 'blackjack',
    family: 'charm',
    rarity: 'rare',
    tags: ['blackjack'],
    unlock: 'feat:five_cards',
    setup: (cfg) => { cfg.rules.charlie = 5; },
  },

  // ---------- Shoe Cards ----------
  {
    id: 'gilded_ace',
    name: 'Gilded Ace',
    text: 'Adds a gold Ace to the shoe. Winning hands holding it get +0.5 Mult.',
    game: 'blackjack',
    family: 'shoe',
    rarity: 'common',
    tags: ['blackjack'],
    unlock: 'start',
    card: { rank: 'A', suit: 'D' },
    setup: shoeCard('A', 'D', 'gilded_ace'),
    hooks: {
      'payout:mult': ({ hand, payout }) => { if (has(hand, 'gilded_ace')) addMult(payout, 0.5, 'Gilded Ace'); },
    },
  },
  {
    id: 'silver_ten',
    name: 'Silver Ten',
    text: 'Adds a silver 10 to the shoe. Winning hands holding it pay an extra table minimum.',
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
    text: 'Adds a lucky 7 to the shoe. A winning hand with three 7s, this one included, pays 7:1.',
    game: 'blackjack',
    family: 'shoe',
    rarity: 'common',
    tags: ['blackjack'],
    unlock: 'feat:three_card_21',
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
    text: "2 uses per session. See the dealer's hole card.",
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
    text: '2 uses per session. Throw away the top card of the shoe.',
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
    text: 'A pocket chart of the best play for every hand. Open it at any blackjack table.',
    game: 'blackjack',
    family: 'aid',
    rarity: 'common',
    tags: ['blackjack'],
    unlock: 'start',
  },
  {
    id: 'count_book',
    name: 'Count Book',
    text: "Counts cards for you (Hi-Lo): the running and true count at every blackjack table, and the pit shoe's true count on the map.",
    game: 'blackjack',
    family: 'aid',
    rarity: 'uncommon',
    tags: ['blackjack'],
    unlock: 'start',
  },
  // ---------- M3 additions ----------
  {
    id: 'card_mechanic',
    name: 'Card Mechanic',
    text: '+1 use per session on every Move you own (Peek, Burn).',
    game: 'blackjack',
    family: 'charm',
    rarity: 'rare',
    tags: ['blackjack'],
    unlock: 'feat:clean_sal',
    hooks: {
      'session:start': ({ session }) => {
        for (const k of Object.keys(session.charges)) if (session.charges[k] > 0) session.charges[k] += 1;
      },
    },
  },
  {
    id: 'surrender_flag',
    name: 'White Flag',
    text: 'Late surrender at every table: give up a hand and get half the bet back.',
    game: 'blackjack',
    family: 'charm',
    rarity: 'common',
    tags: ['blackjack'],
    unlock: 'start',
    setup: (cfg) => { cfg.rules.surrender = true; },
  },
  {
    id: 'soft_touch',
    name: 'Soft Touch',
    text: 'Dealers stand on soft 17, even Sal and Gaetano.',
    game: 'blackjack',
    family: 'charm',
    rarity: 'uncommon',
    tags: ['blackjack'],
    unlock: 'start',
    setup: (cfg) => { cfg.rules.hitSoft17 = false; },
  },
  {
    id: 'iron_queen',
    name: 'Iron Queen',
    text: 'Adds an iron Queen to the shoe. A losing hand holding it gets half the bet back.',
    game: 'blackjack',
    family: 'shoe',
    rarity: 'common',
    tags: ['blackjack'],
    unlock: 'start',
    card: { rank: 'Q', suit: 'C' },
    setup: shoeCard('Q', 'C', 'iron_queen'),
    hooks: {
      'bet:lost': ({ hand, bet, refund }) => { if (has(hand, 'iron_queen')) refund(Math.floor(bet.amount / 2), 'Iron Queen'); },
    },
  },
  {
    id: 'golden_king',
    name: 'Golden King',
    text: 'Adds a gold King to the shoe. Winning hands holding it get ×1.5 Mult.',
    game: 'blackjack',
    family: 'shoe',
    rarity: 'uncommon',
    tags: ['blackjack'],
    unlock: 'start',
    card: { rank: 'K', suit: 'H' },
    setup: shoeCard('K', 'H', 'golden_king'),
    hooks: {
      'payout:xmult': ({ hand, payout }) => { if (has(hand, 'golden_king')) timesMult(payout, 1.5, 'Golden King'); },
    },
  },
];
