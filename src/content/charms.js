// Any-game charms: passive run items. Schema in docs/14-expansion-points.md.
// Game-specific charms live with their game in src/content/items/.

import { addFlat, addMult, timesMult } from '../core/payout.js';

export const charms = [
  {
    id: 'rabbits_foot',
    name: "Rabbit's Foot",
    text: 'Refunds half your first losing bet each session. At roulette, it waits for a spin that loses money and refunds up to that loss.',
    game: 'any',
    family: 'charm',
    rarity: 'common',
    tags: ['any'],
    unlock: 'start',
    // It offers the round's first losing bet once (`offered`); it is only spent (`used`)
    // when the refund is paid. Roulette caps refunds at the spin's loss and pays nothing
    // on a spin that broke even or won, so a hedge keeps the foot for a real loss.
    hooks: {
      'session:start': ({ self }) => {
        self.state.used = false;
        self.state.offered = false;
      },
      'round:start': ({ self }) => { self.state.offered = false; },
      'bet:lost': ({ self, bet, refund }) => {
        if (self.state.used || self.state.offered || !(bet.amount > 0)) return;
        self.state.offered = true;
        refund(Math.ceil(bet.amount / 2), "Rabbit's Foot", () => { self.state.used = true; });
      },
    },
  },
  {
    id: 'lucky_penny',
    name: 'Lucky Penny',
    text: 'Each winning round pays an extra eighth of the table minimum.',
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
        addFlat(payout, Math.max(1, Math.round(table.minimum / 8)), 'Lucky Penny');
      },
    },
  },
  {
    id: 'pinky_ring',
    name: 'Pinky Ring',
    text: '+0.25 Mult on wins of 5× the table minimum or more (at roulette, the spin\'s winnings).',
    game: 'any',
    family: 'charm',
    rarity: 'common',
    tags: ['any'],
    unlock: 'start',
    hooks: {
      'payout:mult': ({ payout, table }) => {
        if (payout.base >= table.minimum * 5) addMult(payout, 0.25, 'Pinky Ring');
      },
    },
  },
  {
    id: 'troll_doll',
    name: 'Troll Doll',
    text: '+0.5 Mult on the first winning round of each session.',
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
        addMult(payout, 0.5, 'Troll Doll');
      },
    },
  },
  {
    id: 'cufflinks',
    name: 'Gold Cufflinks',
    text: '+0.1 Mult on every win.',
    game: 'any',
    family: 'charm',
    rarity: 'common',
    tags: ['any'],
    unlock: 'start',
    hooks: { 'payout:mult': ({ payout }) => addMult(payout, 0.1, 'Gold Cufflinks') },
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
    text: 'Every third winning round gets ×1.5 Mult.',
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
        if (self.state.hit) timesMult(payout, 1.5, 'Four-Leaf Clover');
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
    text: 'Heat drops 5 for each stop you move, not 2.',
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
    text: '×1.5 Mult on wins of 10× the table minimum or more (at roulette, the spin\'s winnings).',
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
    text: 'Each winning round pays an extra third of the table minimum. Cheat: +1 Heat each time.',
    game: 'any',
    family: 'charm',
    rarity: 'rare',
    tags: ['any', 'cheat'],
    unlock: 'feat:three_cheats',
    hooks: {
      'round:start': ({ self }) => { self.state.paid = false; },
      'payout:flat': ({ self, payout, table, run, note }) => {
        if (self.state.paid) return;
        self.state.paid = true;
        addFlat(payout, Math.max(1, Math.round(table.minimum / 3)), 'Velvet Glove');
        run.heat += 1;
        note('+1 Heat', 'Velvet Glove');
      },
    },
  },

  // ---------- M3 additions ----------
  {
    id: 'cheap_cigar',
    name: 'Cheap Cigar',
    text: '−3 Heat after each losing round.',
    game: 'any',
    family: 'charm',
    rarity: 'common',
    tags: ['any'],
    unlock: 'start',
    // Round scope: once per settled round whose net (after refunds) is below $0. Pushes and wins don't count.
    hooks: {
      'round:end': ({ run, net, note }) => {
        if (!(net < 0) || !run) return;
        run.heat = Math.max(0, run.heat - 3);
        note('−3 Heat', 'Cheap Cigar');
      },
    },
  },
  {
    id: 'rosary',
    name: "Grandma's Rosary",
    text: 'After 3 losing rounds in a row, the next win gets ×1.5 Mult.',
    game: 'any',
    family: 'charm',
    rarity: 'uncommon',
    tags: ['any', 'streak'],
    unlock: 'start',
    hooks: {
      'payout:xmult': ({ self, payout }) => { if ((self.state.losses ?? 0) >= 3) timesMult(payout, 1.5, "Grandma's Rosary"); },
      'round:end': ({ self, net }) => { self.state.losses = net < 0 ? (self.state.losses ?? 0) + 1 : net > 0 ? 0 : self.state.losses ?? 0; },
    },
  },
  {
    id: 'matchbook',
    name: 'Casino Matchbook',
    text: 'Gift Shops stock 1 extra charm.',
    game: 'any',
    family: 'charm',
    rarity: 'uncommon',
    tags: ['any', 'run'],
    unlock: 'start',
  },
  {
    id: 'two_dollar_watch',
    name: 'Two-Dollar Watch',
    text: 'Every table runs 2 rounds longer (up to its round limit).',
    game: 'any',
    family: 'charm',
    rarity: 'uncommon',
    tags: ['any', 'run'],
    unlock: 'start',
  },
  {
    id: 'hot_hand',
    name: 'Hot Hand',
    text: '+0.1 Mult per winning round in a row. Resets on a loss.',
    game: 'any',
    family: 'charm',
    rarity: 'uncommon',
    tags: ['any', 'streak'],
    unlock: 'start',
    hooks: {
      'session:start': ({ self }) => { self.state.streak = 0; },
      'payout:mult': ({ self, payout }) => { if (self.state.streak) addMult(payout, 0.1 * self.state.streak, 'Hot Hand'); },
      'round:end': ({ self, net }) => { if (net > 0) self.state.streak = (self.state.streak ?? 0) + 1; else if (net < 0) self.state.streak = 0; },
    },
  },
  {
    id: 'comeback_kid',
    name: 'Comeback Kid',
    text: '+0.3 Mult while your bankroll is below what you had when the act began.',
    game: 'any',
    family: 'charm',
    rarity: 'uncommon',
    tags: ['any'],
    unlock: 'feat:early_bust',
    hooks: {
      'payout:mult': ({ session, run, payout }) => {
        if (run.actStart && session && session.bankroll < run.actStart) addMult(payout, 0.3, 'Comeback Kid');
      },
    },
  },
  {
    id: 'mirror_shades',
    name: 'Mirror Shades',
    text: 'Heat never goes above 74.',
    game: 'any',
    family: 'charm',
    rarity: 'rare',
    tags: ['any', 'run'],
    unlock: 'feat:marked_rope',
  },
  {
    id: 'big_score',
    name: 'The Big Score',
    text: '×1.5 Mult on winning bets of a fifth of your bankroll or more.',
    game: 'any',
    family: 'charm',
    rarity: 'rare',
    tags: ['any'],
    unlock: 'feat:big_round',
    hooks: {
      'payout:xmult': ({ session, bet, payout }) => {
        const stake = bet?.amount ?? 0;
        if (session && stake > 0 && stake >= 0.2 * (session.bankroll + stake)) timesMult(payout, 1.5, 'The Big Score');
      },
    },
  },
  {
    id: 'wax_wings',
    name: 'Wax Wings',
    text: '+1 Mult while your bankroll is at least twice the house price.',
    game: 'any',
    family: 'charm',
    rarity: 'rare',
    tags: ['any'],
    unlock: 'feat:icarus',
    hooks: {
      'payout:mult': ({ session, run, payout }) => {
        if (session && run.housePrice && session.bankroll >= 2 * run.housePrice) addMult(payout, 1, 'Wax Wings');
      },
    },
  },

  // ---------- Boss charms: Sal, the Pit Boss (choose 1 of 3) ----------
  {
    id: 'sals_pen',
    name: "Sal's Pen",
    text: '+0.1 Mult on every win. Sal starts every Walk Out one mood calmer.',
    game: 'any',
    family: 'charm',
    rarity: 'legendary',
    tags: ['any', 'boss'],
    unlock: 'boss:sal',
    // The calmer mood is applied in run.js (walkSteps), where the Walk Out starts.
    hooks: { 'payout:mult': ({ payout }) => addMult(payout, 0.1, "Sal's Pen") },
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

  // ---------- Boss charms: Countess Valentina (choose 1 of 3) ----------
  {
    id: 'diamond_cufflinks',
    name: 'Diamond Cufflinks',
    text: '×1.25 Mult on every win in the last 2 rows of each act.',
    game: 'any',
    family: 'charm',
    rarity: 'legendary',
    tags: ['any', 'boss', 'night'],
    unlock: 'boss:valentina',
    hooks: { 'payout:xmult': ({ run, payout }) => { if ((run.row ?? 0) >= (run.rows ?? 10) - 1) timesMult(payout, 1.25, 'Diamond Cufflinks'); } },
  },
  {
    id: 'black_pearl',
    name: 'Black Pearl',
    text: '×1.5 Mult on every win at High Roller and boss tables.',
    game: 'any',
    family: 'charm',
    rarity: 'legendary',
    tags: ['any', 'boss'],
    unlock: 'boss:valentina',
    hooks: { 'payout:xmult': ({ table, payout }) => { if (['highroller', 'boss'].includes(table?.type)) timesMult(payout, 1.5, 'Black Pearl'); } },
  },
  {
    id: 'countess_ring',
    name: "The Countess's Ring",
    text: 'Seat fees are waived, and the Booth clears your Heat for free.',
    game: 'any',
    family: 'charm',
    rarity: 'legendary',
    tags: ['any', 'boss', 'run'],
    unlock: 'boss:valentina',
    hooks: { 'run:seatFee': ({ fee }) => { fee.amount = 0; } },
  },

  // ---------- Boss charms: Carmine, the Estate's Back Room (choose 1 of 3) ----------
  {
    id: 'carmines_ledger',
    name: "Carmine's Ledger",
    text: 'Markers take no vig.',
    game: 'any',
    family: 'charm',
    rarity: 'legendary',
    tags: ['any', 'boss', 'run'],
    unlock: 'boss:carmine',
    // Checked in run.js (nextAct), where vig is added.
    hooks: {},
  },
  {
    id: 'brass_knuckles',
    name: 'Brass Knuckles',
    text: '+0.2 Mult on every win.',
    game: 'any',
    family: 'charm',
    rarity: 'legendary',
    tags: ['any', 'boss'],
    unlock: 'boss:carmine',
    hooks: { 'payout:mult': ({ payout }) => addMult(payout, 0.2, 'Brass Knuckles') },
  },
  {
    id: 'carmines_cigar',
    name: "Carmine's Cigar",
    text: 'One more pick at every item table.',
    game: 'any',
    family: 'charm',
    rarity: 'legendary',
    tags: ['any', 'boss', 'run'],
    unlock: 'boss:carmine',
    hooks: { 'run:reward': ({ reward }) => { reward.count += 1; } },
  },

  // ---------- Stan's items (only at the Bar) ----------
  {
    id: 'stans_medal',
    name: "Stan's Medal",
    text: '+1 Pass when Sal deals In-Between.',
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
