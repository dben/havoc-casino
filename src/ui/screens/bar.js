import { h } from '../dom.js';
import { btn, plaque, money } from '../widgets.js';
import { asset } from '../../assets/assets.js';

const MENU = [
  ['Club Soda', 'Heat −10', 150], ['Espresso', '+2 rounds this session', 150], ['Martini', 'Next 3 wins +1 Mult', 300],
  ['Cool Off', 'Heat −15 (Stan keeps it quiet)', 400], ['Tune-Up', 'Upgrade one rig item', 600], ['Strategy Card', 'Pocket blackjack chart', 250],
];

export default {
  id: 'bar',
  title: "Stan's Bar",
  render({ go }) {
    return h('div', { class: 'screen', style: { backgroundImage: `url(${asset('bg.bar')})` } },
      h('div', { class: 'abs col', style: { left: '24px', top: '24px', width: '260px', alignItems: 'center' } },
        plaque({ portrait: 'portrait.stan', name: 'S.TAN', sub: 'Bartender' }),
        h('div', { class: 'speech', style: { marginTop: '10px' } },
          '"Sooner or later, the house wins. If you\'re ahead, there\'s no shame in going home."'),
      ),
      h('div', { class: 'abs panel bevel-out col', style: { right: '20px', top: '24px', width: '420px' } },
        h('h3', {}, 'On the Menu'),
        MENU.map(([name, text, price]) => h('div', { class: 'row bevel-in', style: { background: '#fffbe6', color: '#111', padding: '4px 6px' } },
          h('b', { style: { width: '110px' } }, name), h('span', { class: 'grow small' }, text), h('b', {}, money(price)), btn('Buy'))),
        h('div', { class: 'row' }, h('span', { class: 'grow' }), btn('Back to the floor', { onclick: () => go('floor') })),
      ),
    );
  },
};
