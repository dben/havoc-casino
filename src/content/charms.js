// Any-game charms: passive run items. Schema in docs/14-expansion-points.md.
// Game-specific charms live with their game in src/content/items/.

import { addFlat, addMult, timesMult } from '../core/payout.js';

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
  {
    id: 'troll_doll',
    name: 'Troll Doll',
    text: '+1 Mult on the first winning round of each session.',
    game: 'any',
    family: 'charm',
    rarity: 'common',
    tags: ['any'],
    unlock: 'start',
    hooks: {
      'session:start': ({ self }) => { self.state.used = false; },
      'round:start': ({ self }) => { self.state.this = false; },
      'payout:mult': ({ self, payout }) => {
        if (self.state.used && !self.state.this) return;
        self.state.used = true;
        self.state.this = true;
        addMult(payout, 1, 'Troll Doll');
      },
    },
  },
  {
    id: 'cufflinks',
    name: 'Gold Cufflinks',
    text: '+0.25 Mult on every win.',
    game: 'any',
    family: 'charm',
    rarity: 'common',
    tags: ['any'],
    unlock: 'start',
    hooks: { 'payout:mult': ({ payout }) => addMult(payout, 0.25, 'Gold Cufflinks') },
  },
  {
    id: 'comp_card',
    name: 'Players Club Card',
    text: 'Seat fees are halved.',
    game: 'any',
    family: 'charm',
    rarity: 'common',
    tags: ['any', 'run'],
    unlock: 'start',
    hooks: { 'run:seatFee': ({ fee }) => { fee.amount = Math.floor(fee.amount / 2); } },
  },
  {
    id: 'four_leaf',
    name: 'Four-Leaf Clover',
    text: 'Every third winning round gets ×2 Mult.',
    game: 'any',
    family: 'charm',
    rarity: 'uncommon',
    tags: ['any', 'streak'],
    unlock: 'start',
    hooks: {
      'round:start': ({ self }) => { self.state.paid = false; },
      'payout:xmult': ({ self, payout }) => {
        if (!self.state.paid) {
          self.state.paid = true;
          self.state.wins = (self.state.wins ?? 0) + 1;
          self.state.hit = self.state.wins % 3 === 0;
        }
        if (self.state.hit) timesMult(payout, 2, 'Four-Leaf Clover');
      },
    },
  },
  {
    id: 'whale_watch',
    name: 'Whale Watch',
    text: 'Comps count your action ×1.5.',
    game: 'any',
    family: 'charm',
    rarity: 'uncommon',
    tags: ['any', 'run'],
    unlock: 'start',
    hooks: { 'run:comp': ({ comp }) => { comp.action = Math.floor(comp.action * 1.5); } },
  },
  {
    id: 'cool_head',
    name: 'Cool Head',
    text: 'Heat drops 5 per node moved, not 2.',
    game: 'any',
    family: 'charm',
    rarity: 'uncommon',
    tags: ['any', 'run'],
    unlock: 'start',
    hooks: { 'run:move': ({ move }) => { move.decay = Math.max(move.decay, 5); } },
  },
  {
    id: 'loaded_dice',
    name: 'Loaded Dice',
    text: '×1.5 Mult on wins of 10× the table minimum or more.',
    game: 'any',
    family: 'charm',
    rarity: 'rare',
    tags: ['any'],
    unlock: 'start',
    hooks: {
      'payout:xmult': ({ payout, table }) => {
        if (payout.base >= table.minimum * 10) timesMult(payout, 1.5, 'Loaded Dice');
      },
    },
  },
  {
    id: 'silver_dollar',
    name: 'Silver Dollar',
    text: '+1 reward option after every table.',
    game: 'any',
    family: 'charm',
    rarity: 'rare',
    tags: ['any', 'run'],
    unlock: 'start',
    hooks: { 'run:reward': ({ reward }) => { reward.count += 1; } },
  },
  {
    id: 'velvet_glove',
    name: 'Velvet Glove',
    text: 'Each winning round gets +$ equal to the table minimum. Cheat: +1 Heat each time.',
    game: 'any',
    family: 'charm',
    rarity: 'rare',
    tags: ['any', 'cheat'],
    unlock: 'start',
    hooks: {
      'round:start': ({ self }) => { self.state.paid = false; },
      'payout:flat': ({ self, payout, table, run, note }) => {
        if (self.state.paid) return;
        self.state.paid = true;
        addFlat(payout, table.minimum, 'Velvet Glove');
        run.heat += 1;
        note('+1 Heat', 'Velvet Glove');
      },
    },
  },

  // ---------- Boss charms: Sal, the Pit Boss (choose 1 of 3) ----------
  {
    id: 'sals_pen',
    name: "Sal's Pen",
    text: '+1 Mult on every win.',
    game: 'any',
    family: 'charm',
    rarity: 'legendary',
    tags: ['any', 'boss'],
    unlock: 'boss:sal',
    hooks: { 'payout:mult': ({ payout }) => addMult(payout, 1, "Sal's Pen") },
  },
  {
    id: 'pit_pass',
    name: 'Pit Pass',
    text: 'Heat gains are halved.',
    game: 'any',
    family: 'charm',
    rarity: 'legendary',
    tags: ['any', 'boss', 'run'],
    unlock: 'boss:sal',
    hooks: { 'run:heat': ({ heat }) => { heat.gain = Math.floor(heat.gain / 2); } },
  },
  {
    id: 'comp_king',
    name: 'Comp King',
    text: 'Comp ratings are one tier higher, and seat fees are waived.',
    game: 'any',
    family: 'charm',
    rarity: 'legendary',
    tags: ['any', 'boss', 'run'],
    unlock: 'boss:sal',
    hooks: {
      'run:comp': ({ comp }) => { comp.bonus += 1; },
      'run:seatFee': ({ fee }) => { fee.amount = 0; },
    },
  },

  // ---------- Stan's items (only at the Bar) ----------
  {
    id: 'stans_medal',
    name: "Stan's Medal",
    text: '+1 Pass at the Back Office.',
    game: 'any',
    family: 'aid',
    rarity: 'rare',
    tags: ['any', 'stan'],
    unlock: 'start',
  },
  {
    id: 'house_key',
    name: 'House Key',
    text: 'Your Walk Out starts with one win already counted.',
    game: 'any',
    family: 'aid',
    rarity: 'rare',
    tags: ['any', 'stan'],
    unlock: 'start',
  },
];
