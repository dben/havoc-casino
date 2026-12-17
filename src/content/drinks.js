// Drinks (docs/08-run-items.md): one-use consumables, three held at a time.
// Use any time outside a resolving round. `unlock` is 'start' unless a feat opens it
// (src/content/feats.js).
//
//   use(ctx) runs when you drink it. ctx = { run, session, caps, effects, recharge, take }.
//     take(share) takes that share of your cash and returns the amount.
//     Return a string to show, or throw an Error with the reason it can't be used now.
//   hooks: handlers registered on the 'consumable' layer while the drink's
//     effect is live. `self.state` is the effect's saved state (run.effects[id]);
//     set self.state.done = true to end it.

import { addMult, timesMult } from '../core/payout.js';
import { formatMoney } from '../core/money.js';

export const DRINK_SLOTS = 3;

export const drinks = [
  {
    id: 'espresso', name: 'Espresso', price: 150, text: '+2 rounds at this table (up to its round limit).',
    use({ session, caps }) {
      if (!session) throw new Error('Drink it at a table.');
      if (session.rounds >= caps.maxRounds) throw new Error('This table is already at its round limit.');
      session.rounds = Math.min(caps.maxRounds, session.rounds + 2);
      return `Session runs to ${session.rounds} rounds.`;
    },
  },
  {
    id: 'club_soda', name: 'Club Soda', price: 150, text: '−10 Heat.',
    use({ run }) {
      run.heat = Math.max(0, run.heat - 10);
      return 'Heat −10.';
    },
  },
  {
    id: 'martini', name: 'Martini', price: 300, text: 'Next 3 winning rounds get +1 Mult.',
    use({ effects }) {
      effects.martini = { left: 3 };
      return 'Next 3 winning rounds get +1 Mult.';
    },
    hooks: {
      'round:start': ({ self }) => { self.state.paid = false; },
      'payout:mult': ({ self, payout }) => {
        if (self.state.left <= 0 && !self.state.paid) return;
        if (!self.state.paid) {
          self.state.paid = true;
          self.state.left--;
        }
        addMult(payout, 1, 'Martini');
      },
      'round:end': ({ self }) => { if (self.state.left <= 0) self.state.done = true; },
    },
  },
  {
    id: 'whiskey_sour', name: 'Whiskey Sour', price: 300, text: 'Refunds your next losing bet. At roulette, it waits for a spin that loses money and refunds up to that loss.',
    use({ effects }) {
      effects.whiskey_sour = {};
      return 'Your next losing bet is refunded.';
    },
    // Like Rabbit's Foot: offered once a round, spent only when the refund is paid
    // (at roulette, only on a spin that lost money, up to that loss).
    hooks: {
      'round:start': ({ self }) => { self.state.offered = false; },
      'bet:lost': ({ self, bet, refund }) => {
        if (self.state.done || self.state.offered || !(bet.amount > 0)) return;
        self.state.offered = true;
        refund(bet.amount, 'Whiskey Sour', () => { self.state.done = true; });
      },
    },
  },
  {
    id: 'champagne', name: 'Champagne', price: 500, text: 'Next reward pick: +1 option and +1 rarity tier.',
    use({ effects }) {
      effects.champagne = {};
      return 'Your next reward pick is better.';
    },
  },
  {
    id: 'long_island', name: 'Long Island', price: 400, unlock: 'feat:bad_beat', text: 'Next round: ×3 Mult if it wins, or you lose double if it loses.',
    use({ effects }) {
      effects.long_island = { live: false };
      return 'Next round: ×3 or double the loss.';
    },
    hooks: {
      'round:start': ({ self }) => { self.state.live = true; },
      'payout:xmult': ({ self, payout }) => { if (self.state.live) timesMult(payout, 3, 'Long Island'); },
      'bet:lost': ({ self, bet, session, refund }) => {
        if (self.state.live && bet.amount) refund(-Math.min(bet.amount, Math.max(0, session.bankroll)), 'Long Island');
      },
      'round:end': ({ self }) => { if (self.state.live) self.state.done = true; },
    },
  },
  {
    id: 'bloody_mary', name: 'Bloody Mary', price: 250, unlock: 'feat:bar_crawl', text: 'Refills every item with limited uses at this table.',
    use({ session, recharge }) {
      if (!session) throw new Error('Drink it at a table.');
      recharge();
      return 'Uses refilled.';
    },
  },
  {
    id: 'ashes', name: 'Ashes', price: 300, unlock: 'feat:flameout', text: 'Heat to 0. Costs a tenth of your cash.',
    use({ run, take }) {
      if (run.heat <= 0) throw new Error('Nobody is watching you.');
      const paid = take(0.1);
      run.heat = 0;
      return `Heat 0. It cost ${formatMoney(paid)}.`;
    },
  },
];

for (const d of drinks) d.unlock ??= 'start';

export const DRINK_BY_ID = Object.fromEntries(drinks.map((d) => [d.id, d]));
