// Infernal items (docs/10-gaetano-and-story.md, stage 3 "Hot Streak"): one per floor game.
// They join the pool once the casino reaches corruption stage 3 (`unlock: 'stage:3'`), and
// every one is a Cheat: each trigger costs Heat. Gaetano's Behind the Glass tour gives one.

import { addMult, timesMult } from '../../core/payout.js';
import { handValue } from '../../games/blackjack/cards.js';

const infernal = (game) => ({ game, family: 'charm', rarity: 'rare', unlock: 'stage:3', tags: [game, 'infernal', 'cheat'] });
const burn = (run, note, source) => {
  if (!run) return;
  run.heat += 1;
  note?.('+1 Heat', source);
};

export const infernalItems = [
  {
    id: 'sulfur_match',
    name: 'Sulfur Match',
    text: 'Winning hands of exactly 21 get ×1.5 Mult. Cheat: +1 Heat each time.',
    ...infernal('blackjack'),
    hooks: {
      'payout:xmult': ({ hand, payout, run, note }) => {
        if (!hand?.cards || handValue(hand.cards).total !== 21) return;
        timesMult(payout, 1.5, 'Sulfur Match');
        burn(run, note, 'Sulfur Match');
      },
    },
  },
  {
    id: 'number_of_the_beast',
    name: 'Number of the Beast',
    text: 'Bet on 6: the ball lands there much more often, like two free Magnets on it. Pays nothing unless you have chips on 6. Cheat: +1 Heat whenever the ball lands on 6.',
    ...infernal('roulette'),
    hooks: {
      'roulette:weights': ({ weights, pockets, mods }) => {
        const i = pockets.indexOf(6);
        if (i >= 0) weights[i] += 2 * mods.magnetWeight;
      },
      'roulette:land': ({ pocket, run, note }) => { if (pocket === 6) burn(run, note, 'Number of the Beast'); },
    },
  },
  {
    id: 'brimstone_reel',
    name: 'Brimstone Reel',
    text: '+1 Wild on the middle reel, and pulls that win get +0.25 Mult. Cheat: +1 Heat per winning pull.',
    ...infernal('slots'),
    setup: (cfg) => { cfg.middleAdds.wild = (cfg.middleAdds.wild ?? 0) + 1; },
    hooks: {
      'payout:mult': ({ payout, run, note }) => {
        addMult(payout, 0.25, 'Brimstone Reel');
        burn(run, note, 'Brimstone Reel');
      },
    },
  },
  {
    id: 'devils_third',
    name: "The Devil's Third",
    text: 'Rounds you win holding three of a kind or a straight get ×2 Mult. Cheat: +1 Heat each time.',
    ...infernal('poker'),
    hooks: {
      'payout:xmult': ({ session, category, payout, run, note }) => {
        if (session?.game !== 'poker' || !['trips', 'straight'].includes(category)) return;
        timesMult(payout, 2, "The Devil's Third");
        burn(run, note, "The Devil's Third");
      },
    },
  },
  {
    id: 'hellfire_dice',
    name: 'Hellfire Dice',
    text: 'Every roll that shows a pair (1-1, 2-2 and so on) adds +1 Mult to your next winning roll; they stack until a roll wins. Cheat: +1 Heat for each pair spent.',
    ...infernal('craps'),
    hooks: {
      'craps:roll': ({ self, roll }) => {
        if (roll?.dice[0] === roll?.dice[1]) self.state.pairs = (self.state.pairs ?? 0) + 1;
      },
      'payout:mult': ({ self, session, payout, run, note }) => {
        const pairs = self.state.pairs ?? 0;
        if (session?.game !== 'craps' || !pairs) return;
        addMult(payout, pairs, 'Hellfire Dice');
        self.state.pairs = 0;
        for (let i = 0; i < pairs; i++) burn(run, note, 'Hellfire Dice');
      },
    },
  },
];
