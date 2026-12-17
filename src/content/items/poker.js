// Three Card Poker items (docs/17-sal-carmine-games.md): paytable charms and deck edits.
// Shoe Cards, Peek, Burn and a few other blackjack items also play at poker: see their
// `poker` field in blackjack.js. Schema as in blackjack.js.

import { timesMult } from '../../core/payout.js';

export const pokerItems = [
  {
    id: 'fat_pairs',
    name: 'Fat Pairs',
    text: 'Pairs pay 2 to 1 on Pair Plus.',
    game: 'poker',
    family: 'charm',
    rarity: 'uncommon',
    tags: ['poker'],
    unlock: 'start',
    setup: (cfg) => { cfg.rules.pairPlus = { ...cfg.rules.pairPlus, pair: 2 }; },
  },
  {
    id: 'flush_pin',
    name: 'Flush Pin',
    text: 'Rounds you win holding a flush or straight flush get ×2 Mult.',
    game: 'poker',
    family: 'charm',
    rarity: 'uncommon',
    tags: ['poker'],
    unlock: 'feat:flush_hour',
    hooks: {
      'payout:xmult': ({ session, category, payout }) => {
        if (session?.game === 'poker' && (category === 'flush' || category === 'straightFlush')) timesMult(payout, 2, 'Flush Pin');
      },
    },
  },
  {
    id: 'stripped_deck',
    name: 'Stripped Deck',
    text: 'The 2s come out of the poker deck: more pairs and straights.',
    game: 'poker',
    family: 'deck',
    rarity: 'common',
    tags: ['poker'],
    unlock: 'start',
    setup: (cfg) => { cfg.rules.strip = [...new Set([...(cfg.rules.strip ?? []), '2'])]; },
  },
  {
    id: 'low_bar',
    name: 'The Low Bar',
    text: 'Poker dealers qualify with Jack-high.',
    game: 'poker',
    family: 'charm',
    rarity: 'uncommon',
    tags: ['poker'],
    unlock: 'feat:no_qualify',
    setup: (cfg) => { cfg.rules.qualify = Math.min(cfg.rules.qualify ?? 12, 11); },
  },
  {
    id: 'triple_crown',
    name: 'Triple Crown',
    text: 'Three of a kind pays 100 to 1 on Pair Plus and 10 to 1 on the Ante Bonus.',
    game: 'poker',
    family: 'charm',
    rarity: 'rare',
    tags: ['poker'],
    unlock: 'feat:trips',
    setup: (cfg) => {
      cfg.rules.pairPlus = { ...cfg.rules.pairPlus, trips: 100 };
      cfg.rules.anteBonus = { ...cfg.rules.anteBonus, trips: 10 };
    },
  },
];
