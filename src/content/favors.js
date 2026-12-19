// Favors (docs/08-run-items.md): powerful one-use help from Gaetano at his Booth, free
// up front, with a price that comes due later. You hold one at a time, and a Booth
// offers two. The run (src/run/run.js) applies each one; this file holds the words.
//
//   when:  what it does and when it fires
//   cost:  what Gaetano wants, and when
//   pocket: true if you choose a number when you take it

export const FAVORS = [
  {
    id: 'pit_boss', name: 'A Word with the Pit Boss',
    when: 'Heat goes to 0 now.',
    cost: 'Your next encounter is his errand, and you can\'t hand the bag back. Skip it all night and Respect −5.',
  },
  {
    id: 'friendly_dealer', name: 'Friendly Dealer',
    when: 'At your next blackjack table, Peek costs no Heat and can\'t get you caught.',
    cost: 'Finish that table more than 10× the minimum ahead and Respect −10.',
  },
  {
    id: 'lucky_table', name: 'Lucky Table',
    when: 'Your next table plays a friendly rule: surrender and double after split at blackjack, La Partage at roulette, wins ×1.1 at slots, dealers qualify with Jack-high at poker, the Field pays 3 to 1 on 2 and 12 at craps.',
    cost: 'Gaetano takes 10% of that table\'s winnings, rounded up.',
  },
  {
    id: 'the_fix', name: 'The Fix', pocket: true,
    when: 'Your next roulette spin lands on the number you choose.',
    cost: 'At the next Velvet Rope or dawn, Carmine takes a random charm.',
  },
];

export const FAVOR_BY_ID = Object.fromEntries(FAVORS.map((f) => [f.id, f]));
/** Friendly Dealer's line: ahead by more than this many minimums costs Respect. */
export const FRIENDLY_LIMIT = 10;
export const LUCKY_CUT = 0.1;
