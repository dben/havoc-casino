// Gaetano's Terms (docs/09-meta-progression.md, section 6): difficulty past the top house.
// A character who has won the Estate (tier 4) can take Terms at any house. Each level adds
// its rule and keeps every lower one. Rules are read where they apply (src/run/run.js and
// src/run/map.js) through `termsAt(level, n)`; this list is the order and the wording.
//
// Expands via: append a level with its rule, then read it where it bites. Keep the order:
// a player's highest Terms won is saved by level number.

export const TERMS = [
  { level: 1, name: 'A Tighter Rope', text: 'Velvet Ropes ask 10% more.' },
  { level: 2, name: 'Family Rates', text: 'Markers take 35% vig, not 25%.' },
  { level: 3, name: 'Short Comps', text: 'One fewer reward option after every table (never fewer than one).' },
  { level: 4, name: 'Known Face', text: 'You start the night with 10 Heat.' },
  { level: 5, name: 'Gift Shop Markup', text: 'The Gift Shop charges 20% more.' },
  { level: 6, name: 'Long Memory', text: 'Heat cools by 1 per stop, not 2.' },
  { level: 7, name: 'Double Trouble', text: 'High Roller tables roll two harsh quirks.' },
  { level: 8, name: 'Raised Limits', text: 'Table minimums are 25% higher.' },
  { level: 9, name: 'Boss Stakes', text: 'Bosses play at 15% of your bankroll, not 10%.' },
  { level: 10, name: 'Six to Five', text: 'Blackjacks pay 6 to 5 unless an item says otherwise.' },
  { level: 11, name: 'Tight Machines', text: 'Slot pays are 3% lower.' },
  { level: 12, name: 'Short Pockets', text: 'One charm slot fewer.' },
  { level: 13, name: 'The Eye', text: 'Encounters have a 1 in 4 chance to be a security sweep.' },
  { level: 14, name: 'Last Call', text: 'No Bar is promised on the last row of an act.' },
  { level: 15, name: 'The Cut', text: 'At dawn, Gaetano takes 10% of what you won tonight.' },
];

export const TERMS_MAX = TERMS.length;
/** Is the night's Terms level at least `n`? */
export const termsAt = (level, n) => (level ?? 0) >= n;
/** Clout for a night at this Terms level: +10% per level. */
export const termsClout = (level) => 1 + 0.1 * (level ?? 0);
