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
    text: 'The ball lands on this number more often: each level makes it about 20% likelier. Cheat: +1 Heat each time it lands there.',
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
    text: 'Straight-up wins on this number get +1 Mult.',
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
    text: 'When the ball lands on this number, every winning bet pays an extra table minimum.',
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
    text: 'Each Magnet also makes the numbers on either side of it on the wheel about 10% likelier.',
    game: 'roulette',
    family: 'pocket',
    rarity: 'rare',
    tags: ['roulette'],
    unlock: 'feat:four_spins',
    hooks: {
      'roulette:mods': ({ mods }) => { mods.sectorBonus += 1; },
    },
  },

  // ---------- Charms ----------
  {
    id: 'red_dress',
    name: 'Red Dress',
    text: 'Red bets get +0.15 Mult.',
    game: 'roulette',
    family: 'charm',
    rarity: 'common',
    tags: ['roulette'],
    unlock: 'start',
    hooks: {
      'payout:mult': ({ bet, payout }) => { if (bet.id === 'red') addMult(payout, 0.15, 'Red Dress'); },
    },
  },
  {
    id: 'neighbors',
    name: 'Neighbors',
    text: 'Your first straight-up bet each spin (marked NB) also pays 1:1 if the ball lands next to its number on the wheel.',
    game: 'roulette',
    family: 'charm',
    rarity: 'uncommon',
    tags: ['roulette'],
    unlock: 'start',
    hooks: {
      // A real payout (stake back plus 1:1), not a refund: never capped. Only the
      // designated straight-up (first placed) counts, or covering the wheel is a sure profit.
      'bet:lost': ({ bet, pocket, session, pay }) => {
        if (bet.designated && bet.kind === 'straight' && wheelNeighbors(session, bet.numbers[0]).includes(pocket)) pay(bet.amount * 2, 'Neighbors');
      },
    },
  },
  {
    id: 'zero_tolerance',
    name: 'Zero Tolerance',
    text: 'On 0 and 00, outside bets are returned instead of lost.',
    game: 'roulette',
    family: 'charm',
    rarity: 'rare',
    tags: ['roulette'],
    unlock: 'start',
    hooks: {
      // A push, not a win: a win let Red + Black break even on 36 pockets and pay on green.
      'roulette:covers': ({ bet, pocket, check, note }) => {
        if (!check.covered && (pocket === 0 || pocket === '00') && OUTSIDE.has(bet.kind)) {
          check.push = true;
          note(`${bet.id} returned on ${pocket}`, 'Zero Tolerance');
        }
      },
    },
  },
  {
    id: 'the_physicist',
    name: 'The Physicist',
    text: 'Magnets pull harder: about 30% likelier per level, not 20%.',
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
    text: 'A Chip, 2 per session. If its bet loses, you get half back. Refunds can\'t turn a losing spin into a winner.',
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
    text: 'A Chip, 1 per session. If its bet wins, ×2 Mult.',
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
  // ---------- M3 additions ----------
  {
    id: 'lucky_17',
    name: 'Lucky 17',
    text: '17 comes up more often on every wheel, like a free Magnet with no Heat.',
    game: 'roulette',
    family: 'charm',
    rarity: 'uncommon',
    tags: ['roulette'],
    unlock: 'feat:straight_twice',
    hooks: {
      'roulette:weights': ({ weights, pockets, mods }) => {
        const i = pockets.indexOf(17);
        if (i >= 0) weights[i] += mods.magnetWeight;
      },
    },
  },
  {
    id: 'single_zero',
    name: 'Single Zero',
    text: '00 is taped over: the ball never lands there.',
    game: 'roulette',
    family: 'charm',
    rarity: 'rare',
    tags: ['roulette'],
    unlock: 'feat:green',
    hooks: {
      'roulette:weights': ({ weights, pockets }) => {
        const i = pockets.indexOf('00');
        if (i >= 0) weights[i] = 0;
      },
    },
  },
  {
    id: 'deja_vu',
    name: 'Déjà Vu',
    text: 'Straight-up wins on the number that hit last spin get ×3 Mult.',
    game: 'roulette',
    family: 'charm',
    rarity: 'uncommon',
    tags: ['roulette'],
    unlock: 'start',
    hooks: {
      'payout:xmult': ({ session, bet, pocket, payout }) => {
        if (bet.kind === 'straight' && session.history.length && session.history.at(-1) === pocket) timesMult(payout, 3, 'Déjà Vu');
      },
    },
  },
  {
    id: 'copper_pocket',
    name: 'Copper Pocket',
    text: 'When the ball lands on this number, losing bets give back half. Refunds can\'t turn a losing spin into a winner.',
    game: 'roulette',
    family: 'pocket',
    rarity: 'common',
    tags: ['roulette'],
    unlock: 'start',
    params: { pocket: 17 },
    hooks: {
      'bet:lost': ({ self, bet, pocket, refund }) => {
        if (pocket === self.params.pocket) refund(Math.floor(bet.amount / 2), 'Copper Pocket');
      },
    },
  },
  {
    id: 'silver_chip',
    name: 'Silver Chip',
    text: 'A Chip, 3 per session. If its bet wins, it pays an extra table minimum.',
    game: 'roulette',
    family: 'chip',
    rarity: 'common',
    tags: ['roulette'],
    unlock: 'start',
    chip: 'silver',
    charges: 3,
    setup: (cfg) => { cfg.chips.silver = (cfg.chips.silver ?? 0) + 3; },
    hooks: {
      'payout:flat': ({ bet, table, payout }) => { if (bet.chip === 'silver') addFlat(payout, table.minimum, 'Silver Chip'); },
    },
  },
];
