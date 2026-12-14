// Sucker archetypes (docs/09-meta-progression.md). MVP ships these three.

export const archetypes = [
  {
    id: 'regular',
    name: 'The Regular',
    portrait: 'portrait.regular',
    bankroll: 10000,
    start: [],
    twist: 'No bonuses, no drawbacks.',
    unlock: 'start',
  },
  {
    id: 'exdealer',
    name: 'The Ex-Dealer',
    portrait: 'portrait.exdealer',
    bankroll: 10000,
    start: ['move:peek', 'blackbook:count_book'],
    twist: 'Starts with Peek and the Count Book. Starts at 15 Heat.',
    startingHeat: 15,
    unlock: 'feat:win_any_run',
  },
  {
    id: 'nonna',
    name: 'Nonna Rosa',
    portrait: 'portrait.nonna',
    bankroll: 10000,
    start: ['symbol:clover', 'symbol:clover', 'reelkit:v_line'],
    twist: 'Two Clovers and an extra payline. No High Roller blackjack.',
    unlock: 'feat:slot_pulls_100',
  },
];
