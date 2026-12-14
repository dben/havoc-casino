import { h } from '../dom.js';
import { symbolSVG, money } from '../widgets.js';
import { asset } from '../../assets/assets.js';
import { createReels, spinGrid } from '../../games/slots/reels.js';
import { MACHINES, machinePaytable } from '../../games/slots/engine.js';

// Pay table rows from the engine: [symbol, 3, 4, 5 in a row]. Columns 4 and 5 need Extra Reel.
const payRows = (machine, symbols) => {
  const t = machinePaytable(MACHINES[machine]);
  return symbols.map((sym) => [sym, ...t[sym].slice(0, 3)]);
};
const PAYS = {
  luckySevens: payRows('luckySevens', ['seven', 'doublebar', 'bar', 'bell', 'lemon', 'cherry']),
  fruitStand: payRows('fruitStand', ['doublebar', 'bar', 'bell', 'lemon', 'cherry']),
};

// Payline colors, shared by the side tabs and the lines drawn over the reels.
const ROW = 44; // reel row height, matches .reel > div in slots.css
const RW = 278; // three 90px reels plus gaps
const y = (r) => ROW / 2 + ROW * r;
const LINES = {
  1: { color: '#ff2a2a', pts: [[0, y(1)], [RW, y(1)]] },
  2: { color: '#ffd400', pts: [[0, y(0)], [RW, y(0)]] },
  3: { color: '#29d0ff', pts: [[0, y(2)], [RW, y(2)]] },
  4: { color: '#ff5ad8', pts: [[0, y(0)], [RW / 2, y(1)], [RW, y(2)]] },
  5: { color: '#6cff5a', pts: [[0, y(2)], [RW / 2, y(1)], [RW, y(0)]] },
};
// Tab centers (px from the top of the reel window). Diagonals sit just outside the row they start on.
const TABS_LEFT = [[4, y(0) - 17], [2, y(0) + 2], [1, y(1)], [3, y(2) - 2], [5, y(2) + 17]];
const TABS_RIGHT = [[5, y(0) - 17], [2, y(0) + 2], [1, y(1)], [3, y(2) - 2], [4, y(2) + 17]];

const CANDLE = `<svg viewBox="0 0 28 30" width="28" height="30" xmlns="http://www.w3.org/2000/svg">
  <defs><linearGradient id="cdl" x1="0" x2="1"><stop offset="0" stop-color="#7a0000"/><stop offset=".35" stop-color="#ff6a5a"/><stop offset="1" stop-color="#8a0000"/></linearGradient>
  <linearGradient id="cdw" x1="0" x2="1"><stop offset="0" stop-color="#999"/><stop offset=".35" stop-color="#fff"/><stop offset="1" stop-color="#aaa"/></linearGradient></defs>
  <rect x="2" y="24" width="24" height="6" rx="1" fill="url(#cdw)" stroke="#222"/>
  <rect x="5" y="14" width="18" height="10" fill="url(#cdw)" stroke="#222"/>
  <path d="M5 14 V7 a9 7 0 0 1 18 0 V14z" fill="url(#cdl)" stroke="#300"/>
  <ellipse cx="11" cy="7" rx="2.5" ry="3" fill="#fff" opacity=".6"/></svg>`;

const LEVER = `<svg viewBox="0 0 44 220" width="44" height="220" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="lvm" x1="0" x2="1"><stop offset="0" style="stop-color:var(--metal-lo)"/><stop offset=".4" style="stop-color:var(--metal-hi)"/><stop offset="1" style="stop-color:var(--metal-lo)"/></linearGradient>
    <radialGradient id="lvb" cx=".35" cy=".3" r=".75"><stop offset="0" stop-color="#ffb0a0"/><stop offset=".35" stop-color="#e01a10"/><stop offset="1" stop-color="#4a0000"/></radialGradient>
  </defs>
  <rect x="0" y="140" width="20" height="74" rx="4" style="fill:url(#lvm)" stroke="#111"/>
  <rect x="24" y="30" width="7" height="160" rx="3" style="fill:url(#lvm)" stroke="#111" transform="rotate(4 27 180)"/>
  <circle cx="22" cy="180" r="13" style="fill:url(#lvm)" stroke="#111"/>
  <circle cx="22" cy="180" r="5" fill="#333"/>
  <circle cx="32" cy="26" r="15" fill="url(#lvb)" stroke="#2a0000"/></svg>`;

function linesSVG() {
  const paths = Object.entries(LINES).map(([n, { color, pts }]) =>
    `<polyline points="${pts.map((p) => p.join(',')).join(' ')}" fill="none" stroke="${color}" stroke-width="${n === '1' ? 3 : 2}" opacity="${n === '1' ? 0.95 : 0.55}"/>`);
  return `<svg class="lines" viewBox="0 0 ${RW} ${ROW * 3}" width="${RW}" height="${ROW * 3}" xmlns="http://www.w3.org/2000/svg">${paths.join('')}</svg>`;
}

const lineTabs = (side, tabs) => h('div', { class: `line-tabs ${side}` },
  tabs.map(([n, ty]) => h('div', { class: 'line-tab', style: { top: `${ty + 4}px`, background: LINES[n].color } }, String(n))));

function led(label, value, digits) {
  return h('div', { class: 'meter' },
    h('div', { class: 'led' }, h('span', { class: 'ghost' }, '8'.repeat(digits)), h('span', { class: 'val' }, String(value))),
    h('label', {}, label));
}

const key = (label, color, opts = {}) => h('button', {
  class: `key ${opts.big ? 'big' : ''}`,
  style: { '--k': color, '--glow': opts.lit ? color : 'transparent' },
}, label, opts.note ? h('small', {}, opts.note) : null);

