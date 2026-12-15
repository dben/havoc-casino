// Shared table-screen plumbing: sitting down, the session-over dialog, the item panel.
import { h } from './dom.js';
import { modal, money } from './widgets.js';
import { GAME_NAMES, tableFor } from '../play/freeplay.js';
import { itemsFor } from '../content/items/index.js';

/**
 * Sit at a table if possible. Returns { session } or { block } (a dialog explaining why not).
 */
export function seat(fp, game, go) {
  const other = fp.seatedAt();
  if (other && other !== game && fp.midRound(other)) {
    return { block: modal('Hand in progress', h('p', {}, `Finish the round at ${GAME_NAMES[other]} first.`),
      [[`Back to ${GAME_NAMES[other]}`, () => go(other)]]) };
  }
  if (!fp.session(game) && (fp.seatedAt() ? fp.bankroll() : fp.state.bankroll) < tableFor(fp.state, game).minimum) {
    return { block: modal('Short on chips', h('p', {}, `You need ${money(tableFor(fp.state, game).minimum)} to play here. Reset your bankroll in Free Play.`),
      [['Free Play', () => go('freeplay')]]) };
  }
  return { session: fp.sit(game) };
}

const UNIT = { blackjack: 'hands', roulette: 'spins', slots: 'pulls' };

export function summaryModal(summary, { again, leave }) {
  const sign = summary.net > 0 ? 'Up' : summary.net < 0 ? 'Down' : 'Even';
  return modal('Session over', h('div', { class: 'col' },
    h('p', {}, `${summary.rounds} ${UNIT[summary.game]}. ${sign}${summary.net ? ` ${money(Math.abs(summary.net))}` : ''}.`),
    h('p', { class: 'small' }, `Total wagered ${money(summary.action)}.`)),
  [['Play again', again], ['Free Play', leave]]);
}

/** Owned items that apply to this game (game items first, then any-game charms). */
export const tableItems = (fp, game) => itemsFor(fp.state.items, game).sort((a, b) => (a.game === 'any') - (b.game === 'any'));

/** "3 of 8 (cap 12)" */
export const roundLabel = (s, inRound) => `${Math.min(s.rounds, s.roundsPlayed + (inRound ? 1 : 0))} of ${s.rounds}`;

export const leaveLabel = (s) => (s.roundsPlayed >= s.minRounds ? 'Color Up' : 'Leave Table');
