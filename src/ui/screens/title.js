import { h } from '../dom.js';
import { btn } from '../widgets.js';
import { asset } from '../../assets/assets.js';

export default {
  id: 'title',
  title: 'Welcome',
  render({ go }) {
    return h('div', { class: 'screen', style: { backgroundImage: `url(${asset('bg.exterior')})` } },
      h('div', { class: 'safe' },
        h('div', { class: 'abs center', style: { left: 0, right: 0, top: '30px' } },
          h('div', { class: 'neon-logo' }, 'HAVOC CASINO'),
          h('div', { class: 'neon-sub' }, 'One crazy night to win your house back'),
        ),
        h('div', { class: 'abs panel bevel-out col', style: { left: '300px', top: '396px', width: '200px' } },
          btn('Free Play', { class: 'wide', onclick: () => go('freeplay') }),
          btn('New Night (preview)', { class: 'wide', onclick: () => go('shrine') }),
          btn('Continue', { class: 'wide', disabled: true }),
          btn('Options', { class: 'wide', disabled: true }),
        )),
      h('div', { class: 'abs small', style: { right: '8px', bottom: '6px', color: '#fff', textShadow: '1px 1px 0 #000' } },
        'v0.1.0 — free play tables'),
    );
  },
};
