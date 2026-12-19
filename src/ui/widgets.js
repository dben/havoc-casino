// Shared UI pieces: buttons, plaques, cards, chips, slot symbols.
import { itemIcon } from './icons.js';
import { h } from './dom.js';
import { portraitImage } from './portrait.js';
import { SUIT_GLYPH, isRed } from '../games/blackjack/cards.js';
import { formatMoney } from '../core/money.js';
import { ITEM_BY_ID, FAMILY_LABEL, pokerLine } from '../content/items/index.js';
import { cardSurface, courtPortrait, devilsAceEmblem } from './cardArt.js';
import { asset } from '../assets/assets.js';

export const btn = (label, props = {}) => h('button', { ...props, class: `btn bevel-out ${props.class ?? ''}` }, label);

/** Portrait in a wood frame over a gold name plate (the 90s casino plaque). */
export function plaque({ portrait, name, sub }) {
  return h('div', { class: 'plaque' },
    portrait ? portraitImage(portrait, name) : h('div', { class: 'silhouette' }),
    h('div', { class: 'plate' }, h('div', {}, name, sub ? h('div', { class: 'sub' }, sub) : null)),
  );
}

/** A French playing card shared by blackjack, poker and the Walk Out. */
export function cardSVG(card, props = {}) {
  const special = card.sc ? ITEM_BY_ID[card.sc] : null;
  const { frame, ink, accent, finish } = cardSurface(special, { ink: isRed(card) ? '#a71c31' : '#17202a' });
  const g = SUIT_GLYPH[card.suit];
  const rank = card.wild ? '★' : card.rank;
  const portrait = courtPortrait(card.rank, finish, finish === 'marked' ? { y: 20, height: 53 } : {});
  const foil = finish === 'gold' || finish === 'silver';
  const emblem = finish === 'devil' ? devilsAceEmblem('spade') : portrait || `<g>
    ${foil || finish === 'stan' ? `<ellipse cx="32" cy="46" rx="18" ry="21" fill="none" stroke="${accent}" stroke-width="2"/>
      <ellipse cx="32" cy="46" rx="15.5" ry="18.5" fill="none" stroke="${accent}" stroke-width=".55"/>` : ''}
    <text x="32" y="57" text-anchor="middle" font-family="Arial" font-size="34"
      fill="${foil ? accent : ink}" stroke="${foil ? '#291d20' : 'none'}" stroke-width="1.4" paint-order="stroke">${card.wild ? '★' : g}</text>
  </g>`;
  const svg = `<svg viewBox="0 0 64 90" width="64" height="90" xmlns="http://www.w3.org/2000/svg">
    ${frame}
    ${emblem}
    <g fill="${ink}" font-weight="bold">
      <text x="6" y="18" font-family="Georgia, serif" font-size="14">${rank}</text>
      <text x="6" y="31" font-family="Arial" font-size="12">${g}</text>
      <g transform="rotate(180 32 45)">
        <text x="6" y="18" font-family="Georgia, serif" font-size="14">${rank}</text>
        <text x="6" y="31" font-family="Arial" font-size="12">${g}</text>
      </g>
    </g></svg>`;
  return h('div', {
    class: `card ${finish ? 'card-' + finish : ''} ${props.class ?? ''}`, html: svg,
    title: special ? `${special.name}: ${special.text}` : null,
  });
}

export function cardBack(deck = 'havoc') {
  const italian = deck === 'gaetano';
  const image = asset(italian ? 'card.backGaetano' : 'card.backHavoc');
  const svg = `<svg viewBox="0 0 64 90" width="64" height="90" xmlns="http://www.w3.org/2000/svg">
    <rect x=".5" y=".5" width="63" height="89" rx="5" fill="${italian ? '#fbf3df' : '#fff'}" stroke="#333"/>
    <rect x="5" y="5" width="54" height="80" fill="${italian ? '#7a1a22' : 'var(--title-a)'}"/>
    <image x="5" y="5" width="54" height="80" href="${image}"/></svg>`;
  return h('div', { class: `card card-back ${italian ? 'card-back-gaetano' : 'card-back-havoc'}`, html: svg });
}

export const CHIP_COLORS = { 25: '#1f8a3a', 100: '#1b1b1b', 500: '#7a2bb5', 1000: '#d9a400', 5000: '#c4302b' };
export function chip(value, props = {}) {
  const label = value >= 1000 ? `${value / 1000}K` : String(value);
  return h('div', { class: 'chip', style: { '--c': CHIP_COLORS[value] ?? '#b22' }, ...props }, label);
}

