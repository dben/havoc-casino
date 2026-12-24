// Blackjack items for M1: charms, Shoe Cards, Moves and the Strategy Card.
// Schema (docs/14-expansion-points.md):
//   id, name, text, game, family, rarity, tags, unlock
//   setup(config, self)  changes the session config before the session starts
//   hooks                handlers on the hook list (docs/11-tech-architecture.md)
//   charges              for Moves: uses per session

import { addFlat, addMult, timesMult } from '../../core/payout.js';

const has = (hand, sc) => hand?.cards.some((c) => c.sc === sc);
const shoeCard = (rank, suit, sc, flags = {}) => (cfg) => cfg.shoeCards.push({ rank, suit, sc, ...flags });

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
    poker: 'one dealer card shows on 10% of hands',
    hooks: {
      'bj:deal': ({ session, rng, note }) => {
        if (rng.stream('items').next() < 0.1) {
          session.holeShown = true;
          note('The dealer flashes the hole card.', "Dealer's Friend");
        }
      },
      'poker:deal': ({ session, rng, note }) => {
        if (rng.stream('items').next() < 0.1) {
          session.shown[0] = true;
          note('The dealer flashes a card.', "Dealer's Friend");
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
    poker: true,
    card: { rank: 'A', suit: 'D' },
    twin: { rank: 1, suit: 'denari', name: "Asso d'Oro", metal: 'gold' },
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
    poker: true,
    card: { rank: '10', suit: 'S' },
    twin: { rank: 7, suit: 'denari', name: 'Sette Bello', metal: 'silver' },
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
    poker: 'three 7s, this one included, pay Pair Plus twice',
    card: { rank: '7', suit: 'H' },
    twin: { rank: 7, suit: 'coppe', name: 'Sette di Coppe', metal: 'gold', text: 'a two-card 7½ holding it pays 4 to 1' },
    setup: shoeCard('7', 'H', 'lucky_seven'),
    hooks: {
      'payout:base': ({ hand, payout, session, kind, parts }) => {
        if (session?.game === 'settemezzo') {
          if (kind === 'natural' && has(hand, 'lucky_seven')) payout.base = Math.max(payout.base, hand.bet * 4);
          return;
        }
        if (session?.game === 'poker') {
          if (parts?.pairPlus && hand.cards.filter((c) => c.rank === '7').length >= 3 && has(hand, 'lucky_seven')) payout.base += parts.pairPlus;
          return;
        }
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
    poker: "see one of the dealer's three cards before you Play or Fold",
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
    poker: 'spend both uses to swap one of your cards for the next card in the deck',
    charges: 2,
    setup: (cfg) => { cfg.charges.burn = (cfg.charges.burn ?? 0) + 2; },
  },

  // ---------- Aids ----------
  {
    id: 'strategy_card',
    name: 'Strategy Card',
    text: 'A pocket chart of the best play for every hand. Open it at any blackjack table. When Sal deals In-Between, it shows the best move.',
    game: 'blackjack',
    family: 'aid',
    rarity: 'common',
    tags: ['blackjack'],
    unlock: 'start',
    poker: 'Play with Queen-6-4 or better',
  },
  {
    id: 'count_book',
    name: 'Count Book',
    text: "Counts cards for you (Hi-Lo): the running and true count at every blackjack table, and the pit shoe's true count on the map. When Sal deals In-Between, call odds from the cards left in his deck.",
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
    text: '+1 use per session on every Move you own (Peek, Burn). With Peek, one look at the next card when Sal deals In-Between.',
    game: 'blackjack',
    family: 'charm',
    rarity: 'rare',
    tags: ['blackjack'],
    unlock: 'feat:clean_sal',
    poker: true,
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
    poker: true,
    card: { rank: 'Q', suit: 'C' },
    twin: { rank: 'F', suit: 'spade', name: 'Fante di Ferro', metal: 'iron' },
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
    poker: true,
    card: { rank: 'K', suit: 'H' },
    twin: { rank: 'R', suit: 'coppe', name: 'Re di Coppe', metal: 'gold' },
    setup: shoeCard('K', 'H', 'golden_king'),
    hooks: {
      'payout:xmult': ({ hand, payout }) => { if (has(hand, 'golden_king')) timesMult(payout, 1.5, 'Golden King'); },
    },
  },

  // ---------- Legendary cards (docs/16-italian-cards.md) ----------
  // Each has a shoe face (`card`) and a mazzo face (`twin`), so it works at blackjack and
  // at Gaetano's table. None are in the first-boot pool.
  {
    id: 'devils_ace',
    name: "The Devil's Ace",
    text: 'Adds a black Ace to the shoe. Winning hands holding it get ×2 Mult. At dawn it\'s wild.',
    game: 'blackjack',
    family: 'shoe',
    rarity: 'legendary',
    tags: ['blackjack', 'legendary'],
    unlock: 'introductions',
    poker: true,
    card: { rank: 'A', suit: 'S' },
    twin: { rank: 1, suit: 'spade', name: "L'Asso del Diavolo", metal: 'legend', wild: true, text: 'wild, and the same ×2 Mult' },
    setup: shoeCard('A', 'S', 'devils_ace'),
    hooks: {
      'payout:xmult': ({ hand, payout }) => { if (has(hand, 'devils_ace')) timesMult(payout, 2, "The Devil's Ace"); },
    },
  },
  {
    id: 'stans_seven',
    name: "Stan's Lucky Seven",
    text: 'Adds Stan\'s 7 to the shoe. A hand holding it that goes bust gets the bet back.',
    game: 'blackjack',
    family: 'shoe',
    rarity: 'legendary',
    tags: ['blackjack', 'legendary'],
    unlock: 'feat:scrammed',
    poker: 'a hand holding it that loses to a qualifying dealer gets the Play bet back',
    card: { rank: '7', suit: 'C' },
    twin: { rank: 7, suit: 'bastoni', name: 'Il Sette di Stan', metal: 'legend' },
    setup: shoeCard('7', 'C', 'stans_seven'),
    hooks: {
      'bet:lost': ({ hand, bet, refund, session }) => {
        if (!has(hand, 'stans_seven')) return;
        if (session?.game === 'poker') refund(session.bets.play, "Stan's Lucky Seven");
        else if (hand.result === 'bust') refund(bet.amount, "Stan's Lucky Seven");
      },
    },
  },
  {
    id: 'marked_queen',
    name: "Sal's Marked Queen",
    text: 'Adds a marked Queen to the shoe. When it\'s dealt on the opening deal, to you or the dealer, the hole card is face up.',
    game: 'blackjack',
    family: 'shoe',
    rarity: 'legendary',
    tags: ['blackjack', 'legendary'],
    unlock: 'boss:sal:clean',
    poker: "when it's dealt, one of the dealer's cards is face up",
    card: { rank: 'Q', suit: 'D' },
    twin: { rank: 'F', suit: 'coppe', name: 'Il Fante Segnato', metal: 'legend', text: "when it's dealt or drawn, Gaetano's card is face up" },
    setup: shoeCard('Q', 'D', 'marked_queen'),
    hooks: {
      'bj:deal': ({ session, note }) => {
        if ([...session.hands[0].cards, ...session.dealer].some((c) => c.sc === 'marked_queen')) {
          session.holeShown = true;
          note('The marked Queen: the hole card is face up.', "Sal's Marked Queen");
        }
      },
      'poker:deal': ({ session, note }) => {
        const i = session.dealer.findIndex((c) => c.sc === 'marked_queen');
        if (i < 0 && !session.hand.some((c) => c.sc === 'marked_queen')) return;
        session.shown[Math.max(0, i)] = true;
        note("The marked Queen: one of the dealer's cards is face up.", "Sal's Marked Queen");
      },
      'sm:deal': ({ session, note }) => {
        if ([...session.hand, ...session.banker].some((c) => c.sc === 'marked_queen') && !session.peeked) {
          session.peeked = true;
          note("The marked Jack: Gaetano's card is face up.", "Sal's Marked Queen");
        }
      },
      'sm:card': ({ session, card, note }) => {
        if (card.sc === 'marked_queen' && !session.peeked) {
          session.peeked = true;
          note("The marked Jack: Gaetano's card is face up.", "Sal's Marked Queen");
        }
      },
    },
  },
  {
    id: 'black_queen',
    name: "Valentina's Black Queen",
    text: 'Adds a black Queen to the shoe. The first losing hand holding it at each table gets the whole bet back.',
    game: 'blackjack',
    family: 'shoe',
    rarity: 'legendary',
    tags: ['blackjack', 'legendary'],
    unlock: 'boss:valentina',
    poker: true,
    card: { rank: 'Q', suit: 'S' },
    twin: { rank: 'C', suit: 'spade', name: 'La Regina Nera', metal: 'legend' },
    setup: shoeCard('Q', 'S', 'black_queen'),
    hooks: {
      'session:start': ({ self }) => { self.state.used = false; },
      'bet:lost': ({ hand, bet, refund, self }) => {
        if (!self.state.used && has(hand, 'black_queen')) refund(bet.amount, "Valentina's Black Queen", () => { self.state.used = true; });
      },
    },
  },
  {
    id: 'la_matta_nera',
    name: 'La Matta Nera',
    text: 'Adds a black wild card to the shoe: it counts as any value from 1 to 11, whichever gives your best total. At dawn it\'s a second wild card.',
    game: 'blackjack',
    family: 'shoe',
    rarity: 'legendary',
    tags: ['blackjack', 'legendary'],
    unlock: 'feat:home_again',
    poker: 'wild, whatever makes your best hand',
    card: { rank: 'K', suit: 'S', wild: true },
    twin: { rank: 'R', suit: 'bastoni', name: 'La Matta Nera', metal: 'legend', wild: true },
    setup: shoeCard('K', 'S', 'la_matta_nera', { wild: true }),
  },
];
