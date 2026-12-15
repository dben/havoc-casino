// The Main Floor: the act map, where to next, your status, Scram.
import { h } from '../dom.js';
import { btn, money, modal } from '../widgets.js';
import { asset } from '../../assets/assets.js';
import { COLS } from '../../run/map.js';
import { rowClock, clockLabel, ACT_NAMES, ACT_BG } from '../../run/economy.js';
import { NODE_COLOR, nodeIcon, nodeName, nodeLines, statusBlock, drinkRow, ownedList, tutorialTip } from './common.js';

const W = 380;
const H = 548;
const x = (col) => 48 + col * ((W - 70) / (COLS - 1));
/** Rows spread over the map's height: 10 rows plus the boss, or the tutorial's six. */
const yFor = (rows) => (row) => H - 22 - (row - 1) * ((H - 44) / Math.max(5, rows));

function mapSVG(run, ui) {
  const S = run.state;
  const map = S.map;
  const rows = map.rows ?? 10;
  const y = yFor(map.boss ? rows : rows - 1);
  const next = new Set(run.choices().filter((c) => c.ok).map((c) => c.id));
  const nextAll = new Set(run.choices().map((c) => c.id));
  const done = new Set(S.done);
  const ns = 'http://www.w3.org/2000/svg';
  const el = (tag, attrs = {}, text) => {
    const e = document.createElementNS(ns, tag);
    for (const [k, v] of Object.entries(attrs)) if (v != null) e.setAttribute(k, v);
    if (text != null) e.textContent = text;
    return e;
  };
  const svg = el('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}` });
  // Row times down the left edge.
  for (let r = 1; r <= rows + (map.boss ? 1 : 0); r++) svg.append(el('text', { x: 2, y: y(r) + 4, class: 'map-time' }, clockLabel(rowClock(r, map.act)).replace(/ [AP]M/, '')));
  for (const n of Object.values(map.nodes)) {
    for (const c of n.next) {
      const m = map.nodes[c];
      const walked = done.has(n.id) && (done.has(c) || S.node?.id === c);
      svg.append(el('line', { x1: x(n.col), y1: y(n.row), x2: x(m.col), y2: y(m.row), class: `map-edge ${walked ? 'walked' : ''}` }));
    }
  }
  for (const n of Object.values(map.nodes)) {
    const cls = ['map-node', done.has(n.id) ? 'done' : '', S.at === n.id ? 'here' : '', next.has(n.id) ? 'next' : '', nextAll.has(n.id) && !next.has(n.id) ? 'short' : ''].join(' ');
    const g = el('g', { class: cls, transform: `translate(${x(n.col)} ${y(n.row)})`, 'data-node': n.id });
    g.append(el('title', {}, `${nodeName(n)}\n${nodeLines(n, run).join('\n')}`));
    const r = n.type === 'boss' ? 19 : 14;
    g.append(el('circle', { r, fill: NODE_COLOR[n.type] }));
    g.append(el('text', { y: 5, class: 'map-icon' }, nodeIcon(n)));
    if (next.has(n.id)) g.addEventListener('click', ui.do(() => run.enter(n.id)));
    svg.append(g);
  }
  return svg;
}

function choiceCard(run, ui, c) {
  const n = c.node;
  return h('div', { class: 'run-card bevel-in row', style: { alignItems: 'center' } },
    h('div', { class: 'col grow', style: { gap: '0' } },
      h('div', { style: { font: 'bold 14px Georgia, serif' } }, `${nodeIcon(n)} ${nodeName(n)}`),
      nodeLines(n, run).map((l) => h('div', { class: 'small' }, l))),
    btn(c.ok ? 'Go' : `Need ${money(c.cost)}`, { disabled: !c.ok, onclick: ui.do(() => run.enter(c.id)) }));
}

export function floor(run, ui) {
  const S = run.state;
  const choices = run.choices();
  const stuck = run.stuck();
  let dialog = null;
  if (stuck?.lend) {
    dialog = modal("Gaetano's Booth sends a note", h('div', { class: 'col' },
      h('p', {}, '"I hear you\'re a little short. Nobody leaves my casino early on account of money."'),
      h('p', { class: 'small' }, `Borrow ${money(stuck.lend)} on a marker. Markers take 25% vig at the start of each new act.`)),
    [['Call it a night', ui.do(() => run.end('busted'))], [`Borrow ${money(stuck.lend)}`, ui.do(() => run.borrow(stuck.lend))]]);
  } else if (stuck?.busted) {
    dialog = modal('Busted', h('p', {}, 'You can\'t cover a seat at any table ahead, and Gaetano has stopped taking your markers.'),
      [['Walk out into the night', ui.do(() => run.end('busted'))]]);
  }
  const act = S.map.act;
  const rows = S.map.rows ?? 10;
  return h('div', { class: 'screen', style: { backgroundImage: `url(${asset(ACT_BG[act] ?? 'bg.lobby')})` } },
    h('div', { class: 'safe' },
      h('div', { class: 'abs panel bevel-out col', style: { left: '8px', top: '8px', width: `${W + 8}px`, gap: '2px' } },
        h('div', { class: 'row' }, h('span', { class: 'tag' }, S.tutorial ? 'TUTORIAL' : `ACT ${act}`), h('b', {}, S.tutorial ? "Frankie's Night" : ACT_NAMES[act]), h('span', { class: 'grow' }),
          h('span', { class: 'small' }, S.at ? `Row ${S.map.nodes[S.at].row} of ${rows} cleared` : 'Pick a table to start')),
        h('div', { class: 'map-box bevel-in' }, mapSVG(run, ui))),
      h('div', { class: 'abs col', style: { left: `${W + 24}px`, right: '8px', top: '8px', bottom: '8px', gap: '6px' } },
        h('div', { class: 'panel bevel-out col' },
          h('h3', {}, 'Where to next?'),
          h('div', { class: 'col', style: { gap: '4px' } }, choices.map((c) => choiceCard(run, ui, c)))),
        tutorialTip(run, 'map', {}, { inline: true }),
        h('div', { class: 'row', style: { alignItems: 'stretch', gap: '6px' } },
          h('div', { class: 'panel bevel-out col grow' },
            h('h3', {}, 'Tonight'),
            statusBlock(run),
            S.tutorial ? null : btn(run.canScram() ? 'Scram' : run.scramLocked() ? 'Scram after the next stop' : `Scram at ${money(run.house().price)}`, {
              class: 'wide', disabled: !run.canScram(), onclick: ui.do(() => run.scram()),
              title: run.scramLocked() ? 'You just turned back on Sal. Finish another stop before you try again.' : 'Try to leave with the money past Sal',
            })),
          h('div', { class: 'panel bevel-out col', style: { width: '170px' } },
            h('h3', {}, 'Drinks'),
            drinkRow(run, ui),
            h('h3', {}, 'Items'),
            h('div', { class: 'scroll-list' }, ownedList(run)))))),
    dialog);
}
