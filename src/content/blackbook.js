// The Black Book (docs/09-meta-progression.md): Gaetano's little book of contacts. Each
// node is a person who helps you on every night after you buy it with Clout. The run
// reads the book at the shrine (src/run/run.js) and applies each node's effect.
//
// Fields: branch, tier (1–3, or 'key' for keystones), cost in Clout, `needs` (node ids,
// any one of which must be bought first; by default any node one tier lower in the same
// branch), `who` (the contact) and `text` (the effect).
// Keystones need a Deed as well as Clout. A Deed comes with the first win at each house
// from tier 2 up, with any character (src/meta/profile.js).

export const BRANCHES = [
  { id: 'shoe', name: 'The Shoe', game: 'blackjack' },
  { id: 'wheel', name: 'The Wheel', game: 'roulette' },
  { id: 'reels', name: 'The Reels', game: 'slots' },
  { id: 'hustle', name: 'The Hustle', game: 'any' },
];

export const BOOK = [
  // ---------- The Shoe ----------
  { id: 'pocket_chart', branch: 'shoe', tier: 1, cost: 20, who: 'A pit clerk', text: 'Start each night with the Strategy Card.' },
  { id: 'floor_man', branch: 'shoe', tier: 1, cost: 30, who: 'The floor man', text: 'Late surrender at every pit table.' },
  { id: 'soft_rules', branch: 'shoe', tier: 1, cost: 40, who: 'A retired dealer', text: 'Double after splitting at every pit table.' },
  { id: 'old_deck', branch: 'shoe', tier: 2, cost: 80, who: 'A card shark\'s widow', text: 'Start each night with a random common Shoe Card.' },
  { id: 'dealers_habit', branch: 'shoe', tier: 2, cost: 110, who: 'A dealer who owes you', text: 'Start each night with Peek.' },
  { id: 'count_book', branch: 'shoe', tier: 3, cost: 220, who: 'An MIT dropout', text: 'Start each night with the Count Book.' },
  { id: 'open_hand', branch: 'shoe', tier: 'key', cost: 400, deed: 1, who: 'The shift manager', text: 'One table per act deals with both dealer cards face up.' },

  // ---------- The Wheel ----------
  { id: 'la_partage', branch: 'wheel', tier: 1, cost: 30, who: 'A French croupier', text: 'La Partage at every roulette table: even-money bets lose half on 0 and 00.' },
  { id: 'big_board', branch: 'wheel', tier: 1, cost: 40, who: 'The table games manager', text: 'Straight-up limit 3% of the table max (was 2%).' },
  { id: 'lodestone', branch: 'wheel', tier: 2, cost: 90, who: 'A wheel mechanic', text: 'Start each night with a Magnet on a random number.' },
  { id: 'long_memory', branch: 'wheel', tier: 2, cost: 100, who: 'A regular with a notebook', text: 'Roulette boards show the last 60 spins when you sit down (was 36).' },
  { id: 'croupiers_tell', branch: 'wheel', tier: 3, cost: 250, who: 'The croupiers\' union rep', text: 'See the croupier\'s habit at every roulette table.' },
  { id: 'engineer', branch: 'wheel', tier: 'key', cost: 450, deed: 1, who: 'The Engineer', text: 'Magnets go up to level 7.' },

  // ---------- The Reels ----------
  { id: 'v_line', branch: 'reels', tier: 1, cost: 30, who: 'A slot tech', text: 'Every machine adds the V line.' },
  { id: 'lemon_squeezer', branch: 'reels', tier: 1, cost: 30, who: 'The night janitor', text: 'One Lemon is gone from every reel, every night.' },
  { id: 'hold_button', branch: 'reels', tier: 2, cost: 80, who: 'A bored attendant', text: '+1 Hold at every slot bank.' },
  { id: 'loose_1', branch: 'reels', tier: 2, cost: 90, who: 'The slot floor supervisor', text: 'Slot wins pay ×1.02.' },
  { id: 'nudge_button', branch: 'reels', tier: 3, cost: 180, who: 'The repair shop', text: '+1 Nudge at every slot bank.' },
  { id: 'loose_2', branch: 'reels', tier: 3, cost: 200, needs: ['loose_1'], who: 'The slot director', text: 'Slot wins pay ×1.04 (replaces ×1.02).' },
  { id: 'repairman', branch: 'reels', tier: 'key', cost: 400, deed: 1, who: 'The Repairman', text: 'Shows how every cabinet in a slot bank is set: Easy, Medium or Hard.' },

  // ---------- The Hustle ----------
  { id: 'seed_1', branch: 'hustle', tier: 1, cost: 30, who: 'Your cousin', text: 'Start with $1,000 more.' },
  { id: 'one_for_road', branch: 'hustle', tier: 1, cost: 20, who: 'A cocktail waitress', text: 'Start each night with a random drink.' },
  { id: 'restocker', branch: 'hustle', tier: 1, cost: 20, who: 'The stock boy', text: 'Gift Shop rerolls cost half.' },
  { id: 'shop_friend', branch: 'hustle', tier: 1, cost: 40, who: 'The Gift Shop clerk', text: 'Gift Shop prices 10% off.' },
  { id: 'seed_2', branch: 'hustle', tier: 2, cost: 80, needs: ['seed_1'], who: 'Your ex', text: 'Start with another $1,000.' },
  { id: 'coat_check', branch: 'hustle', tier: 2, cost: 80, who: 'The coat check', text: '+1 drink slot.' },
  { id: 'off_the_books', branch: 'hustle', tier: 2, cost: 100, who: 'A security guard', text: 'Heat drops 3 per stop (was 2).' },
  { id: 'deep_pockets', branch: 'hustle', tier: 2, cost: 120, who: 'A tailor', text: '+1 charm slot.' },
  { id: 'seed_3', branch: 'hustle', tier: 3, cost: 200, needs: ['seed_2'], who: 'Your landlord, somehow', text: 'Start with another $1,000.' },
  { id: 'comp_desk', branch: 'hustle', tier: 3, cost: 250, who: 'The host at the comp desk', text: '+1 reward option after every table.' },
  { id: 'deeper_pockets', branch: 'hustle', tier: 3, cost: 300, needs: ['deep_pockets'], who: 'A better tailor', text: 'Another +1 charm slot.' },
  { id: 'old_friends', branch: 'hustle', tier: 'key', cost: 450, deed: 1, who: 'Old Friends', text: 'Start each night with a choice of 1 of 3 uncommon charms.' },
];

