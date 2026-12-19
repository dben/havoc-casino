// Table quirks (docs/02-run-structure.md, "Table sessions"). Each table on the map
// rolls one. A quirk changes the session config in setup() and may add hook
// handlers, registered on the 'quirk' layer. High Roller tables draw from the
// harsh ones only.
//
//   id, name, text, game, harsh?, params?, setup?(config, self), hooks?

import { timesMult } from '../core/payout.js';

export const quirks = [
  // ---------- Blackjack ----------
  {
    id: 'h17', name: 'Dealer hits soft 17', text: 'The dealer hits soft 17.', game: 'blackjack',
    setup: (cfg) => { cfg.rules.hitSoft17 = true; },
  },
  {
    id: 'das', name: 'Double after split', text: 'You can double after splitting.', game: 'blackjack',
    setup: (cfg) => { cfg.rules.doubleAfterSplit = true; },
  },
  {
    id: 'surrender', name: 'Late surrender', text: 'Surrender half your bet after the dealer checks for blackjack.', game: 'blackjack',
    setup: (cfg) => { cfg.rules.surrender = true; },
  },
  {
    id: 'rookie', name: 'Rookie dealer', text: 'Shows the hole card 10% of the time.', game: 'blackjack',
    hooks: {
      'bj:deal': ({ session, rng }) => {
        if (rng.stream('quirks').next() < 0.1) session.holeShown = true;
      },
    },
  },
  {
    id: 'six_five', name: 'Blackjack pays 6 to 5', text: 'Naturals pay 6 to 5.', game: 'blackjack', harsh: true,
    setup: (cfg) => { cfg.rules.blackjackPays = 1.2; },
  },
  {
    id: 'eye_bj', name: 'Eye in the sky', text: '+1 Heat on every winning hand that bets 5× the minimum or more.', game: 'blackjack', harsh: true,
    hooks: {
      'bet:won': ({ bet, table, run, note }) => {
        if (bet.amount >= table.minimum * 5) {
          run.heat += 1;
          note('+1 Heat', 'Eye in the sky');
        }
      },
    },
  },

  // ---------- Roulette ----------
  {
    id: 'la_partage', name: 'La Partage', text: 'Even-money bets lose only half on 0 or 00.', game: 'roulette',
    setup: (cfg) => { cfg.rules.laPartage = true; },
  },
  {
    id: 'tight_inside', name: 'Tight inside limits', text: 'Straight-up limit is 1% of the table max.', game: 'roulette',
    setup: (cfg) => { cfg.rules.straightMaxShare = 0.01; },
  },
  {
    id: 'worn_wheel', name: 'Worn wheel', text: 'Five numbers in a row on the wheel come up a little more often.', game: 'roulette',
    params: { pocket: 0 },
    hooks: {
      'roulette:weights': ({ self, weights, pockets }) => {
        const i = pockets.indexOf(self.params.pocket);
        if (i < 0) return;
        for (let d = -2; d <= 2; d++) weights[(i + d + pockets.length) % pockets.length] += 2;
      },
    },
  },
  {
    id: 'heavy_zeros', name: 'Heavy zeros', text: '0 and 00 land twice as often.', game: 'roulette', harsh: true,
    hooks: {
      'roulette:weights': ({ weights, pockets }) => {
        for (const z of [0, '00']) {
          const i = pockets.indexOf(z);
          if (i >= 0) weights[i] *= 2;
        }
      },
    },
  },
  {
    id: 'eye_rl', name: 'Eye in the sky', text: '+2 Heat on every straight-up win.', game: 'roulette', harsh: true,
    hooks: {
      'bet:won': ({ bet, run, note }) => {
        if (bet.kind === 'straight') {
          run.heat += 2;
          note('+2 Heat', 'Eye in the sky');
        }
      },
    },
  },

  // ---------- Slots ----------
  {
    id: 'hot_machine', name: 'Hot machine', text: 'Wins pay ×1.1.', game: 'slots',
    hooks: { 'payout:xmult': ({ payout }) => timesMult(payout, 1.1, 'Hot machine') },
  },
  {
    id: 'extra_line', name: 'Extra payline', text: 'Adds the V line.', game: 'slots',
    setup: (cfg) => { if (!cfg.extraLines.includes('v')) cfg.extraLines.push('v'); },
  },
  {
    id: 'loose_wild', name: 'Loose wilds', text: '+1 Wild on the middle reel.', game: 'slots',
    setup: (cfg) => { cfg.middleAdds.wild = (cfg.middleAdds.wild ?? 0) + 1; },
  },
  {
    id: 'cold_machine', name: 'Cold machine', text: 'Wins pay ×0.85.', game: 'slots', harsh: true,
    hooks: { 'payout:xmult': ({ payout }) => timesMult(payout, 0.85, 'Cold machine') },
  },
  {
    // Ordinary harsh slots tables (tiered tables) roll this one; High Rollers never do.
    // The bank itself is the harsh part: most cabinets are set tight (docs/18-slot-banks.md).
    id: 'tight_bank', name: 'Tight bank', text: 'Most machines here are set to pay less.', game: 'slots', harsh: true, bank: 'tight',
  },
  {
    id: 'lemon_heavy', name: 'Lemon-heavy reels', text: '+2 Lemons on every reel.', game: 'slots', harsh: true,
    setup: (cfg) => { cfg.stripAdds.lemon = (cfg.stripAdds.lemon ?? 0) + 2; },
  },

  // ---------- Three Card Poker ----------
  {
    id: 'pk_flush', name: 'Flush paytable', text: 'Pair Plus pays 4 to 1 on flushes.', game: 'poker',
    setup: (cfg) => { cfg.rules.pairPlus = { ...cfg.rules.pairPlus, flush: 4 }; },
  },
  {
    id: 'pk_bonus', name: 'Big Ante Bonus', text: 'The Ante Bonus pays 2 to 1 on straights.', game: 'poker',
    setup: (cfg) => { cfg.rules.anteBonus = { ...cfg.rules.anteBonus, straight: 2 }; },
  },
  {
    id: 'pk_rookie', name: 'Rookie dealer', text: 'Shows one of the dealer\'s cards 10% of the time.', game: 'poker',
    hooks: {
      'poker:deal': ({ session, rng }) => {
        if (rng.stream('quirks').next() < 0.1) session.shown[2] = true;
      },
    },
  },
  {
    id: 'pk_short', name: 'Short Pair Plus', text: 'Pair Plus pays 4 to 1 on straights.', game: 'poker', harsh: true,
    setup: (cfg) => { cfg.rules.pairPlus = { ...cfg.rules.pairPlus, straight: 4 }; },
  },
  {
    id: 'eye_pk', name: 'Eye in the sky', text: '+1 Heat on every winning hand that antes 5× the minimum or more.', game: 'poker', harsh: true,
    hooks: {
      'bet:won': ({ session, table, run, note }) => {
        if (session.bets.ante >= table.minimum * 5) {
          run.heat += 1;
          note('+1 Heat', 'Eye in the sky');
        }
      },
    },
  },

  // ---------- Craps ----------
  {
    id: 'cr_field', name: 'Generous Field', text: 'The Field pays 3 to 1 on a 12.', game: 'craps',
    setup: (cfg) => { cfg.rules.field = { ...cfg.rules.field, 12: Math.max(3, cfg.rules.field?.[12] ?? 0) }; },
  },
  {
    id: 'cr_odds', name: 'Triple Odds', text: 'Odds up to 3× the Pass Line.', game: 'craps',
    setup: (cfg) => { cfg.rules.odds = Math.max(3, cfg.rules.odds ?? 2); },
  },
  {
    id: 'cr_hard', name: 'Easy hardways', text: 'Hard 4 and Hard 10 pay 8 to 1.', game: 'craps',
    setup: (cfg) => { cfg.rules.hard = { ...cfg.rules.hard, 4: Math.max(8, cfg.rules.hard?.[4] ?? 0), 10: Math.max(8, cfg.rules.hard?.[10] ?? 0) }; },
  },
  {
    id: 'cr_single', name: 'Single Odds', text: 'Odds only up to 1× the Pass Line.', game: 'craps', harsh: true,
    setup: (cfg) => { cfg.rules.odds = 1; },
  },
  {
    id: 'cr_short', name: 'Short Field', text: 'The Field pays only 1 to 1 on 2 and 12.', game: 'craps', harsh: true,
    setup: (cfg) => { cfg.rules.field = { ...cfg.rules.field, 2: 1, 12: 1 }; },
  },
  {
    id: 'eye_cr', name: 'Eye in the sky', text: '+1 Heat on every roll that wins 10× the minimum or more.', game: 'craps', harsh: true,
    hooks: {
      'craps:resolve': ({ net, table, run, note }) => {
        if (net >= table.minimum * 10) {
          run.heat += 1;
          note('+1 Heat', 'Eye in the sky');
        }
      },
    },
  },
];

export const QUIRK_BY_ID = Object.fromEntries(quirks.map((q) => [q.id, q]));

/** A quirk on a map node: { id, params }. Same shape as an owned item. */
export function quirkInstance(entry) {
  const def = QUIRK_BY_ID[entry.id];
  return { ...def, params: { ...def.params, ...entry.params }, state: {} };
}
