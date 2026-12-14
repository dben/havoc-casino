import { h } from '../dom.js';
import { btn, symbolSVG, money } from '../widgets.js';
import { asset } from '../../assets/assets.js';
import { createReels, spinGrid } from '../../games/slots/reels.js';

const PAYS = [['seven', '7 7 7', '30'], ['doublebar', '= = =', '15'], ['bar', 'BAR ×3', '8'], ['bell', 'Bell ×3', '5'], ['lemon', 'Lemon ×3', '3'], ['cherry', 'Cherry ×3', '2']];

const led = (label, value) => h('div', { class: 'col', style: { gap: '1px', alignItems: 'center' } },
  h('div', { class: 'small', style: { color: '#ddd', fontWeight: 'bold' } }, label),
  h('div', { class: 'bevel-in', style: { background: '#120000', color: '#ff3b2f', font: "bold 18px 'Courier New', monospace", padding: '1px 8px', minWidth: '90px', textAlign: 'right' } }, value));

export default {
  id: 'slots',
  title: 'Slots — Lucky Sevens',
  render({ rng }) {
    const stream = rng.stream('reels');
    const reels = createReels(stream, 3);
    const grid = spinGrid(stream, reels, 3);

    const cabinet = h('div', { class: 'abs col', style: { left: '190px', top: '10px', width: '420px', gap: 0,
      background: 'linear-gradient(90deg, #888, #eee 15%, #aaa 50%, #eee 85%, #777)', border: '2px solid #000', padding: '10px', boxShadow: '6px 6px 0 rgba(0,0,0,0.5)' } },
      // Glass: paytable
      h('div', { style: { background: 'linear-gradient(180deg, var(--title-a), var(--accent))', border: '2px solid #000', padding: '6px' } },
        h('div', { class: 'center', style: { font: "28px 'Arial Black', Impact", color: '#fff', textShadow: '0 0 8px var(--neon-2), 3px 3px 0 #000' } }, 'LUCKY SEVENS'),
        h('div', { class: 'row', style: { flexWrap: 'wrap', gap: '4px', marginTop: '4px' } },
          PAYS.map(([sym, label, pay]) => h('div', { class: 'row', style: { width: '128px', background: 'rgba(0,0,0,0.35)', color: '#fff', padding: '1px 4px', gap: '4px' } },
            h('span', { html: symbolSVG(sym, 22) }), h('span', { class: 'grow small' }, label), h('b', {}, pay))))),
      // Reel window with payline markers
      h('div', { class: 'row', style: { marginTop: '10px', gap: '4px', alignItems: 'stretch' } },
        h('div', { class: 'col', style: { justifyContent: 'space-around', gap: 0 } },
          ['4', '1', '2', '3', '5'].map((n, i) => h('div', { class: 'tag', style: { background: i % 2 ? 'var(--title-b)' : 'var(--title-a)' } }, n))),
        h('div', { class: 'bevel-in row grow', style: { background: '#222', padding: '4px', gap: '4px' } },
          [0, 1, 2].map((reel) => h('div', { class: 'col grow', style: { background: 'linear-gradient(180deg,#bbb,#fff 25%,#fff 75%,#bbb)', gap: 0, alignItems: 'center' } },
            grid.map((row) => h('div', { html: symbolSVG(row[reel], 84) }))))),
      ),
      h('div', { class: 'row', style: { marginTop: '8px', background: '#222', padding: '6px', justifyContent: 'space-around' } },
        led('CREDITS', '9,750'), led('BET', '25'), led('PAID', '0')),
      h('div', { class: 'row', style: { marginTop: '8px', justifyContent: 'space-between' } },
        btn('Color Up'), btn('Bet One'), btn('Bet Max'), btn('Nudge (3)'), btn('Hold (2)'), btn('SPIN', { style: { fontWeight: 'bold', minWidth: '70px' } })),
    );

    return h('div', { class: 'screen', style: { backgroundImage: `url(${asset('bg.lobby')})` } },
      h('div', { class: 'dim' }),
      cabinet,
      h('div', { class: 'abs panel bevel-out col', style: { left: '8px', top: '10px', width: '168px' } },
        h('h3', {}, 'Session'),
        h('div', {}, h('span', { class: 'label' }, 'Pull: '), '4 of 20 (cap 30)'),
        h('div', {}, h('span', { class: 'label' }, 'Lines: '), '5 · 3×3 grid'),
        h('div', {}, h('span', { class: 'label' }, 'Bankroll: '), money(9750)),
        h('div', {}, h('span', { class: 'label' }, 'Jackpot: '), money(25400)),
        h('div', { class: 'small' }, 'Bounty: win on 3 lines in one pull'),
      ),
    );
  },
};
