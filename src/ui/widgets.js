// Shared UI pieces: buttons, plaques, cards, chips, slot symbols.
import { h } from './dom.js';
import { asset } from '../assets/assets.js';
import { SUIT_GLYPH, isRed } from '../games/blackjack/cards.js';
import { formatMoney } from '../core/money.js';

export const btn = (label, props = {}) => h('button', { class: `btn bevel-out ${props.class ?? ''}`, ...props }, label);

/** Portrait in a wood frame over a gold name plate (the 90s casino plaque). */
export function plaque({ portrait, name, sub }) {
  return h('div', { class: 'plaque' },
    portrait ? h('img', { src: asset(portrait), alt: name }) : h('div', { class: 'silhouette' }),
    h('div', { class: 'plate' }, h('div', {}, name, sub ? h('div', { class: 'sub' }, sub) : null)),
  );
}

export function cardSVG(card) {
  const color = isRed(card) ? '#c8102e' : '#111';
  const g = SUIT_GLYPH[card.suit];
  const svg = `<svg viewBox="0 0 64 90" width="64" height="90" xmlns="http://www.w3.org/2000/svg">
    <rect x="0.5" y="0.5" width="63" height="89" rx="5" fill="#fff" stroke="#333"/>
    <text x="5" y="17" font-family="Georgia, serif" font-weight="bold" font-size="15" fill="${color}">${card.rank}</text>
    <text x="5" y="31" font-family="Arial" font-size="13" fill="${color}">${g}</text>
    <text x="32" y="58" text-anchor="middle" font-family="Arial" font-size="34" fill="${color}">${g}</text>
    <g transform="rotate(180 32 45)">
      <text x="5" y="17" font-family="Georgia, serif" font-weight="bold" font-size="15" fill="${color}">${card.rank}</text>
      <text x="5" y="31" font-family="Arial" font-size="13" fill="${color}">${g}</text>
    </g></svg>`;
  return h('div', { class: 'card', html: svg });
}

export function cardBack() {
  const svg = `<svg viewBox="0 0 64 90" width="64" height="90" xmlns="http://www.w3.org/2000/svg">
    <defs><pattern id="cb" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <rect width="8" height="8" style="fill:var(--title-a)"/><rect width="4" height="4" style="fill:var(--accent-2)"/></pattern></defs>
    <rect x="0.5" y="0.5" width="63" height="89" rx="5" fill="#fff" stroke="#333"/>
    <rect x="5" y="5" width="54" height="80" rx="3" fill="url(#cb)"/></svg>`;
  return h('div', { class: 'card', html: svg });
}

export const CHIP_COLORS = { 25: '#1f8a3a', 100: '#1b1b1b', 500: '#7a2bb5', 1000: '#d9a400', 5000: '#c4302b' };
export function chip(value, props = {}) {
  const label = value >= 1000 ? `${value / 1000}K` : String(value);
  return h('div', { class: 'chip', style: { '--c': CHIP_COLORS[value] ?? '#b22' }, ...props }, label);
}

export function chipRack(values = [25, 100, 500, 1000, 5000]) {
  return h('div', { class: 'chip-rack bevel-in', style: { background: 'var(--felt-dark)' } }, values.map((v) => chip(v)));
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
    seven: `<text x="36" y="58" text-anchor="middle" font-family="'Arial Black', Impact" font-size="54" fill="#d81f26" stroke="#5a0000" stroke-width="2">7</text>`,
    bar: `<rect x="8" y="24" width="56" height="24" rx="4" fill="#111"/><text x="36" y="42" text-anchor="middle" font-family="'Arial Black'" font-size="16" fill="#fff">BAR</text>`,
    doublebar: `<rect x="8" y="10" width="56" height="22" rx="4" fill="#111"/><text x="36" y="27" text-anchor="middle" font-family="'Arial Black'" font-size="14" fill="#fff">BAR</text>
      <rect x="8" y="40" width="56" height="22" rx="4" fill="#111"/><text x="36" y="57" text-anchor="middle" font-family="'Arial Black'" font-size="14" fill="#fff">BAR</text>`,
    cherry: `<path d="M36 14 Q30 30 24 44 M36 14 Q42 30 48 46" stroke="#2c7a1e" stroke-width="3" fill="none"/>
      <path d="M36 14 q10 -6 16 2 q-8 4 -16 -2z" fill="#3aa02a"/>
      <circle cx="24" cy="50" r="11" fill="#d0142a" stroke="#600" stroke-width="2"/><circle cx="48" cy="52" r="11" fill="#d0142a" stroke="#600" stroke-width="2"/>
      <circle cx="20" cy="46" r="3" fill="#fff" opacity=".7"/><circle cx="44" cy="48" r="3" fill="#fff" opacity=".7"/>`,
    lemon: `<ellipse cx="36" cy="38" rx="24" ry="17" fill="#f4d81c" stroke="#8a7400" stroke-width="2"/><circle cx="58" cy="38" r="3" fill="#c8ae10"/><ellipse cx="28" cy="32" rx="8" ry="4" fill="#fff6a0" opacity=".8"/>`,
    bell: `<path d="M36 12 C22 14 20 30 18 46 L14 52 L58 52 L54 46 C52 30 50 14 36 12z" fill="#f0b820" stroke="#7a5600" stroke-width="2"/><circle cx="36" cy="57" r="5" fill="#c08a10" stroke="#7a5600" stroke-width="2"/><path d="M28 20 Q26 34 25 44" stroke="#fff3b0" stroke-width="3" fill="none"/>`,
    wild: `<polygon points="36,8 44,28 66,28 48,41 55,62 36,49 17,62 24,41 6,28 28,28" fill="#7a2bb5" stroke="#2a0a40" stroke-width="2"/><text x="36" y="44" text-anchor="middle" font-family="'Arial Black'" font-size="12" fill="#fff">WILD</text>`,
    scatter: `<circle cx="36" cy="36" r="24" fill="#e8c44a" stroke="#6a4a00" stroke-width="3"/><circle cx="36" cy="36" r="17" fill="none" stroke="#6a4a00" stroke-width="1.5"/><text x="36" y="45" text-anchor="middle" font-family="Georgia" font-weight="bold" font-size="24" fill="#6a4a00">G</text>`,
  }[sym];
  return `<svg viewBox="0 0 72 72" width="${size}" height="${size}" xmlns="http://www.w3.org/2000/svg">${s}</svg>`;
}
