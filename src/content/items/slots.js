// Slots items for M1: controls, a grid item, a symbol edit, multipliers and a charm.

import { addMult, timesMult } from '../../core/payout.js';

export const slotsItems = [
  // ---------- Controls ----------
  {
    id: 'nudge',
    name: 'Nudge',
    text: '1 use per session. After a pull, move one reel up or down a stop.',
    game: 'slots',
    family: 'control',
    rarity: 'uncommon',
    tags: ['slots'],
    unlock: 'start',
    charges: 1,
    setup: (cfg) => { cfg.nudges += 1; },
  },
  {
    id: 'hold',
    name: 'Hold',
    text: '2 uses per session. Lock reels so they stay put on the next pull.',
    game: 'slots',
    family: 'control',
    rarity: 'common',
    tags: ['slots'],
    unlock: 'start',
    charges: 2,
    setup: (cfg) => { cfg.holds += 2; },
  },

  // ---------- Reel kit and symbols ----------
  {
    id: 'v_line',
    name: 'V Line',
    text: 'Adds a V-shaped payline. Each pull costs one more line bet.',
    game: 'slots',
    family: 'grid',
    rarity: 'common',
    tags: ['slots'],
    unlock: 'start',
    setup: (cfg) => { cfg.extraLines.push('v'); },
  },
  {
    id: 'wild_card',
    name: 'Wild Card',
    text: '+1 Wild on the middle reel.',
    game: 'slots',
    family: 'charm',
    rarity: 'rare',
    tags: ['slots'],
    unlock: 'feat:free_spins',
    setup: (cfg) => { cfg.middleAdds.wild = (cfg.middleAdds.wild ?? 0) + 1; },
  },

  // ---------- Multipliers ----------
  {
    id: 'cherry_picker',
    name: 'Cherry Picker',
    text: '+0.15 Mult on pulls that win on a Cherry line.',
    game: 'slots',
    family: 'mult',
    rarity: 'common',
    tags: ['slots'],
    unlock: 'start',
    hooks: {
      'payout:mult': ({ evaluation, payout }) => {
        if (evaluation.wins.some((w) => w.symbol === 'cherry')) addMult(payout, 0.15, 'Cherry Picker');
      },
    },
  },
  {
    id: 'top_shelf',
    name: 'Top Shelf',
    text: '+0.25 Mult on pulls where the top row wins.',
    game: 'slots',
    family: 'mult',
    rarity: 'common',
    tags: ['slots'],
    unlock: 'start',
    hooks: {
      'payout:mult': ({ evaluation, payout }) => {
        if (evaluation.wins.some((w) => w.line === 0)) addMult(payout, 0.25, 'Top Shelf');
      },
    },
  },
  {
    id: 'hot_streak',
    name: 'Hot Streak',
    text: '+0.1 Mult per winning pull in a row. Resets on a pull that pays nothing.',
    game: 'slots',
    family: 'mult',
    rarity: 'uncommon',
    tags: ['slots', 'streak'],
    unlock: 'start',
    hooks: {
      'session:start': ({ self }) => { self.state.streak = 0; },
      'payout:mult': ({ self, payout }) => {
        if (self.state.streak > 0) addMult(payout, 0.1 * self.state.streak, `Hot Streak (${self.state.streak})`);
      },
      'slots:lines': ({ self, evaluation }) => {
        self.state.pending = evaluation.pays > 0;
      },
      'round:end': ({ self }) => {
        self.state.streak = self.state.pending ? (self.state.streak ?? 0) + 1 : 0;
      },
    },
  },
  {
    id: 'tenth_pull',
    name: 'Tenth Pull',
    text: 'Every 10th pull each session gets ×2 Mult. Free spins don\'t count.',
    game: 'slots',
    family: 'mult',
    rarity: 'uncommon',
    tags: ['slots'],
    unlock: 'start',
    hooks: {
      'payout:xmult': ({ session, free, payout }) => {
        if (!free && (session.roundsPlayed + 1) % 10 === 0) timesMult(payout, 2, 'Tenth Pull');
      },
    },
  },
  {
    id: 'full_house',
    name: 'Full House',
    text: '×1.5 Mult when 3 or more lines win in one pull.',
    game: 'slots',
    family: 'mult',
    rarity: 'rare',
    tags: ['slots'],
    unlock: 'feat:three_lines',
    hooks: {
      'payout:xmult': ({ evaluation, payout }) => {
        if (evaluation.wins.length >= 3) timesMult(payout, 1.5, 'Full House');
      },
    },
  },

  // ---------- Charms ----------
  {
    id: 'coin_cup',
    name: 'Coin Cup',
    text: 'Each losing pull refunds 10% of the bet.',
    game: 'slots',
    family: 'charm',
    rarity: 'common',
    tags: ['slots'],
    unlock: 'start',
    hooks: {
      'bet:lost': ({ bet, refund }) => {
        const back = Math.floor(bet.amount / 10);
        if (back > 0) refund(back, 'Coin Cup');
      },
    },
  },
  // ---------- M3 additions ----------
  {
    id: 'lever_arm',
    name: 'Lever Arm',
    text: '+2 Nudges per session.',
    game: 'slots',
    family: 'charm',
    rarity: 'rare',
    tags: ['slots'],
    unlock: 'start',
    setup: (cfg) => { cfg.nudges += 2; },
  },
  {
    id: 'loose_machine',
    name: 'Loose Machine',
    text: 'Slot wins pay ×1.05.',
    game: 'slots',
    family: 'charm',
    rarity: 'common',
    tags: ['slots'],
    unlock: 'start',
    hooks: { 'payout:xmult': ({ payout }) => timesMult(payout, 1.05, 'Loose Machine') },
  },
  {
    id: 'zigzag_line',
    name: 'Zigzag Line',
    text: 'Adds a zigzag payline. Each pull costs one more line bet.',
    game: 'slots',
    family: 'grid',
    rarity: 'uncommon',
    tags: ['slots'],
    unlock: 'start',
    setup: (cfg) => { cfg.extraLines.push('zigzag'); },
  },
  {
    id: 'bell_ringer',
    name: 'Bell Ringer',
    text: '+0.25 Mult on pulls that win on a Bell line.',
    game: 'slots',
    family: 'mult',
    rarity: 'common',
    tags: ['slots'],
    unlock: 'start',
    hooks: {
      'payout:mult': ({ evaluation, payout }) => {
        if (evaluation.wins.some((w) => w.symbol === 'bell')) addMult(payout, 0.25, 'Bell Ringer');
      },
    },
  },
  {
    id: 'one_armed_bandit',
    name: 'One-Armed Bandit',
    text: 'Each losing pull adds +0.05 Mult to the next pull that comes out ahead.',
    game: 'slots',
    family: 'mult',
    rarity: 'rare',
    tags: ['slots', 'streak'],
    unlock: 'feat:dry_spell',
    hooks: {
      'session:start': ({ self }) => { self.state.dry = 0; },
      'payout:mult': ({ self, payout }) => { if (self.state.dry) addMult(payout, 0.05 * self.state.dry, 'One-Armed Bandit'); },
      'round:end': ({ self, net }) => { self.state.dry = net < 0 ? (self.state.dry ?? 0) + 1 : 0; },
    },
  },
];
