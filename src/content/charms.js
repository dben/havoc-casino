// Any-game charms: passive run items. Schema in docs/14-expansion-points.md.
// Game-specific charms live with their game in src/content/items/.

import { addFlat, addMult } from '../core/payout.js';

export const charms = [
  {
    id: 'rabbits_foot',
    name: "Rabbit's Foot",
    text: 'First losing bet each session is refunded.',
    game: 'any',
    family: 'charm',
    rarity: 'common',
    tags: ['any'],
    unlock: 'start',
    hooks: {
      'session:start': ({ self }) => {
        self.state.used = false;
      },
      'bet:lost': ({ self, bet, refund }) => {
        if (!self.state.used && bet.amount > 0) {
          refund(bet.amount, "Rabbit's Foot");
          self.state.used = true;
        }
      },
    },
  },
  {
    id: 'lucky_penny',
    name: 'Lucky Penny',
    text: 'Each winning round gets +$ equal to a quarter of the table minimum.',
    game: 'any',
    family: 'charm',
    rarity: 'common',
    tags: ['any'],
    unlock: 'start',
    // Tied to the table minimum so it weighs the same at $25 slots and a $1,000 table,
    // and paid once per round so covering many numbers or splitting doesn't multiply it.
    hooks: {
      'round:start': ({ self }) => { self.state.paid = false; },
      'payout:flat': ({ self, payout, table }) => {
        if (self.state.paid) return;
        self.state.paid = true;
        addFlat(payout, Math.max(1, Math.round(table.minimum / 4)), 'Lucky Penny');
      },
    },
  },
  {
    id: 'pinky_ring',
    name: 'Pinky Ring',
    text: '+0.5 Mult on wins of 5× the table minimum or more.',
    game: 'any',
    family: 'charm',
    rarity: 'common',
    tags: ['any'],
    unlock: 'start',
    hooks: {
      'payout:mult': ({ payout, table }) => {
        if (payout.base >= table.minimum * 5) addMult(payout, 0.5, 'Pinky Ring');
      },
    },
  },
];
