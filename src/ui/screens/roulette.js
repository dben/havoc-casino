import { h } from '../dom.js';
import { btn, chip, chipRack, statusPanel, heatBar, money } from '../widgets.js';
import { layoutRows, colorOf, createWheel, spin } from '../../games/roulette/wheel.js';

const CELL = 40;

function numberCell(n, opts = {}) {
  const color = colorOf(n);
  const oval = color === 'red' ? '#c8102e' : color === 'black' ? '#111' : 'transparent';
  return h('div', { style: { width: `${CELL}px`, height: '52px', border: '1px solid var(--felt-line)', display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative' } },
    h('div', { style: { width: '30px', height: '42px', borderRadius: '50%', background: oval, color: '#fff', font: "bold 17px Georgia, serif", display: 'flex', alignItems: 'center', justifyContent: 'center', textShadow: '1px 1px 0 #000' } }, String(n)),
    opts.magnet ? h('div', { class: 'abs tag', style: { top: '-6px', right: '-6px', fontSize: '9px', padding: '0 3px', background: 'var(--accent)' } }, 'MAG') : null,
    opts.chip ? h('div', { class: 'abs', style: { bottom: '2px', right: '1px', transform: 'scale(0.7)' } }, chip(opts.chip)) : null,
  );
}

export default {
  id: 'roulette',
  title: 'Roulette — Main Floor',
  render({ rng }) {
    const stream = rng.stream('wheel');
    const wheel = createWheel();
    wheel.find((p) => p.pocket === 17).weight += 2; // a Level 1 magnet, for show
    const recent = Array.from({ length: 8 }, () => spin(stream, wheel));

    const outside = (label, w, extra = {}) => h('div', { style: { width: `${w}px`, height: '40px', border: '1px solid var(--felt-line)', display: 'flex', alignItems: 'center', justifyContent: 'center', font: "italic bold 16px Georgia, serif", color: '#fff', position: 'relative', ...extra.style } }, label, extra.chip ? h('div', { class: 'abs', style: { right: '4px', transform: 'scale(0.7)' } }, chip(extra.chip)) : null);

    const grid = h('div', { class: 'abs', style: { left: '24px', top: '150px' } },
      h('div', { class: 'row', style: { gap: 0, alignItems: 'stretch' } },
        h('div', { class: 'col', style: { gap: 0 } },
          h('div', { style: { width: '44px', height: '78px', border: '1px solid var(--felt-line)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', font: "bold 18px Georgia, serif", borderRadius: '40px 0 0 0' } }, '00'),
          h('div', { style: { width: '44px', height: '78px', border: '1px solid var(--felt-line)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', font: "bold 18px Georgia, serif", borderRadius: '0 0 0 40px' } }, '0')),
        h('div', { class: 'col', style: { gap: 0 } },
          layoutRows().map((row) => h('div', { class: 'row', style: { gap: 0 } },
            row.map((n) => numberCell(n, { magnet: n === 17, chip: n === 17 ? 100 : n === 20 ? 25 : null })),
            h('div', { style: { width: '44px', height: '52px', border: '1px solid var(--felt-line)', color: '#fff', font: "bold 12px Georgia, serif", display: 'flex', alignItems: 'center', justifyContent: 'center' } }, '2 to 1')))),
      ),
      h('div', { class: 'row', style: { gap: 0, marginLeft: '44px' } }, ['1st 12', '2nd 12', '3rd 12'].map((t) => outside(t, CELL * 4))),
      h('div', { class: 'row', style: { gap: 0, marginLeft: '44px' } },
        outside('1-18', CELL * 2), outside('EVEN', CELL * 2),
        outside(h('div', { style: { width: '44px', height: '22px', background: '#c8102e', clipPath: 'polygon(50% 0,100% 50%,50% 100%,0 50%)' } }), CELL * 2, { chip: 500 }),
        outside(h('div', { style: { width: '44px', height: '22px', background: '#111', clipPath: 'polygon(50% 0,100% 50%,50% 100%,0 50%)' } }), CELL * 2),
        outside('ODD', CELL * 2), outside('19-36', CELL * 2)),
    );

    const board = h('div', { class: 'abs bevel-in', style: { left: '330px', top: '24px', width: '250px', height: '86px', background: '#c9c08a', padding: '6px' } },
      h('div', { class: 'small label', style: { color: '#222' } }, 'LAST 8 SPINS'),
      h('div', { class: 'row', style: { marginTop: '6px', gap: '4px' } },
        recent.map((n) => h('div', { style: { width: '24px', height: '30px', display: 'flex', alignItems: 'center', justifyContent: 'center', background: { red: '#c8102e', black: '#111', green: '#13703a' }[colorOf(n)], color: '#fff', fontWeight: 'bold' } }, String(n)))),
      h('div', { class: 'small', style: { color: '#222', marginTop: '6px' } }, 'Magnet on 17 (Level 1) · Wheel: American'),
    );

    return h('div', { class: 'screen', style: { background: 'var(--chrome-face)' } },
      h('div', { class: 'abs', style: { left: '160px', top: 0, right: 0, bottom: 0, overflow: 'hidden' } },
        h('div', { class: 'felt' }),
        h('div', { class: 'abs', style: { left: '50%', width: '640px', marginLeft: '-320px', top: 0, bottom: 0 } },
          h('div', { class: 'abs', style: { left: '20px', top: '20px' } }, chipRack([25, 100, 500, 1000])),
          board, grid)),
      h('div', { class: 'abs', style: { left: '4px', top: '4px' } },
        statusPanel(
          [['Bet', money(625)], ['Bankroll', money(9375)], ['Net Result', money(-200)], ['Spin', '3 of 8 (cap 12)'], ['Heat', heatBar(14)]],
          ['Spin', 'Repeat Bet', 'Undo All', btn('Color Up', { class: 'wide', disabled: true }), 'Help'],
        )),
    );
  },
};
