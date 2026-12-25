// Shared bits for the run screens: node labels, item cards, the status block.
import { itemIcon } from '../icons.js';
import { h } from '../dom.js';
import { btn, heatBar, money, RARITY_COLOR } from '../widgets.js';
import { ITEM_BY_ID, FAMILY_LABEL, pokerLine, itemStatus } from '../../content/items/index.js';
import { DRINK_BY_ID } from '../../content/drinks.js';
import { QUIRK_BY_ID } from '../../content/quirks.js';
import { twistOf } from '../../content/twists.js';
import { BOUNTY_BY_ID, BOUNTY_PAY } from '../../content/bounties.js';
import { isTierUp } from '../../run/map.js';
import { TUTORIAL_TIPS } from '../../content/tutorial.js';
import { say, pool } from '../../content/lines.js';
import { FAVOR_BY_ID } from '../../content/favors.js';
import { describe } from '../terms.js';
import { GAME_NAMES, BOSSES, BOSS_BY_ID, CASH_TABLE, nodeMinimum, heatState, clockLabel } from '../../run/economy.js';

/**
 * A line of dialogue from src/content/lines.js. The pick is keyed to the night, the screen
 * and the stop, so it holds still while the screen redraws and changes on the next visit.
 * `extra` tells apart several picks on one screen (a round number, say).
 */
export function talk(run, path, extra = '', ...args) {
  const S = run.state;
  return say(stagedPath(path, S.stage ?? 0), `${S.seed}|${S.screen}|${S.node?.id ?? ''}|${S.run?.act ?? ''}|${extra}`, ...args);
}

/**
 * The line pool for tonight's corruption stage: the highest `stageN` pool at or below it that
 * has this line, else the plain one. Gaetano's staged pools sit at `stageN.<line>`, Stan's and
 * Carmine's at `stageN.stan.<line>` and `stageN.carmine.<line>`.
 */
export function stagedPath(path, stage) {
  const [who, ...rest] = path.split('.');
  if (!['gaetano', 'stan', 'carmine'].includes(who)) return path;
  for (let n = stage; n >= 1; n--) {
    const p = who === 'gaetano' ? `stage${n}.${rest.join('.')}` : `stage${n}.${path}`;
    if (pool(p)) return p;
  }
  return path;
}

export const NODE_COLOR = {
  table: '#13703a', highroller: '#7a2bb5', encounter: '#2a6fd6', bar: '#b5651d', shop: '#c4302b', booth: '#554364', cage: '#2f7d4a',
  boss: '#d9a400', offer: '#554364', walkout: '#a01010',
};

export function nodeName(n) {
  if (n.type === 'table') return `${GAME_NAMES[n.game]}${n.game === 'slots' ? ' Bank' : ' Table'}`;
  if (n.type === 'highroller') return `High Roller ${GAME_NAMES[n.game]}`;
  if (n.type === 'boss') return BOSS_BY_ID[n.boss]?.title ?? BOSSES[1].title;
  return { encounter: 'Encounter', bar: "Stan's Bar", shop: 'Gift Shop', booth: "Gaetano's Booth", cage: 'The Cage', offer: "Gaetano's Offer", walkout: 'The Door' }[n.type];
}

const BOSS_LINES = {
  sal: ['Play all 8 hands. Finish ahead to win his charm.'],
  valentina: ['Play all 8 spins. Finish ahead to win her charm.'],
  gaetano: ['Dawn. Sette e Mezzo: closest to 7½.', 'Play all 8 hands. Finish ahead to win.'],
  carmine: ['Three Card Poker.', 'Play all 8 hands. Finish ahead to win his charm.'],
};

/** Short lines describing a node, for map cards and tooltips. */
const signed = (x) => (x >= 0 ? '+' : '−') + Math.abs(x).toFixed(1);