/** Contacts from the Reels branch that keep slots open every night (docs/02-run-structure.md, "Tonight's games"). */
export const REELS_FOR_SLOTS = 3;
export const reelsContacts = (bought = []) => BOOK.filter((n) => n.branch === 'reels' && bought.includes(n.id)).length;
export const slotsAlwaysOpen = (bought) => reelsContacts(bought) >= REELS_FOR_SLOTS;

export const NODE_BY_ID = Object.fromEntries(BOOK.map((n) => [n.id, n]));

/** Nodes any one of which must be bought before this one. Empty for tier 1. */
export function needsFor(node) {
  if (node.needs) return node.needs;
  const below = node.tier === 'key' ? 3 : node.tier - 1;
  if (below < 1) return [];
  return BOOK.filter((n) => n.branch === node.branch && n.tier === below).map((n) => n.id);
}

/**
 * Can this node be bought now? { ok, why } against the bought ids, Clout and Deeds.
 */
export function canBuy(node, bought, clout, deeds = 0) {
  if (bought.includes(node.id)) return { ok: false, why: 'In your book' };
  if (node.deed && deeds < node.deed) return { ok: false, why: 'Needs a Deed (first win at the Colonial or above)' };
  const needs = needsFor(node);
  if (needs.length && !needs.some((id) => bought.includes(id))) {
    return { ok: false, why: `Needs ${needs.length === 1 ? NODE_BY_ID[needs[0]].who : `a tier ${NODE_BY_ID[needs[0]].tier} contact`}` };
  }
  if (clout < node.cost) return { ok: false, why: `${node.cost} Clout` };
  return { ok: true, why: null };
}
