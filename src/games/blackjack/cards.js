// Card basics for blackjack (and later Three Card Poker / In-Between).

export const SUITS = ['S', 'H', 'D', 'C'];
export const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
export const SUIT_GLYPH = { S: '♠', H: '♥', D: '♦', C: '♣' };
export const isRed = (card) => card.suit === 'H' || card.suit === 'D';

export function createDeck() {
  const deck = [];
  for (const suit of SUITS) for (const rank of RANKS) deck.push({ rank, suit });
  return deck;
}

/** A shuffled shoe of n decks, drawn from the 'shoe' RNG stream. */
export function createShoe(stream, decks = 6) {
  let cards = [];
  for (let i = 0; i < decks; i++) cards = cards.concat(createDeck());
  return stream.shuffle(cards);
}

export function cardValue(rank) {
  if (rank === 'A') return 11;
  if (rank === 'J' || rank === 'Q' || rank === 'K') return 10;
  return Number(rank);
}

/**
 * Best blackjack total. `soft` is true when an ace still counts as 11.
 * A wild card (`wild: true`, La Matta Nera) counts as whatever 1–11 gives the best total,
 * which is 21 whenever the rest allows it. While it counts above 1 the hand stays soft.
 */
export function handValue(cards) {
  const wild = cards.findIndex((c) => c.wild);
  if (wild >= 0) {
    const rest = handValue(cards.filter((_, i) => i !== wild));
    let best = null;
    for (const t of rest.soft ? [rest.total, rest.total - 10] : [rest.total]) {
      const v = Math.max(1, Math.min(11, 21 - t));
      if (!best || (t + v <= 21 && (best.total > 21 || t + v > best.total))) best = { total: t + v, soft: v > 1 || (rest.soft && t === rest.total) };
    }
    return best;
  }
  let total = 0;
  let aces = 0;
  for (const c of cards) {
    total += cardValue(c.rank);
    if (c.rank === 'A') aces++;
  }
  while (total > 21 && aces > 0) {
    total -= 10;
    aces--;
  }
  return { total, soft: aces > 0 };
}

export const isBlackjack = (cards) => cards.length === 2 && handValue(cards).total === 21;