export function nodeLines(n, run) {
  const bankroll = run.state.bankroll;
  const act = run.state.run.act;
  if (n.type === 'table' || n.type === 'highroller') {
    const min = nodeMinimum(n, bankroll, act, run.tableStakes(), run.bossShare());
    const c = run.choices().find((x) => x.id === n.id);
    const q = QUIRK_BY_ID[n.quirk.id];
    const q2 = n.quirk2 ? QUIRK_BY_ID[n.quirk2.id] : null;
    return [
      `Min ${money(min)} · Seat fee ${money(c?.fee ?? min)}`,
      `${q.name}${n.quirk.params?.pocket !== undefined ? ` (around ${n.quirk.params.pocket})` : ''}${q2 ? ` + ${q2.name}` : ''}`,
      n.bounty ? `Bounty: ${BOUNTY_BY_ID[n.bounty].text} (+${money(BOUNTY_PAY * min)})` : n.type === 'highroller' ? 'Reward: a charm and rare items' : 'No bounty',
      isTierUp(n) ? 'Tiered table: picks one rarity up (Gold: +1 pick)' : null,
      n.openHand ? 'Open Hand: both dealer cards face up' : null,
      n.prize === 'cash' ? `Cash table, no item: ${['Bronze', 'Silver', 'Gold'].map((r, i) => `${r} ${money(CASH_TABLE.pay[i + 1] * (n.game === 'slots' ? 4 : 1) * min)}`).join(' · ')}` : null,
      n.game === 'blackjack' && run.pitCount?.() != null ? `Count Book: the pit shoe is at a true count of ${signed(run.pitCount())}` : null,
    ].filter(Boolean);
  }
  if (n.type === 'boss') {
    const floor = nodeMinimum({ type: 'boss' }, 0, act, run.tableStakes());
    return [`Min ${money(nodeMinimum(n, bankroll, act, run.tableStakes(), run.bossShare()))} (${run.bossShare() * 100}% of your bankroll, at least ${money(floor)}).`, `House rule: ${twistOf(run.state, BOSS_LINES[n.boss] ? n.boss : 'sal').text}`, ...(BOSS_LINES[n.boss] ?? BOSS_LINES.sal)];
  }
  return {
    encounter: ['Someone wants a word.', 'Choices can win or cost cash, items or Heat.'],
    bar: ['Drinks, cool off Heat,', 'tune a rig item.', '"Have a seat, friend."'],
    shop: ['Charms, rig items, drinks.', 'Remove an item, reroll stock.'],
    booth: ['Take or repay markers.', 'Pay to clear your Heat.'],
    cage: ['Lock money in a safe deposit box.', 'Repay markers.'],
    offer: ['Gaetano has a deal for you.'],
    walkout: ['Last stop of the night.', 'Leave with the trailer money.'],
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
  return h('div', { class: `run-card bevel-in col${rarity === 'legendary' ? ' legend-card' : ''}`, style: { width, borderTop: `5px solid ${RARITY_COLOR[rarity]}` } },
    h('div', { class: 'row' },
      itemIcon(id, drink ? undefined : RARITY_COLOR[rarity], 36),
      h('div', {}, h('b', {}, def?.name ?? drink?.name ?? id),
        h('div', { class: 'small' }, drink ? 'Drink' : `${rarity[0].toUpperCase()}${rarity.slice(1)}`))),
    h('div', { class: 'small', style: { color: '#555' } }, drink ? 'One use' : describe(`${FAMILY_LABEL[def.family] ?? def.family}${def.game !== 'any' ? ` · ${GAME_NAMES[def.game]}` : ''}`)),
    h('div', { class: 'small grow' }, describe(def?.text ?? drink?.text), params?.pocket !== undefined ? ` On ${params.pocket}.` : ''),
    def?.twin && def.rarity !== 'legendary' ? h('div', { class: 'small twin-line' }, `At dawn: ${def.twin.name}${def.twin.text ? `, ${def.twin.text}` : ', same effect'}.`) : null,
    def && pokerLine(def) ? h('div', { class: 'small twin-line' }, pokerLine(def)) : null,
    extra ?? null);
}

/** Tonight's bosses and the house rule each one rolled. */
export const bossRules = (run) => run.nightBosses().map((b) => h('div', { class: 'small' },
  h('b', { style: { font: 'inherit', fontWeight: 'bold' } }, `${b.name.replace('Countess ', '')} · ${GAME_NAMES[b.game]}: `), b.twist.text));

/** Owned items with their params, for the side panels. */
export function ownedList(run, { onpick, pickLabel, filter } = {}) {
  const items = run.state.items.map((e, i) => ({ e, i, def: ITEM_BY_ID[e.id] })).filter((x) => x.def && (!filter || filter(x.e)));
  if (!items.length) return h('div', { class: 'small' }, 'None yet.');
  const status = (e) => itemStatus(e, run.state.items);
  return h('div', { class: 'col', style: { gap: '2px' } },
    items.map(({ e, i, def }) => h('div', { class: 'item-row row', title: `${FAMILY_LABEL[def.family] ?? ''}: ${def.text}` },
      itemIcon(def.id, RARITY_COLOR[def.rarity]),
      h('span', { class: 'grow' }, def.name, e.up ? ` +${e.up}` : '', e.params?.level > 1 ? ` (level ${e.params.level})` : '',
        e.params?.pocket !== undefined ? ` · ${e.params.pocket}` : '', status(e) ? ` · ${status(e)}` : ''),
      onpick ? btn(pickLabel, { class: 'tiny', onclick: () => onpick(i) }) : null)));
}

/** Bankroll, markers, net worth vs the house, Heat. */
/** The next Velvet Rope, from the start of the act: what it takes and how far off you are. Cash plus the Cage count. */
function ropeLine(run) {
  const S = run.state;
  const need = S.tutorial || !S.map ? 0 : run.ropeNeeded();
  if (need <= 0) return null;
  const have = run.cash() + (S.safe?.amount ?? 0);
  const short = need - have;
  return h('div', { class: 'row', title: 'The bouncer counts your cash and the Cage, not net worth. Markers count as cash.' },
    h('span', { class: 'label grow' }, `Rope to Act ${S.run.act + 1}`),
    h('b', {}, money(need)),
    h('span', { class: 'small', style: { color: short > 0 ? '#a01010' : '#106010', marginLeft: '4px' } }, short > 0 ? `${money(short)} short` : 'clear'));
}

export function statusBlock(run) {
  const S = run.state;
  const hs = heatState(S.run.heat);
  const house = run.house();
  const nw = run.netWorth();
  return h('div', { class: 'col', style: { gap: '3px' } },
    h('div', { class: 'row' }, h('span', { class: 'label grow' }, 'Bankroll'), h('b', {}, money(run.cash()))),
    S.markers ? h('div', { class: 'row' }, h('span', { class: 'label grow' }, 'Markers'), h('b', { style: { color: '#a01010' } }, `−${money(S.markers)}`)) : null,
    S.safe?.amount ? h('div', { class: 'row' }, h('span', { class: 'label grow' }, 'In the Cage'), h('b', {}, money(S.safe.amount))) : null,
    h('div', { class: 'row' }, h('span', { class: 'label grow' }, 'Net worth'), h('b', {}, money(nw))),
    h('div', { class: 'progress bevel-in', title: `${money(nw)} of ${money(house.price)}` },
      h('span', { style: { width: `${Math.max(0, Math.min(100, (nw / house.price) * 100))}%` } })),
    h('div', { class: 'small' }, `${house.name}: ${money(house.price)}`),
    ropeLine(run),
    h('div', { class: 'row' }, h('span', { class: 'label grow' }, `Heat ${S.run.heat}`), h('span', { class: 'small' }, hs.name)),
    heatBar(S.run.heat),
    S.favor ? h('div', { class: 'small', title: FAVOR_BY_ID[S.favor.id].cost },
      h('b', {}, 'Favor: '), FAVOR_BY_ID[S.favor.id].name, S.favor.stage === 'owed' ? ' · owed' : S.favor.id === 'the_fix' ? ' · until the rope' : '') : null);
}

/** The drinks you hold, with Use buttons. */
export function drinkRow(run, ui) {
  const S = run.state;
  return h('div', { class: 'row', style: { gap: '4px', flexWrap: 'wrap' } },
    S.drinks.length
      ? S.drinks.map((id, i) => btn([itemIcon(id, undefined, 16), DRINK_BY_ID[id].name], { class: 'tiny drink-btn', title: `${DRINK_BY_ID[id].text} Click to drink.`, onclick: ui.do(() => run.drink(i), true) }))
      : h('span', { class: 'small' }, 'No drinks.'));
}

export const clock = (S) => clockLabel(Math.max(-15, S.clock));

/** The tutorial's note for a screen, as a small box at the bottom left. Nothing outside the tutorial. */
const dismissed = new Set();

/** Frankie's note for a screen, with a button to put it away. Nothing outside the tutorial. */
export function tutorialTip(run, key, style = {}, { inline = false } = {}) {
  const tips = run.state?.tutorial && !dismissed.has(key) ? TUTORIAL_TIPS[key] : null;
  if (!tips) return null;
  const place = inline ? {} : { left: '8px', bottom: '8px', width: '360px' };
  const el = h('div', { class: `${inline ? '' : 'abs '}panel bevel-out col tutorial-tip`, style: { ...place, ...style } },
    h('div', { class: 'row' }, h('h3', { class: 'grow' }, 'How it works'),
      btn('Got it', { onclick: () => { dismissed.add(key); el.remove(); } })),
    tips.map((t) => h('div', { class: 'small' }, describe(t))));
  return el;
}
