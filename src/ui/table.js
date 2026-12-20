// Shared table-screen plumbing: sitting down, the session-over dialog, the item panel.
import { h } from './dom.js';
import { itemList, modal, money } from './widgets.js';
import { GAME_NAMES } from '../play/freeplay.js';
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
  if (!fp.session(game) && (fp.seatedAt() ? fp.bankroll() : fp.state.bankroll) < fp.table(game).minimum) {
    return { block: modal('Short on chips', h('p', {}, `You need ${money(fp.table(game).minimum)} to play here. Reset your bankroll in Free Play.`),
      [['Free Play', () => go('freeplay')]]) };
  }
  return { session: fp.sit(game) };
}

const UNIT = { blackjack: 'hands', roulette: 'spins', slots: 'pulls', poker: 'hands', craps: 'rolls', settemezzo: 'hands' };

/**
 * The dialog when a session ends. Free play offers another session; in a run
 * the comps are collected and the reward pick comes next.
 */
export function sessionOver(ctx, summary, again) {
  const { fp, go, rerender } = ctx;
  if (fp.mode !== 'run') return summaryModal(summary, { again, leave: () => go('freeplay') });
  const sign = summary.net > 0 ? `Up ${money(summary.net)}` : summary.net < 0 ? `Down ${money(-summary.net)}` : 'Even';
  const fee = summary.fee ?? 0;
  const cut = summary.partnerCut ?? 0;
  const profit = summary.net + summary.bounty - fee - (summary.confiscated ?? 0) - (summary.fine ?? 0) - cut;
  const credits = Object.entries(summary.credits ?? {});
  const boss = summary.bossName ?? 'the boss';
  const lines = [
    h('p', {}, `${summary.rounds} ${UNIT[summary.game]}. ${sign}.`),
    h('p', { class: 'small' }, `Action ${money(summary.action)}` +
      (summary.compAction != null && summary.compAction !== summary.action ? ` (${money(summary.compAction)} counts for comps; hedges cancel)` : '') +
      ` · Comps: ${summary.rating}`),
    summary.unlocks?.length ? h('b', {}, 'Unlocked for next night · ' + summary.unlocks.join(', ')) : null,
    summary.bounty ? h('p', { class: 'small' }, `Bounty met: +${money(summary.bounty)}`) : null,
    fee ? h('p', {}, 'Seat fee −' + money(fee)) : null,
    cut ? h('p', {}, 'Gaetano\'s cut (The Partnership) −' + money(cut)) : null,
    summary.favorCut ? h('p', {}, 'Gaetano\'s cut (Lucky Table) −' + money(summary.favorCut)) : null,
    summary.favorRespect ? h('p', {}, `Friendly Dealer: Gaetano noticed. Respect ${summary.favorRespect}.`) : null,
    h('b', {}, 'Session profit ' + money(profit)),
    credits.length ? h('div', { class: 'bevel-in paper', style: { maxHeight: '170px', overflow: 'auto' } },
      h('b', {}, 'Direct item effects included above'),
      credits.map(([name, amount]) => h('div', { class: 'row' },
        h('span', { class: 'grow' }, name), h('b', {}, (amount > 0 ? '+' : '') + money(amount))))) : null,
    summary.boss ? h('p', {}, summary.beaten ? 'You beat ' + boss + '.' : 'You fell short against ' + boss + '.') : null,
    summary.caught ? h('p', { class: 'bevel-in paper' }, h('b', {}, 'Caught cheating. '),
      (summary.confiscated ? 'The pit takes back your ' + money(summary.confiscated) + ' in winnings. ' : '') +
      (summary.fine ? 'Gaetano fines you ' + money(summary.fine) + '. ' : '') +
      'No bounty, no comps' + (summary.boss ? ', and the win doesn\'t count' : '') + '.') : null,
    summary.office ? h('p', {}, 'Two large men are waiting by the cage. Carmine wants a word.') : null,
  ];
  return modal(summary.boss ? (summary.bossName ?? 'Boss') + ' · Session over' : 'Session over', h('div', { class: 'col' }, lines),
    [[summary.office ? 'Go with them' : 'Collect comps', () => { fp.collect(); rerender(); }]]);
}

export function summaryModal(summary, { again, leave }) {
  const sign = summary.net > 0 ? 'Up' : summary.net < 0 ? 'Down' : 'Even';
  return modal('Session over', h('div', { class: 'col' },
    h('p', {}, `${summary.rounds} ${UNIT[summary.game]}. ${sign}${summary.net ? ` ${money(Math.abs(summary.net))}` : ''}.`),
    h('p', { class: 'small' }, `Total wagered ${money(summary.action)}.`)),
  [['Play again', again], ['Free Play', leave]]);
}