export function chipRack(values = [25, 100, 500, 1000, 5000], { selected, onpick } = {}) {
  return h('div', { class: 'chip-rack bevel-in', style: { background: 'var(--felt-dark)' } },
    values.map((v) => chip(v, { class: `chip ${selected === v ? 'picked' : ''}`, onclick: onpick ? (e) => onpick(v, e.currentTarget) : null, title: onpick ? `${formatMoney(v)} chip` : null })));
}

/** Chip denominations for a table: from a quarter of the minimum up to the max. */
export function chipValues(minimum, maximum) {
  const vals = Object.keys(CHIP_COLORS).map(Number).filter((v) => v >= minimum / 4 && v <= maximum);
  return vals.length ? vals : [minimum];
}

/** A small stack of chips showing an amount, with the amount underneath. */
export function chipStack(amount, values = Object.keys(CHIP_COLORS).map(Number)) {
  const parts = [];
  let left = amount;
  for (const v of [...values].sort((a, b) => b - a)) {
    while (left >= v && parts.length < 6) {
      parts.push(v);
      left -= v;
    }
  }
  if (left > 0 && parts.length < 6) parts.push(left);
  return h('div', { class: 'chip-stack' },
    parts.reverse().map((v, i) => chip(v, { style: { '--c': CHIP_COLORS[v] ?? '#b22', bottom: `${i * 4}px` } })),
    amount ? h('div', { class: 'chip-stack-amt' }, formatMoney(amount)) : null);
}

/** A dialog over the current screen. buttons: [[label, onclick, props?], ...] */
export function modal(title, body, buttons = [], props = {}) {
  return h('div', { class: 'modal-back' },
    h('div', { class: 'modal panel bevel-out col', style: props.style },
      title ? h('h3', {}, title) : null,
      body,
      h('div', { class: 'row', style: { justifyContent: 'flex-end', marginTop: '4px' } },
        buttons.map(([label, onclick, p = {}]) => btn(label, { onclick, ...p })))));
}

/** One line per item effect from an engine log: payouts, refunds and notes. */
export function receiptLines(log = []) {
  const out = [];
  for (const e of log) {
    if (e.type === 'payout') {
      for (const src of e.sources) {
        if (src.kind === 'flat') out.push(`${src.source} +${formatMoney(src.amount)}`);
        if (src.kind === 'plus') out.push(`${src.source} +${src.amount} Mult`);
        if (src.kind === 'times') out.push(`${src.source} ×${src.amount} Mult`);
      }
    } else if (e.type === 'refund') out.push(`${e.source} refunds ${formatMoney(e.amount)}`);
    else if (e.type === 'pay') out.push(`${e.source} pays ${formatMoney(e.amount)}`);
    else if (e.type === 'note') out.push(`${e.source}: ${e.text}`);
  }
  // The same effect on several bets reads as one line: "Lucky Penny +$25 (×4)".
  const counts = new Map();
  for (const line of out) counts.set(line, (counts.get(line) ?? 0) + 1);
  return [...counts].map(([line, n]) => (n > 1 ? `${line} (×${n})` : line));
}

/** The message box on a table: main line plus item effects. */
export function tableMessage(msg, props = {}) {
  if (!msg) return null;
  const lines = msg.receipt ?? [];
  return h('div', { class: `abs speech table-msg ${msg.tone ?? ''}`, ...props },
    h('div', {}, msg.text),
    lines.length ? h('div', { class: 'receipt' }, lines.join(' · ')) : null);
}

export const RARITY_COLOR = { common: '#efe8d2', uncommon: '#2f7d4a', rare: '#2a6fd6', legendary: '#d9a400', made: '#8a1010' };

/** Owned items for a game, as a short list with hover text. */
export function itemList(items, title = 'Items') {
  return h('div', { class: 'panel bevel-out col item-list' },
    h('h3', {}, title),
    items.length
      ? items.map((it) => h('div', { class: 'item-row', title: `${FAMILY_LABEL[it.family] ?? ''}: ${it.text}${pokerLine(it) ? ' ' + pokerLine(it) : ''}` },
        itemIcon(it.id, RARITY_COLOR[it.rarity], 18), h('span', {}, it.name,
          it.id === 'grudge' && it.state?.bank ? ` +${formatMoney(it.state.bank)} · bet over ${formatMoney(it.state.bar ?? 0)}` :
          it.id === 'last_laugh' && it.state?.down ? ' ≤' + formatMoney(Math.floor(it.state.down / 2)) : '')))
      : h('div', { class: 'small' }, 'None.'));
}

