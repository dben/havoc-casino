import { h } from '../dom.js';
import { btn, plaque, cardSVG } from '../widgets.js';
import { asset } from '../../assets/assets.js';
import { createShoe } from '../../games/blackjack/cards.js';

export default {
  id: 'office',
  title: 'The Back Office',
  render({ rng }) {
    const deck = createShoe(rng.stream('inbetween'), 1);
    const a = deck.pop();
    const b = deck.pop();
    const pip = (on, color) => h('div', { style: { width: '14px', height: '14px', borderRadius: '50%', border: '1px solid #000', background: on ? color : '#444' } });
    return h('div', { class: 'screen', style: { backgroundImage: `url(${asset('bg.office')})` } },
      h('div', { class: 'dim' }),
      h('div', { class: 'abs col', style: { left: '24px', top: '24px', width: '220px', alignItems: 'center' } },
        plaque({ portrait: 'portrait.carmine', name: 'Carmine', sub: 'Heat 100' }),
        h('div', { class: 'speech', style: { marginTop: '10px' } },
          '"Mr. Gaetano don\'t like cheats in his house. Sit. We play a little In-Between."')),
      h('div', { class: 'abs panel bevel-out col', style: { right: '20px', top: '24px', width: '470px' } },
        h('h3', {}, 'In-Between'),
        h('div', { class: 'small' }, 'Call if the next card lands strictly between. Win 5 calls before you lose 2. Each lost call costs 15% of your bankroll. Lose the game and Carmine keeps every Cheat item.'),
        h('div', { class: 'row', style: { justifyContent: 'center', gap: '18px', padding: '16px', background: 'var(--felt)', border: '2px solid #000' } },
          cardSVG(a),
          h('div', { style: { width: '64px', height: '90px', border: '2px dashed var(--felt-line)', borderRadius: '6px' } }),
          cardSVG(b)),
        h('div', { class: 'row' }, h('span', { class: 'label', style: { width: '70px' } }, 'Calls won'), [1, 1, 0, 0, 0].map((x) => pip(x, '#2ecc40'))),
        h('div', { class: 'row' }, h('span', { class: 'label', style: { width: '70px' } }, 'Losses'), [1, 0].map((x) => pip(x, '#e0302a'))),
        h('div', { class: 'row' }, h('span', { class: 'label', style: { width: '70px' } }, 'Passes'), [1, 1, 1].map((x) => pip(x, '#f0c020'))),
        h('div', { class: 'row' }, h('span', { class: 'grow' }), btn('Pass'), btn('Call')),
      ),
    );
  },
};
