// Build items: three pairs, each a starter and a synergy piece for one build.
//   The Martyr      grudge, last_laugh      losing rounds charge later wins
//   The Debtor      loan_shark, credit_line carrying Gaetano's markers pays
//   The High Roller big_spender, all_in     risking a big share of your bankroll pays
//
// Money a round "lost" is always the round's net after refunds (round:end), so pushes,
// refunded losses and hedges that break even charge nothing. What a round "risks" is
// read from the session, not from bet:placed or s.action:
//   roulette   compAction(lastBets): Red against Black risks nothing, a lone bet risks it all
//   blackjack  the hands' bets after splits and doubles; insurance is a hedge and doesn't count
//   slots      the pull's stake; free spins risk nothing
//   poker      Ante, Pair Plus and the Play bet once it's made
//   craps      everything riding on the roll: the felt plus the one-roll bets
// Once-per-round money is paid on the first winning hand, so a split can't double it.

import { addFlat, addMult, timesMult } from '../../core/payout.js';
import { formatMoney } from '../../core/money.js';
import { compAction } from '../../games/roulette/engine.js';

const sum = (xs, f) => xs.reduce((a, x) => a + f(x), 0);

/** Everything this round put on the table. Hedges count in full (Martyr thresholds). */
export function roundStake(session, state = {}) {
  if (!session) return 0;
  if (session.game === 'roulette') return sum(session.lastBets ?? [], (b) => b.amount);
  if (session.game === 'blackjack') return sum(session.hands ?? [], (h) => h.bet);
  if (session.game === 'slots') return session.pending?.bet ?? 0;
  if (session.game === 'settemezzo') return session.bet ?? 0;
  if (session.game === 'poker') return (session.bets?.ante ?? 0) + (session.bets?.pairPlus ?? 0) + (session.bets?.play ?? 0);
  if (session.game === 'craps') return session.atRisk ?? 0;
  return state.placed ?? 0;
}

/** What this round can really lose. Hedges cancel (High Roller thresholds). */
export function roundRisk(session, state = {}) {
  if (session?.game === 'roulette') return session.lastBets?.length ? compAction(session.lastBets) : 0;
  return roundStake(session, state);
}

/** Bankroll before this round's stakes came out. Call from round:start. */
function bankrollBefore(session) {
  if (session.game === 'roulette') return session.bankroll + roundStake(session);
  return session.roundStart ?? session.bankroll;
}

/** Share of the bankroll this round risks (0 when unknown). */
function riskShare(session, state) {
  const before = state.before ?? 0;
  return before > 0 ? roundRisk(session, state) / before : 0;
}

/** Shared bookkeeping for items that measure a round: reset, bankroll and bet:placed. */
const roundHooks = {
  'round:start': ({ self, session }) => {
    self.state.paid = false;
    self.state.placed = 0;
    self.state.before = session ? bankrollBefore(session) : 0;
  },
  'bet:placed': ({ self, session, bet }) => {
    if (['roulette', 'blackjack', 'slots', 'poker', 'craps'].includes(session?.game)) return;
    self.state.placed = (self.state.placed ?? 0) + (bet?.amount ?? 0);
  },
};

/** Markers owed, from the run:comp context or the table. */
const owed = (ctx) => ctx.markers ?? ctx.table?.markers ?? 0;

export const GRUDGE_DIVISOR = 3; // banks a third of each loss
export const GRUDGE_CAP = 3; // table minimums
export const LAST_LAUGH_DEPTH = 2; // times this round's stake
export const LOAN_STEP = 2500;
export const LOAN_STEPS = 3;
export const CREDIT_DEEP = 7500;
export const BIG_SPENDER_SHARE = 0.25;
export const ALL_IN_SHARE = 0.5;
export const ALL_IN_CUT = 0.2;

