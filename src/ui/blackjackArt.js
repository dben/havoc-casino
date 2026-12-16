import { h } from './dom.js';
import { cardBack } from './widgets.js';

export function blackjackArt(pays, ruleLine) {
  return h('div', { class: 'bj-print' },
    h('div', { html: `<svg width="640" height="275" viewBox="0 0 640 275">
      <defs>
        <path id="bj-arc" d="M68 142 Q320 329 572 142"/>
        <g id="bj-wing" fill="currentColor">
          <path d="M0 0h-60l9 3h61zm-8 6h-50l8 3h38zm-8 6h-23l12 3z"/>
          <path d="M-70 -2l5 5-5 5-5-5Z"/>
        </g>
      </defs>
      <g fill="none" stroke="currentColor" stroke-width="1.4">
        <use href="#bj-arc" y="-24"/><use href="#bj-arc" y="-28" stroke-width=".7"/>
        <use href="#bj-arc" y="7"/><use href="#bj-arc" y="11" stroke-width=".7"/>
      </g>
      <use href="#bj-wing" x="221" y="161"/>
      <use href="#bj-wing" transform="translate(419 161) scale(-1 1)"/>
      <g fill="currentColor" text-anchor="middle" font-family="Georgia, serif">
        <text x="320" y="173" font-weight="bold" letter-spacing="3" font-size="19">HAVOC CASINO</text>
        <text x="320" y="199" font-size="18">♣　♦　♠　♥</text>
        <text font-size="18" font-weight="bold" fill="var(--felt-line)">
          <textPath href="#bj-arc" startOffset="50%">BLACKJACK PAYS ${pays}　◆　INSURANCE PAYS 2 TO 1</textPath>
        </text>
        <text x="320" y="267" font-size="14" fill="var(--felt-line)">${ruleLine}</text>
      </g>
    </svg>` }),
    h('div', { class: 'bj-bank', 'aria-hidden': 'true' },
      ['#ab1824', '#14141b', '#156840', '#623598', '#ab1824'].map((color) =>
        h('span', { style: { backgroundColor: color } }))),
    h('div', { class: 'bj-tray', 'aria-hidden': 'true' }, cardBack()),
    h('div', { class: 'bj-shoe', 'aria-hidden': 'true' }, cardBack()));
}