/** Owned items that apply to this game (game items first, then any-game charms). */
export const tableItems = (fp, game) => itemsFor(fp.state.items, game).sort((a, b) => (a.game === 'any') - (b.game === 'any'));

const COMP_HELP = {
  any: 'Comps rate your action: everything you wager this session.',
  roulette: 'Comps rate your action. A layout counts its stake less what it is sure to get back on 1–36, so Red against Black counts nothing, and a layout that can never win counts nothing.',
};

// Keep all the run information in one column. Only the item list scrolls.
export function tableRail(fp, game, controls) {
  const items = itemList(tableItems(fp, game));
  if (fp.mode !== 'run') {
    // Free Play keeps its old layout. Callers pass this to replaceChildren(), so return one node.
    const frag = document.createDocumentFragment();
    frag.append(...[controls, h('div', { class: 'abs', style: { left: '4px', bottom: '4px' } }, items)].filter(Boolean));
    return frag;
  }
  const p = fp.session(game) && fp.tableProgress();
  return h('div', { class: 'abs table-rail' }, controls,
    p ? h('div', { class: 'panel bevel-out table-goals' },
      h('h3', {}, 'This stop'),
      h('div', { class: 'row', title: 'Settled rounds plus earned bounty, less ' + money(p.fee) + ' seat fee' + (p.partner ? ' and Gaetano\'s cut' : '') },
        h('span', { class: 'grow' }, 'Profit'), h('b', {}, money(p.profit))),
      p.partner ? h('div', { class: 'row', title: `The Partnership: Gaetano takes ${p.partner.share * 100}% of each winning table's net, rounded up, until Act ${p.partner.until} ends. Bounties don't count; none if you're caught.` },
        h('span', { class: 'grow' }, `Gaetano ${p.partner.share * 100}% · Act ${p.partner.until}`), h('b', {}, '−' + money(p.partner.cut))) : null,
      p.secret ? h('div', { class: 'goal-line' }, h('b', {}, 'Stan\'s stake'), h('div', {}, 'Finish the 8 hands ahead to win back the Havoc. Your own winnings are safe.')) : [
        h('div', { class: 'row' }, h('span', { class: 'grow' }, p.goal), h('b', {}, p.gap ? money(p.gap) + ' left' : 'Ready')),
        h('div', { class: 'goal-line', title: game === 'roulette' ? COMP_HELP.roulette : COMP_HELP.any }, h('b', {}, 'Comps · ' + p.rating),
          p.next ? h('div', {}, money(p.left) + ' to ' + p.next) : null)],
      p.bounty ? h('div', { class: 'goal-line' },
        h('b', {}, (p.met ? 'Earned ' : 'Bounty ') + money(p.bounty)),
        p.met ? ' ✓' : h('div', {}, p.objective, p.count ? ' · ' + p.count : '')) : null) : null,
    items);
}

/** "Kick +8 Heat" over a small "6% caught": the cheat's Heat after modifiers, then the chance you get pulled aside. */
export function cheatLabel(fp, type, name) {
  const risk = Math.round((fp.catchChance?.(type) ?? 0) * 100);
  return h('span', { class: 'cheat-label' }, `${name} +${fp.heatCost(type)} Heat`,
    risk ? h('small', { class: 'cheat-risk' }, `${risk}% caught`) : null);
}
export function cheatTitle(fp, type, text) {
  const risk = Math.round((fp.catchChance?.(type) ?? 0) * 100);
  return text + (risk ? ` ${risk}% chance someone sees it and Carmine wants a word after the round.` : ' Nobody is watching closely yet.');
}

/** "3 of 8 (cap 12)" */
export const roundLabel = (s, inRound) => {
  const n = s.roundsPlayed + (inRound ? 1 : 0);
  // Blackjack's extra hands ("One more hand") show past the count.
  return n > s.rounds && s.stayTo > s.rounds ? `${s.rounds} of ${s.rounds} +${n - s.rounds}` : `${Math.min(s.rounds, n)} of ${s.rounds}`;
};

export const leaveLabel = (s) => (s.roundsPlayed >= s.minRounds ? 'Color Up' : 'Leave Table');

/** Leaving early is free play only; a run makes you play the seat rounds. */
export const leaveTitle = (fp, s) => (fp.canLeave(s) ? null : `Play ${s.minRounds} rounds first (${s.roundsPlayed} so far)`);