/** Left-hand status panel, like the late-90s casino games. */
export function statusPanel(rows, buttons) {
  return h('div', { class: 'panel bevel-out col', style: { width: '150px' } },
    rows.map(([label, value]) =>
      h('div', {}, h('div', { class: 'label' }, label),
        typeof value === 'string' ? h('div', { class: 'field bevel-in' }, value) : value)),
    h('div', { style: { height: '4px' } }),
    buttons.map((b) => (b instanceof Node ? b : btn(b, { class: 'wide' }))),
  );
}

export function heatBar(heat) {
  return h('div', { class: 'heat-bar bevel-in' }, h('span', { style: { width: `${heat}%` } }));
}

export const money = formatMoney;

/** Slot symbols drawn in SVG (cheap, crisp, easy to restyle per stage). */
export function symbolSVG(sym, size = 72) {
  const s = {
    seven: `<path d="M10 9 Q21 6 34 10 T59 7 L64 17 Q42 43 40 64 L19 64 Q23 44 44 25 Q27 21 12 30Z" fill="#f42427" stroke="#570608" stroke-width="3"/>
      <path d="M14 14 Q21 11 35 15 T58 12 M25 59 Q27 48 39 34" stroke="#ffca81" stroke-width="4" fill="none"/>`,
    bar: `<rect x="8" y="24" width="56" height="24" rx="4" fill="#111"/><text x="36" y="42" text-anchor="middle" font-family="Arial,sans-serif" font-weight="900" font-size="16" fill="#fff">BAR</text>`,
    doublebar: `<rect x="8" y="10" width="56" height="22" rx="4" fill="#111"/><text x="36" y="27" text-anchor="middle" font-family="Arial,sans-serif" font-weight="900" font-size="14" fill="#fff">BAR</text>
      <rect x="8" y="40" width="56" height="22" rx="4" fill="#111"/><text x="36" y="57" text-anchor="middle" font-family="Arial,sans-serif" font-weight="900" font-size="14" fill="#fff">BAR</text>`,
    cherry: `<path d="M36 14 Q30 30 24 44 M36 14 Q42 30 48 46" stroke="#2c7a1e" stroke-width="3" fill="none"/>
      <path d="M36 14 q10 -6 16 2 q-8 4 -16 -2z" fill="#3aa02a"/>
      <circle cx="24" cy="50" r="11" fill="#d0142a" stroke="#600" stroke-width="2"/><circle cx="48" cy="52" r="11" fill="#d0142a" stroke="#600" stroke-width="2"/>
      <circle cx="20" cy="46" r="3" fill="#fff" opacity=".7"/><circle cx="44" cy="48" r="3" fill="#fff" opacity=".7"/>`,
    lemon: `<g transform="rotate(-20 36 36)">
      <path d="M33 22 Q28 5 12 7 Q17 24 33 22 M32 22 Q41 5 54 14 Q45 25 32 22" fill="#5cb137" stroke="#17390a" stroke-width="2"/>
      <path d="M10 34 Q35 5 61 34 Q70 40 61 45 Q38 71 10 45 Q3 39 10 34Z" fill="#ffdf19" stroke="#694108" stroke-width="2.5"/>
      <path d="M15 43 Q36 58 59 39 Q43 68 15 43" fill="#eda30a"/>
      <ellipse cx="29" cy="30" rx="9" ry="3" fill="#fffbd4"/></g>`,
    bell: `<path d="M36 12 C22 14 20 30 18 46 L14 52 L58 52 L54 46 C52 30 50 14 36 12z" fill="#f0b820" stroke="#7a5600" stroke-width="2"/><circle cx="36" cy="57" r="5" fill="#c08a10" stroke="#7a5600" stroke-width="2"/><path d="M28 20 Q26 34 25 44" stroke="#fff3b0" stroke-width="3" fill="none"/>`,
    wild: `<polygon points="36,8 44,28 66,28 48,41 55,62 36,49 17,62 24,41 6,28 28,28" fill="#7a2bb5" stroke="#2a0a40" stroke-width="2"/><text x="36" y="44" text-anchor="middle" font-family="Arial,sans-serif" font-weight="900" font-size="12" fill="#fff">WILD</text>`,
    scatter: `<circle cx="36" cy="36" r="24" fill="#e8c44a" stroke="#6a4a00" stroke-width="3"/><circle cx="36" cy="36" r="17" fill="none" stroke="#6a4a00" stroke-width="1.5"/><text x="36" y="45" text-anchor="middle" font-family="Georgia" font-weight="bold" font-size="24" fill="#6a4a00">G</text>`,
  }[sym];
  return `<svg viewBox="0 0 72 72" width="${size}" height="${size}" xmlns="http://www.w3.org/2000/svg">${s}</svg>`;
}