function payTable(rows, runs = 3) {
  const cols = [3, 4, 5];
  return h('table', { class: 'paytable' },
    h('tr', {}, h('th', {}), cols.map((c, i) => h('th', {}, i === 0 ? '3 IN A ROW' : `${c}${c > runs ? ' 🔒' : ''}`))),
    rows.map(([sym, ...pays]) => h('tr', {},
      h('td', { class: 'combo', html: symbolSVG(sym, 16).repeat(3) }),
      pays.map((p, i) => h('td', { class: `c${i + 1} ${cols[i] > runs ? 'locked' : ''} ${i === 0 ? 'on' : ''}` }, p.toLocaleString('en-US'))))),
    h('tr', {},
      h('td', { class: 'combo', html: `${symbolSVG('cherry', 16).repeat(2)}<span class="any">ANY</span>` }),
      h('td', { class: 'c1 on' }, '1'), h('td', { class: 'c2 locked' }, '—'), h('td', { class: 'c3 locked' }, '—')),
    h('tr', { class: 'foot' }, h('td', { colspan: 4, html:
      `${symbolSVG('wild', 16)} SUBSTITUTES &nbsp;·&nbsp; 3 ${symbolSVG('scatter', 16)} ON REELS 1–3 = FREE SPINS` })),
  );
}

/**
 * One slot cabinet. `machine` sets the name and glass colors; `grid` is grid[row][reel].
 * Neighbors use the same builder, dimmed.
 */
function cabinet({ machine, grid, x, top = 26, dimmed = false, credits = '9750', bet = '5', paid = '0', denom = '$25' }) {
  const reelCount = grid[0].length;
  return h('div', {
    class: `slot-cab ${dimmed ? 'dimmed' : ''}`,
    style: { left: `${x}px`, top: `${top}px`, '--m-a': machine.a, '--m-b': machine.b, '--m-c': machine.c },
  },
    h('div', { class: 'cab-crown' }, h('div', { class: 'cab-candle', html: CANDLE })),
    h('div', { class: 'cab-body' },
      h('div', { class: 'cab-glass' },
        h('div', { class: 'cab-logo' }, machine.name, h('small', {}, machine.tagline)),
        payTable(machine.pays)),
      h('div', { class: 'cab-bay' },
        lineTabs('left', TABS_LEFT),
        h('div', { class: 'reels' },
          Array.from({ length: reelCount }, (_, reel) => h('div', { class: 'reel' },
            grid.map((row) => h('div', { html: symbolSVG(row[reel], 40) })))),
          h('div', { html: linesSVG(), style: { display: 'contents' } })),
        lineTabs('right', TABS_RIGHT),
        h('div', { class: 'bill-acceptor' },
          h('div', {}, 'INSERT', h('br'), 'BILLS'),
          h('div', { class: 'arrow' }),
          h('div', { class: 'arrow' }),
          h('div', { class: 'bill-slot' })),
      ),
      h('div', { class: 'cab-meters' },
        led('LINES', '5', 1),
        led('CREDITS', credits, 6),
        h('div', { class: 'meter' }, h('div', { class: 'denom' }, denom), h('label', {}, 'PER LINE')),
        led('BET', bet, 3),
        led('WINNER PAID', paid, 5)),
      h('div', { class: 'cab-warning' }, 'MALFUNCTION VOIDS ALL PAYS AND PLAYS'),
      h('div', { class: 'cab-deck' },
        key('COLOR UP', '#e8e8e8'),
        key('BET ONE', '#ffd23a'),
        key('BET MAX', '#ffd23a'),
        key('HOLD', '#3fd8d8', { note: '2 left' }),
        key('NUDGE', '#3fd8d8', { note: '1 left' }),
        key('SPIN', '#3ccf4e', { big: true, lit: true })),
      h('div', { class: 'cab-belly' }, h('div', { class: 'cab-logo' }, machine.name)),
      h('div', { class: 'cab-tray' }),
    ),
    h('div', { class: 'cab-lever', html: LEVER }),
  );
}

export default {
  id: 'slots',
  title: 'Slots — Lucky Sevens',
  render({ rng }) {
    const stream = rng.stream('reels');
    const reels = createReels(stream, 3);
    const grid = spinGrid(stream, reels, 3);
    const side = (n) => spinGrid(rng.stream(`side-${n}`), createReels(rng.stream(`side-${n}`), 3), 3);

    // The main machine follows the corruption theme; the neighbors keep their own colors.
    const lucky = { name: 'LUCKY SEVENS', tagline: 'TWO SEVENS ON EVERY REEL', a: 'var(--title-a)', b: 'var(--accent)', c: 'var(--neon-2)', pays: PAYS.luckySevens };
    const fruit = { name: 'FRUIT STAND', tagline: 'FRUIT PAYS DOUBLE', a: '#1f7a2a', b: '#f08a1a', c: '#ffe14a', pays: PAYS.fruitStand };
    const diamond = { name: 'DIAMOND MINE', tagline: 'DIAMONDS FEED THE JACKPOT', a: '#0b3d7a', b: '#2ab3d6', c: '#bff6ff', pays: PAYS.luckySevens };

    return h('div', { class: 'screen', style: { background: '#000' } },
      h('div', { class: 'slot-floor', style: { backgroundImage: `url(${asset('bg.lobby')})` } }),
      h('div', { class: 'safe' },
        cabinet({ machine: fruit, grid: side(1), x: -356, dimmed: true, credits: '0', denom: '$10' }),
        cabinet({ machine: diamond, grid: side(2), x: 696, dimmed: true, credits: '0', denom: '$50' }),
        cabinet({ machine: lucky, grid, x: 170 }),
      ),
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
