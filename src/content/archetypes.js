// Sucker archetypes (docs/09-meta-progression.md). MVP ships these three.
// `start` lists item ids granted once when the candle is lit; `startingHeat` sets
// Heat then. `home` is the game that's always open on their nights. `noHighRoller` lists games the map never makes High Roller tables for.
// Unlocks are read from the profile (src/meta/profile.js): see unlockProgress.

export const SLOT_PULLS_FOR_NONNA = 30;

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
    start: ['peek', 'count_book'],
    home: 'blackjack',
    twist: 'Starts with Peek and the Count Book. Blackjack is always open. Starts at 15 Heat.',
    startingHeat: 15,
    unlock: 'beat_sal',
    unlockText: 'Beat Sal at the Act 1 blackjack table',
  },
  {
    id: 'nonna',
    name: 'Nonna Rosa',
    portrait: 'portrait.nonna',
    bankroll: 10000,
    start: ['nudge', 'v_line'],
    home: 'slots',
    twist: 'Starts with Nudge and the V Line. Slots are always open. No High Roller blackjack.',
    noHighRoller: ['blackjack'],
    unlock: 'slot_pulls',
    unlockText: `Make ${SLOT_PULLS_FOR_NONNA} paid slot pulls on your nights`,
  },
];

export const ARCHETYPE_BY_ID = Object.fromEntries(archetypes.map((a) => [a.id, a]));

/** { unlocked, have, need } for an archetype against a profile. */
export function unlockProgress(a, profile = {}) {
  if (a.unlock === 'beat_sal') return { unlocked: !!profile.salBeaten, have: profile.salBeaten ? 1 : 0, need: 1 };
  if (a.unlock === 'slot_pulls') {
    const have = profile.slotPulls ?? 0;
    return { unlocked: have >= SLOT_PULLS_FOR_NONNA, have: Math.min(have, SLOT_PULLS_FOR_NONNA), need: SLOT_PULLS_FOR_NONNA };
  }
  return { unlocked: true, have: 1, need: 1 };
}

export const isUnlocked = (id, profile) => !!ARCHETYPE_BY_ID[id] && unlockProgress(ARCHETYPE_BY_ID[id], profile).unlocked;
