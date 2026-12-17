// Techniques: three starter-and-synergy pairs, one per unlockable build.
//   The Card Sharp  marked_deck → cold_read     blackjack: read the cards, then cash in on it
//   The Mechanic    parts_bin   → flywheel      slots: keep a symbol between pulls, then get charges back
//   The Inside Man  inside_man  → dirty_money   any game: cheat cheaper at high Heat, then get paid for it
// Schema as in blackjack.js (docs/14-expansion-points.md).

import { addMult } from '../../core/payout.js';

/** Heat at which the Inside Man's pair switch on (Backed Off), and their top tier (Marked). */
export const INSIDE_HEAT = 50;
export const DIRTY_TOP_HEAT = 75;

/** Paid, non-winning slot pulls it takes to wind the Flywheel once. */
export const FLYWHEEL_TURNS = 5;
/** Spent charges the Flywheel gives back, in this order. */
const FLYWHEEL_ORDER = ['swap', 'nudge', 'hold'];

export const techniques = [
  // ---------- The Card Sharp ----------
  {
    id: 'marked_deck',
    name: 'Marked Deck',
    text: 'Aces and Kings are marked. While you play a hand, you can tell when one is the next card in the shoe.',
    game: 'blackjack',
    family: 'charm',
    rarity: 'uncommon',
    tags: ['blackjack'],
    unlock: 'build:sharp',
    // Never readable while betting (see markedNext), so it guides your play, not your bet.
    setup: (cfg) => { cfg.marked = [...(cfg.marked ?? []), 'A', 'K']; },
  },
  {
    id: 'cold_read',
    name: 'Cold Read',
    text: "Winning hands get +0.5 Mult if you saw the dealer's hole card, and +0.5 Mult for each card you drew that you saw coming.",
    game: 'blackjack',
    family: 'charm',
    rarity: 'uncommon',
    tags: ['blackjack'],
    unlock: 'build:sharp',
    poker: "+0.5 Mult on a win for each of the dealer's cards you saw before deciding",
    hooks: {
      'payout:mult': ({ session, hand, payout }) => {
        if (!hand) return;
        if (session.game === 'poker') {
          if (hand.seen) addMult(payout, 0.5 * hand.seen, `Cold Read (${hand.seen} seen)`);
          return;
        }
        if (session.peeked || session.holeShown) addMult(payout, 0.5, 'Cold Read (hole card)');
        if (hand.seen) addMult(payout, 0.5 * hand.seen, `Cold Read (${hand.seen} seen)`);
      },
    },
  },

  // ---------- The Mechanic ----------
  {
    id: 'parts_bin',
    name: 'Parts Bin',
    text: '1 use per session. After a pull, stash one symbol you can see. On a later pull, swap it back onto its reel before you collect; the symbol it replaces goes in the bin. Wilds, Coins and Sevens can\'t be stashed.',
    game: 'slots',
    family: 'control',
    rarity: 'uncommon',
    tags: ['slots'],
    unlock: 'build:mechanic',
    charges: 1,
    setup: (cfg) => { cfg.swaps = (cfg.swaps ?? 0) + 1; },
  },
  {
    id: 'flywheel',
    name: 'Flywheel',
    text: `Every ${FLYWHEEL_TURNS}th pull that pays nothing gives back one use you've spent: Parts Bin first, then Nudge, then Hold. Spent none and have no Nudge? You get one. Free spins don't count.`,
    game: 'slots',
    family: 'charm',
    rarity: 'rare',
    tags: ['slots'],
    unlock: 'build:mechanic',
    hooks: {
      'session:start': ({ self, session }) => {
        self.state.start = { ...session.charges };
        self.state.turns = 0;
      },
      'slots:lines': ({ self, evaluation }) => { self.state.paid = evaluation.pays > 0; },
      'round:end': ({ self, session, note }) => {
        // Free spins cost nothing, so they never wind it.
        if (!session.pending || session.pending.free || self.state.paid) return;
        self.state.turns = (self.state.turns ?? 0) + 1;
        if (self.state.turns % FLYWHEEL_TURNS) return;
        const start = self.state.start ?? {};
        const spent = FLYWHEEL_ORDER.find((k) => (session.charges[k] ?? 0) < (start[k] ?? 0));
        if (spent) {
          session.charges[spent]++;
          note(`+1 ${spent === 'swap' ? 'Parts Bin swap' : spent === 'nudge' ? 'Nudge' : 'Hold'}`, 'Flywheel');
        } else if (!(session.charges.nudge > 0)) {
          session.charges.nudge = 1;
          note('+1 Nudge', 'Flywheel');
        }
      },
    },
  },

  // ---------- The Inside Man ----------
  {
    id: 'inside_man',
    name: 'Inside Man',
    text: `At ${INSIDE_HEAT} Heat or more, cheats cost half their Heat (rounded up).`,
    game: 'any',
    family: 'charm',
    rarity: 'uncommon',
    tags: ['any', 'run'],
    unlock: 'build:inside',
    // The discount is applied by the run (src/run/run.js), where cheat Heat is charged.
  },
  {
    id: 'dirty_money',
    name: 'Dirty Money',
    text: `+0.3 Mult on every win while your Heat is ${INSIDE_HEAT} or more, +0.6 at ${DIRTY_TOP_HEAT} or more.`,
    game: 'any',
    family: 'charm',
    rarity: 'uncommon',
    tags: ['any'],
    unlock: 'build:inside',
    hooks: {
      'payout:mult': ({ run, payout }) => {
        const heat = run?.heat ?? 0;
        if (heat >= DIRTY_TOP_HEAT) addMult(payout, 0.6, 'Dirty Money');
        else if (heat >= INSIDE_HEAT) addMult(payout, 0.3, 'Dirty Money');
      },
    },
  },
];