export const stakes = [
  // ---------- The Martyr ----------
  {
    id: 'grudge',
    name: 'Grudge',
    text: 'Losing rounds bank a third of what they lost (up to 3× the table minimum). The bank pays out on your next win that bets more than the last losing round.',
    game: 'any',
    family: 'charm',
    rarity: 'common',
    tags: ['any'],
    unlock: 'build:martyr',
    status: ({ state }) => (state?.bank ? `+${formatMoney(state.bank)} · bet over ${formatMoney(state.bar ?? 0)}` : null),
    // The bank is a share of real losses, so losing small on purpose banks little,
    // and it can never pay back more than was lost. It clears when you sit down.
    // Drawback: you have to chase it. `bar` is the stake of the last losing round that
    // fed the bank, and only a winning round that stakes more (hedges counted in full,
    // doubles and splits included) cashes it. Flat minimum bets never collect.
    hooks: {
      'session:start': ({ self }) => {
        self.state.bank = 0;
        self.state.bar = 0;
      },
      'round:start': ({ self }) => {
        self.state.paid = false;
        self.state.placed = 0;
      },
      'bet:placed': roundHooks['bet:placed'],
      'payout:flat': ({ self, session, payout }) => {
        if (self.state.paid || !(self.state.bank > 0)) return;
        if (!(roundStake(session, self.state) > (self.state.bar ?? 0))) return;
        self.state.paid = true;
        addFlat(payout, self.state.bank, 'Grudge');
        self.state.bank = 0;
        self.state.bar = 0;
      },
      'round:end': ({ self, net, session, table }) => {
        if (!(net < 0)) return;
        const cap = GRUDGE_CAP * (table?.minimum ?? 0);
        self.state.bank = Math.min(cap, (self.state.bank ?? 0) + Math.ceil(-net / GRUDGE_DIVISOR));
        self.state.bar = roundStake(session, self.state);
      },
    },
  },
  {
    id: 'last_laugh',
    name: 'Last Laugh',
    text: '×1.5 Mult on a win, if you\'ve lost at least twice that round\'s bet since your last win.',
    game: 'any',
    family: 'charm',
    rarity: 'uncommon',
    tags: ['any', 'streak'],
    unlock: 'build:martyr',
    status: ({ state }) => (state?.down ? `≤${formatMoney(Math.floor(state.down / 2))}` : null),
    // `down` is net money lost since the last winning round. It must cover twice what
    // this round stakes (hedges counted in full), so a small loss can't arm a big bet.
    // Grudge's +$ lands before Mult, so Last Laugh multiplies it too.
    hooks: {
      'session:start': ({ self }) => { self.state.down = 0; },
      'round:start': ({ self }) => {
        self.state.checked = false;
        self.state.hit = false;
        self.state.placed = 0;
      },
      'bet:placed': roundHooks['bet:placed'],
      'payout:xmult': ({ self, session, payout }) => {
        if (!self.state.checked) {
          self.state.checked = true;
          const stake = roundStake(session, self.state);
          self.state.hit = stake > 0 && (self.state.down ?? 0) >= LAST_LAUGH_DEPTH * stake;
        }
        if (self.state.hit) timesMult(payout, 1.5, 'Last Laugh');
      },
      'round:end': ({ self, net }) => {
        if (self.state.hit || net > 0) self.state.down = 0;
        if (net < 0) self.state.down = (self.state.down ?? 0) - net;
      },
    },
  },

  // ---------- The Debtor ----------
  {
    id: 'loan_shark',
    name: 'Loan Shark',
    text: '+0.1 Mult on wins for every $2,500 in markers you owe Gaetano (up to +0.3).',
    game: 'any',
    family: 'charm',
    rarity: 'common',
    tags: ['any', 'run'],
    unlock: 'build:debtor',
    hooks: {
      'payout:mult': ({ payout, table }) => {
        const steps = Math.min(LOAN_STEPS, Math.floor((table?.markers ?? 0) / LOAN_STEP));
        if (steps > 0) addMult(payout, steps / 10, 'Loan Shark');
      },
    },
  },
  {
    id: 'credit_line',
    name: 'Line of Credit',
    text: 'While you owe Gaetano $7,500 or more in markers, comps count your action ×2.',
    game: 'any',
    family: 'charm',
    rarity: 'uncommon',
    tags: ['any', 'run'],
    unlock: 'build:debtor',
    hooks: {
      'run:comp': (ctx) => {
        if (owed(ctx) >= CREDIT_DEEP) ctx.comp.action = Math.floor(ctx.comp.action * 2);
      },
    },
  },

  // ---------- The High Roller ----------
  {
    id: 'big_spender',
    name: 'Big Spender',
    text: '+0.3 Mult on winning rounds where you risk a quarter of your bankroll or more.',
    game: 'any',
    family: 'charm',
    rarity: 'common',
    tags: ['any'],
    unlock: 'build:roller',
    hooks: {
      ...roundHooks,
      'payout:mult': ({ self, session, payout }) => {
        if (riskShare(session, self.state) >= BIG_SPENDER_SHARE) addMult(payout, 0.3, 'Big Spender');
      },
    },
  },
  {
    id: 'all_in',
    name: 'All In',
    text: 'Winning rounds where you risk half your bankroll or more pay an extra fifth of what you risked.',
    game: 'any',
    family: 'charm',
    rarity: 'uncommon',
    tags: ['any'],
    unlock: 'build:roller',
    // Paid once per round. The +$ goes through Mult, so Big Spender raises it.
    hooks: {
      ...roundHooks,
      'payout:flat': ({ self, session, payout }) => {
        if (self.state.paid || riskShare(session, self.state) < ALL_IN_SHARE) return;
        self.state.paid = true;
        addFlat(payout, Math.round(roundRisk(session, self.state) * ALL_IN_CUT), 'All In');
      },
    },
  },
];
