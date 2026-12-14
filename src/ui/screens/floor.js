import { h } from '../dom.js';
import { btn, heatBar, money } from '../widgets.js';
import { asset } from '../../assets/assets.js';

const NEXT = [
  { icon: '🂡', name: 'Blackjack Table', lines: ['Min $100 · Seat fee $100', 'Quirk: Dealer stands on all 17s', 'Bounty: Win 3 hands in a row'], go: 'blackjack' },
  { icon: '◎', name: 'Roulette Table', lines: ['Min $100 · Seat fee $100', 'Quirk: La Partage', 'Bounty: Hit a straight-up number'], go: 'roulette' },
  { icon: '🍸', name: "Stan's Bar", lines: ['Drinks, cool off Heat,', 'upgrade a rig item.', '"Have a seat, friend."'], go: 'bar' },
];

// Mini-map rows (bottom = row 1). Symbols only; real maps come from src/run/map.js.
const MAP = ['♛', '🍸 🍸 🍸', '◎ ? 🎰 ★', '🂡 🛍 ?', '◎ 🎰 💵 🂡', '🎩 🎩 🎩', '? 🂡 ◎', '🎰 ? 🍸', '🂡 ◎ 🎰', '[🂡] ◎ 🎰'];

export default {
  id: 'floor',
  title: 'Act 1 — The Main Floor',
  render({ go }) {
    return h('div', { class: 'screen', style: { backgroundImage: `url(${asset('bg.lobby')})` } },
      h('div', { class: 'abs panel bevel-out row', style: { left: '8px', right: '8px', top: '8px' } },
        h('span', { class: 'tag' }, 'ACT 1'), h('b', {}, 'The Main Floor'),
        h('span', { class: 'grow' }),
        h('span', { class: 'label' }, 'Clock'), h('span', { class: 'field bevel-in' }, '8:18 PM'),
        h('span', { class: 'label' }, 'Bankroll'), h('span', { class: 'field bevel-in' }, money(10000)),
        h('span', { class: 'label' }, 'Heat'), h('div', { style: { width: '80px' } }, heatBar(12)),
      ),
      h('div', { class: 'abs panel bevel-out col', style: { left: '8px', bottom: '8px', right: '196px', maxWidth: '760px' } },
        h('h3', {}, 'Where to next?'),
        h('div', { class: 'row', style: { alignItems: 'stretch' } },
          NEXT.map((n) => h('div', { class: 'bevel-in col grow', style: { background: '#fffbe6', color: '#111', padding: '6px', gap: '2px' } },
            h('div', { style: { font: "bold 15px Georgia, serif" } }, `${n.icon} ${n.name}`),
            n.lines.map((l) => h('div', { class: 'small' }, l)),
            h('div', { class: 'grow' }),
            btn('Go', { onclick: () => go(n.go) }),
          ))),
      ),
      h('div', { class: 'abs panel bevel-out col', style: { right: '8px', bottom: '8px', width: '176px', gap: '2px' } },
        h('h3', {}, 'Act Map'),
        MAP.map((r, i) => h('div', { class: 'bevel-in small center', style: { background: i === MAP.length - 1 ? '#fffbe6' : 'var(--chrome-face)', color: '#111', padding: '1px' } }, r)),
        btn('Scram', { class: 'wide', disabled: true, title: 'Needs $250,000' }),
      ),
    );
  },
};
