// Charms: passive run items. Schema in docs/14-expansion-points.md.
// A few examples to establish the pattern; the MVP pool is ~40.

import { addFlat, addMult } from '../core/payout.js';

export const charms = [
  {
    id: 'rabbits_foot',
    name: "Rabbit's Foot",
    text: 'First losing bet each session is refunded.',
    rarity: 'common',
    tags: ['any'],
    unlock: 'start',
    hooks: {
      'session:start': ({ self }) => {
        self.state.used = false;
      },
      'bet:lost': ({ self, bet, refund }) => {
        if (!self.state.used) {
          refund(bet.amount);
          self.state.used = true;
        }
      },
    },
  },
  {
    id: 'lucky_penny',
    name: 'Lucky Penny',
    text: '+$25 × act on every win.',
    rarity: 'common',
    tags: ['any'],
    unlock: 'start',
    hooks: {
      'payout:flat': ({ payout, run }) => addFlat(payout, 25 * run.act, 'Lucky Penny'),
    },
  },
  {
    id: 'pinky_ring',
    name: 'Pinky Ring',
    text: '+0.5 Mult on wins of 5× the table minimum or more.',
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
