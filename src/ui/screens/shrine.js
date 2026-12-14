import { h } from '../dom.js';
import { btn, plaque } from '../widgets.js';
import { asset } from '../../assets/assets.js';
import { archetypes } from '../../content/archetypes.js';

export default {
  id: 'shrine',
  title: 'The Shrine of San Gaetano',
  render({ go, sucker }) {
    return h('div', { class: 'screen', style: { backgroundImage: `url(${asset('bg.shrine')})` } },
      h('div', { class: 'abs panel bevel-out col', style: { left: '12px', top: '12px', width: '360px' } },
        h('h3', {}, "Tonight's Sucker"),
        h('div', { class: 'bevel-in', style: { background: '#fffbe6', color: '#111', padding: '8px' } },
          h('div', { style: { font: "bold 16px Georgia, serif" } }, sucker.name),
          h('div', {}, `${sucker.job[0].toUpperCase()}${sucker.job.slice(1)}. Lost ${sucker.house} to ${sucker.cause}.`),
        ),
        h('div', { class: 'label' }, 'Archetype'),
        h('div', { class: 'row', style: { justifyContent: 'space-between' } },
          archetypes.map((a, i) => h('div', { class: 'col', style: { alignItems: 'center', width: '110px', opacity: i === 0 ? 1 : 0.55 } },
            h('img', { src: asset(a.portrait), width: 72, height: 72,
              style: { border: i === 0 ? '3px solid var(--accent)' : '3px solid var(--chrome-dark)', filter: i === 0 ? 'none' : 'grayscale(1)' } }),
            h('div', { class: 'small center', style: { fontWeight: 'bold' } }, a.name),
            h('div', { class: 'small center' }, i === 0 ? 'Ready' : 'Locked'),
          ))),
        h('div', { class: 'small' }, archetypes[0].twist),
        h('div', { class: 'label' }, 'House'),
        h('div', { class: 'field bevel-in', style: { textAlign: 'left' } }, 'The Starter Home — $250,000'),
        h('div', { class: 'row small' }, h('span', { class: 'tag' }, 'Corruption'), 'Opening Night (0)', h('span', { class: 'grow' }), 'Candles lit: 0'),
        btn('Light a Candle', { class: 'wide', onclick: () => go('floor') }),
      ),
      h('div', { class: 'abs col', style: { right: '16px', bottom: '16px', width: '250px', alignItems: 'flex-end' } },
        h('div', { class: 'speech' }, '"Lovely night for it. You look like someone who could use a friend."'),
        plaque({ portrait: 'portrait.gaetano', name: 'Gaetano', sub: 'Already waiting' }),
      ),
    );
  },
};
