// Roulette items for M1: charms, pocket mods and special chips.
// Pocket mods carry params ({ pocket, level }) chosen when you get them.

import { addFlat, addMult, timesMult } from '../../core/payout.js';
import { wheelNeighbors } from '../../games/roulette/engine.js';

const OUTSIDE = new Set(['even', 'dozen', 'column']);
const idx = (pockets, pocket) => pockets.indexOf(pocket);

export const rouletteItems = [
  // ---------- Pocket mods ----------
  {
    id: 'magnet',
    name: 'Magnet',
    text: 'Pocket mod. +2 weight per level on one pocket (+20% chance each). Cheat: +1 Heat when the ball lands there.',
    game: 'roulette',
    family: 'pocket',
    rarity: 'common',
    tags: ['roulette', 'cheat'],
    unlock: 'start',
    params: { pocket: 17, level: 1 },
    hooks: {
      'roulette:weights': ({ self, weights, pockets, mods }) => {
        const i = idx(pockets, self.params.pocket);
        if (i < 0) return;
        weights[i] += mods.magnetWeight * self.params.level;
        if (mods.sectorBonus) {
          const n = pockets.length;
          weights[(i + 1) % n] += mods.sectorBonus;
          weights[(i - 1 + n) % n] += mods.sectorBonus;
        }
      },
      'roulette:land': ({ self, pocket, run, note }) => {
        if (pocket === self.params.pocket) {
          run.heat += 1;
          note('+1 Heat', 'Magnet');
        }
      },
    },
  },
  {
    id: 'gold_leaf',
    name: 'Gold Leaf',
    text: 'Pocket mod. Straight-up wins on this pocket get +1 Mult.',
    game: 'roulette',
    family: 'pocket',
    rarity: 'common',
    tags: ['roulette'],
    unlock: 'start',
    params: { pocket: 17 },
    hooks: {
      'payout:mult': ({ self, bet, pocket, payout }) => {
        if (bet.kind === 'straight' && pocket === self.params.pocket) addMult(payout, 1, 'Gold Leaf');
      },
    },
  },
  {
    id: 'lucky_charm_pocket',
    name: 'Lucky Charm Pocket',
    text: 'Pocket mod. When the ball lands here, every winning bet gets +$ equal to the table minimum.',
    game: 'roulette',
    family: 'pocket',
    rarity: 'uncommon',
    tags: ['roulette'],
    unlock: 'start',
    params: { pocket: 17 },
    hooks: {
      'payout:flat': ({ self, pocket, payout, table }) => {
        if (pocket === self.params.pocket) addFlat(payout, table.minimum, 'Lucky Charm Pocket');
      },
    },
  },
  {
    id: 'hot_sector',
    name: 'Hot Sector',
    text: 'Pocket mod. Every Magnet also gives +1 weight to both of its neighbors on the wheel.',
    game: 'roulette',
    family: 'pocket',
    rarity: 'rare',
    tags: ['roulette'],
    unlock: 'start',
    hooks: {
      'roulette:mods': ({ mods }) => { mods.sectorBonus += 1; },
    },
  },

  // ---------- Charms ----------
  {
    id: 'red_dress',
    name: 'Red Dress',
    text: 'Red bets get +0.5 Mult.',
    game: 'roulette',
    family: 'charm',
    rarity: 'common',
    tags: ['roulette'],
    unlock: 'start',
    hooks: {
      'payout:mult': ({ bet, payout }) => { if (bet.id === 'red') addMult(payout, 0.5, 'Red Dress'); },
    },
  },
  {
    id: 'neighbors',
    name: 'Neighbors',
    text: 'A straight-up bet also pays 1:1 when the ball lands right next to its number on the wheel.',
    game: 'roulette',
    family: 'charm',
    rarity: 'uncommon',
    tags: ['roulette'],
    unlock: 'start',
    hooks: {
      'bet:lost': ({ bet, pocket, session, refund }) => {
        if (bet.kind === 'straight' && wheelNeighbors(session, bet.numbers[0]).includes(pocket)) refund(bet.amount * 2, 'Neighbors');
      },
    },
  },
  {
    id: 'zero_tolerance',
    name: 'Zero Tolerance',
    text: '0 and 00 count as wins for every outside bet.',
    game: 'roulette',
    family: 'charm',
    rarity: 'rare',
    tags: ['roulette'],
    unlock: 'start',
    hooks: {
      'roulette:covers': ({ bet, pocket, check, note }) => {
        if (!check.covered && (pocket === 0 || pocket === '00') && OUTSIDE.has(bet.kind)) {
          check.covered = true;
          note(`${bet.id} wins on ${pocket}`, 'Zero Tolerance');
        }
      },
    },
  },
  {
    id: 'the_physicist',
    name: 'The Physicist',
    text: 'Magnets give +3 weight per level instead of +2.',
    game: 'roulette',
    family: 'charm',
    rarity: 'rare',
    tags: ['roulette'],
    unlock: 'start',
    hooks: {
      'roulette:mods': ({ mods }) => { mods.magnetWeight = 3; },
    },
  },

  // ---------- Special chips ----------
  {
    id: 'rubber_chip',
    name: 'Rubber Chip',
    text: 'Chip, 2 per session. If the bet it sits on loses, refund half.',
    game: 'roulette',
    family: 'chip',
    rarity: 'common',
    tags: ['roulette'],
    unlock: 'start',
    chip: 'rubber',
    charges: 2,
    setup: (cfg) => { cfg.chips.rubber = (cfg.chips.rubber ?? 0) + 2; },
    hooks: {
      'bet:lost': ({ bet, refund }) => { if (bet.chip === 'rubber') refund(Math.floor(bet.amount / 2), 'Rubber Chip'); },
    },
  },
  {
    id: 'golden_chip',
    name: 'Golden Chip',
    text: 'Chip, 1 per session. If the bet it sits on wins, ×2 Mult.',
    game: 'roulette',
    family: 'chip',
    rarity: 'uncommon',
    tags: ['roulette'],
    unlock: 'start',
    chip: 'golden',
    charges: 1,
    setup: (cfg) => { cfg.chips.golden = (cfg.chips.golden ?? 0) + 1; },
    hooks: {
      'payout:xmult': ({ bet, payout }) => { if (bet.chip === 'golden') timesMult(payout, 2, 'Golden Chip'); },
    },
  },
];
