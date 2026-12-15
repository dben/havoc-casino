// Shared bits for the run screens: node labels, item cards, the status block.
import { h } from '../dom.js';
import { btn, heatBar, money, RARITY_COLOR } from '../widgets.js';
import { ITEM_BY_ID, FAMILY_LABEL } from '../../content/items/index.js';
import { DRINK_BY_ID } from '../../content/drinks.js';
import { QUIRK_BY_ID } from '../../content/quirks.js';
import { BOUNTY_BY_ID, BOUNTY_PAY } from '../../content/bounties.js';
import { GAME_NAMES, nodeMinimum, heatState, clockLabel } from '../../run/economy.js';

export const NODE_ICON = {
  blackjack: '🂡', roulette: '◎', slots: '🎰', highroller: '★', encounter: '?', bar: '🍸', shop: '🛍', booth: '🎩', boss: '♛',
};
export const NODE_COLOR = {
  table: '#13703a', highroller: '#7a2bb5', encounter: '#2a6fd6', bar: '#b5651d', shop: '#c4302b', booth: '#25222f', boss: '#d9a400',
};

export const nodeIcon = (n) => (n.type === 'table' ? NODE_ICON[n.game] : NODE_ICON[n.type]);

export function nodeName(n) {
  if (n.type === 'table') return `${GAME_NAMES[n.game]}${n.game === 'slots' ? ' Bank' : ' Table'}`;
  if (n.type === 'highroller') return `High Roller ${GAME_NAMES[n.game]}`;
  return { encounter: 'Encounter', bar: "Stan's Bar", shop: 'Gift Shop', booth: "Gaetano's Booth", boss: 'Sal, the Pit Boss' }[n.type];
}

/** Short lines describing a node, for map cards and tooltips. */
export function nodeLines(n, run) {
  const bankroll = run.state.bankroll;
  if (n.type === 'table' || n.type === 'highroller') {
    const min = nodeMinimum(n, bankroll);
    const c = run.choices().find((x) => x.id === n.id);
    const q = QUIRK_BY_ID[n.quirk.id];
    return [
      `Min ${money(min)} · Seat fee ${money(c?.fee ?? min)}`,
      `${q.name}${n.quirk.params?.pocket !== undefined ? ` (around ${n.quirk.params.pocket})` : ''}`,
      n.bounty ? `Bounty: ${BOUNTY_BY_ID[n.bounty].text} (+${money(BOUNTY_PAY * min)})` : 'Reward: a charm and rare items',
    ];
  }
  if (n.type === 'boss') {
    return [`Min ${money(nodeMinimum(n, bankroll))} (10% of your bankroll, at least $1,000)`, 'Reshuffles every hand, hits soft 17', 'Play all 8 hands. Finish ahead to win his charm'];
  }
  return {
    encounter: ['Something happens.', 'Choices, risks, Heat.'],
    bar: ['Drinks, cool off Heat,', 'tune a rig item.', '"Have a seat, friend."'],
    shop: ['Charms, rig items, drinks.', 'Remove an item, reroll stock.'],
    booth: ['Take or repay markers.', 'Pay to clear your Heat.'],
  }[n.type];
}

export function quirkText(n) {
  const q = QUIRK_BY_ID[n.quirk?.id];
  return q ? `${q.name}: ${q.text}` : '';
}

/** An item (or drink) as a small card. `extra` goes under the text (price, button). */
export function itemCard(id, { params, extra, width = '170px' } = {}) {
  const def = ITEM_BY_ID[id];
  const drink = DRINK_BY_ID[id];
  const rarity = def?.rarity ?? 'common';
  return h('div', { class: 'run-card bevel-in col', style: { width, borderTop: `5px solid ${RARITY_COLOR[rarity]}` } },
    h('div', { class: 'row', style: { justifyContent: 'space-between' } },
      h('b', {}, def?.name ?? drink?.name ?? id),
      h('span', { class: 'small' }, drink ? 'Drink' : `${rarity[0].toUpperCase()}${rarity.slice(1)}`)),
    h('div', { class: 'small', style: { color: '#555' } }, drink ? 'One use' : `${FAMILY_LABEL[def.family] ?? def.family}${def.game !== 'any' ? ` · ${GAME_NAMES[def.game]}` : ''}`),
    h('div', { class: 'small grow' }, def?.text ?? drink?.text, params?.pocket !== undefined ? ` On ${params.pocket}.` : ''),
    extra ?? null);
}

/** Owned items with their params, for the side panels. */
export function ownedList(run, { onpick, pickLabel, filter } = {}) {
  const items = run.state.items.map((e, i) => ({ e, i, def: ITEM_BY_ID[e.id] })).filter((x) => x.def && (!filter || filter(x.e)));
  if (!items.length) return h('div', { class: 'small' }, 'None yet.');
  return h('div', { class: 'col', style: { gap: '2px' } },
    items.map(({ e, i, def }) => h('div', { class: 'item-row row', title: `${FAMILY_LABEL[def.family] ?? ''}: ${def.text}` },
      h('span', { class: 'rarity-dot', style: { background: RARITY_COLOR[def.rarity] } }),
      h('span', { class: 'grow' }, def.name, e.up ? ` +${e.up}` : '', e.params?.level > 1 ? ` (level ${e.params.level})` : '',
        e.params?.pocket !== undefined ? ` · ${e.params.pocket}` : ''),
      onpick ? btn(pickLabel, { class: 'tiny', onclick: () => onpick(i) }) : null)));
}

/** Bankroll, markers, net worth vs the house, Heat. */
export function statusBlock(run) {
  const S = run.state;
  const hs = heatState(S.run.heat);
  const house = run.house();
  const nw = run.netWorth();
  return h('div', { class: 'col', style: { gap: '3px' } },
    h('div', { class: 'row' }, h('span', { class: 'label grow' }, 'Bankroll'), h('b', {}, money(run.cash()))),
    S.markers ? h('div', { class: 'row' }, h('span', { class: 'label grow' }, 'Markers'), h('b', { style: { color: '#a01010' } }, `−${money(S.markers)}`)) : null,
    h('div', { class: 'row' }, h('span', { class: 'label grow' }, 'Net worth'), h('b', {}, money(nw))),
    h('div', { class: 'progress bevel-in', title: `${money(nw)} of ${money(house.price)}` },
      h('span', { style: { width: `${Math.max(0, Math.min(100, (nw / house.price) * 100))}%` } })),
    h('div', { class: 'small' }, `${house.name}: ${money(house.price)}`),
    h('div', { class: 'row' }, h('span', { class: 'label grow' }, `Heat ${S.run.heat}`), h('span', { class: 'small' }, hs.name)),
    heatBar(S.run.heat));
}

/** The drinks you hold, with Use buttons. */
export function drinkRow(run, ui) {
  const S = run.state;
  return h('div', { class: 'row', style: { gap: '4px', flexWrap: 'wrap' } },
    S.drinks.length
      ? S.drinks.map((id, i) => btn(DRINK_BY_ID[id].name, { class: 'tiny', title: `${DRINK_BY_ID[id].text} Click to drink.`, onclick: ui.do(() => run.drink(i), true) }))
      : h('span', { class: 'small' }, 'No drinks.'));
}

export const clock = (S) => clockLabel(Math.max(-15, S.clock));
