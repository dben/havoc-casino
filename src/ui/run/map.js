// The Main Floor: the act map, where to next, your status, Scram.
import { portraitImage } from '../portrait.js';
import { venueArt, venueBadge } from '../icons.js';
import { h } from '../dom.js';
import { btn, money, modal, RARITY_COLOR } from '../widgets.js';
import { itemIcon } from '../icons.js';
import { ITEM_BY_ID } from '../../content/items/index.js';
import { asset } from '../../assets/assets.js';
import { COLS, isTierUp } from '../../run/map.js';
import { rowClock, clockLabel, ACT_NAMES, ACT_BG, BOSSES, BOSS_BY_ID } from '../../run/economy.js';
import { NODE_COLOR, nodeName, nodeLines, statusBlock, bossRules, drinkRow, ownedList, tutorialTip, talk } from './common.js';
import { describe } from '../terms.js';

const W = 392;
const H = 512;
const x = (col) => 65 + col * ((W - 92) / (COLS - 1));
/** Rows spread over the map's height: 10 rows plus the boss, or the tutorial's six. */
const yFor = (rows) => (row) => H - 26 - (row - 1) * ((H - 52) / Math.max(5, rows));

function inspect(target, node, preview, partner) {
  const show = () => {
    partner?.classList.add('linked');
    if (partner?.classList.contains('route-choice')) partner.scrollIntoView({ block: 'nearest' });
    preview(node);
  };
  const clear = () => {
    partner?.classList.remove('linked');
    preview();
  };
  for (const event of ['pointerenter', 'focusin']) target.addEventListener(event, show);
  for (const event of ['pointerleave', 'focusout']) target.addEventListener(event, clear);
}

function mapSVG(run, ui, choices, cards, preview) {
  const S = run.state;
  const map = S.map;
  const rows = map.rows ?? 10;
  const y = yFor(map.boss ? rows : rows - 1);
  const next = new Set(choices.filter((c) => c.ok).map((c) => c.id));
  const nextAll = new Set(choices.map((c) => c.id));
  const done = new Set(S.done);
  const ns = 'http://www.w3.org/2000/svg';
  const el = (tag, attrs = {}, text) => {
    const e = document.createElementNS(ns, tag);
    for (const [k, v] of Object.entries(attrs)) if (v != null) e.setAttribute(k, v);
    if (text != null) e.textContent = text;
    return e;
  };
  const svg = el('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}` });
  const defs = el('defs');
  defs.innerHTML = `<linearGradient id="map-brass" x1="0" y1="0" x2="0.7" y2="1">
    <stop stop-color="#fff0b5"/><stop offset=".36" stop-color="#b88736"/>
    <stop offset=".68" stop-color="#674116"/><stop offset="1" stop-color="#e4b957"/>
    </linearGradient>
    <linearGradient id="map-bounty" x2="0.7" y2="1">
      <stop stop-color="#fff2ad"/><stop offset="1" stop-color="#d89b26"/>
    </linearGradient>
    <radialGradient id="map-medallion" cx=".32" cy=".2" r=".86">
      <stop stop-color="#fff" stop-opacity=".26"/><stop offset=".45" stop-color="#000" stop-opacity=".12"/>
      <stop offset="1" stop-color="#000" stop-opacity=".65"/>
    </radialGradient>`;
  svg.append(defs);
  // Keep distant branches visible but dim paths that can no longer be taken.
  const reachable = new Set(nextAll);
  for (const id of reachable) for (const child of map.nodes[id].next) reachable.add(child);
  const currentRow = S.at ? map.nodes[S.at].row : 0;
  for (let r = 1; r <= rows + (map.boss ? 1 : 0); r++) {
    const active = r === currentRow + 1;
    svg.append(el('rect', { x: 1, y: y(r) - 21, width: W - 2, height: 42, rx: 5,
      fill: active ? '#67ffce22' : r % 2 ? '#fff1' : 'transparent' }));
    svg.append(el('text', { x: 6, y: y(r) + 4, class: active ? 'map-time lit' : 'map-time' },
      clockLabel(rowClock(r, map.act)).split(' ')[0]));
  }
  for (const n of Object.values(map.nodes)) {
    for (const c of n.next) {
      const m = map.nodes[c];
      const walked = done.has(n.id) && (done.has(c) || S.node?.id === c);
      const kind = walked ? 'walked' : S.at === n.id && next.has(c) ? 'open' : reachable.has(n.id) ? '' : 'past';
      const mid = (y(n.row) + y(m.row)) / 2;
      svg.append(el('path', { d: `M${x(n.col)} ${y(n.row)} C${x(n.col)} ${mid} ${x(m.col)} ${mid} ${x(m.col)} ${y(m.row)}`,
        class: `map-edge ${kind}` }));
    }
  }
  for (const n of Object.values(map.nodes)) {
    const cls = ['map-node', done.has(n.id) ? 'done' : '', S.at === n.id ? 'here' : '', next.has(n.id) ? 'next' : '', nextAll.has(n.id) && !next.has(n.id) ? 'short' : ''].join(' ');
    const g = el('g', { class: cls, transform: `translate(${x(n.col)} ${y(n.row)})`, 'data-node': n.id });
    g.append(el('title', {}, `${nodeName(n)}\n${nodeLines(n, run).join('\n')}`));
    const r = n.type === 'boss' || S.tutorial ? 20 : 16;
    if (!reachable.has(n.id) && !done.has(n.id)) g.classList.add('past');
    g.append(el('circle', { r: r + 2, class: 'map-rim' }));
    g.append(el('circle', { r, fill: NODE_COLOR[n.type], class: 'map-face' }));
    g.append(el('circle', { r, fill: 'url(#map-medallion)', class: 'map-shine' }));
    const icon = el('g', { transform: `scale(${r / 17}) translate(-16 -16)` });
    icon.innerHTML = venueArt(n);
    g.append(icon);
    if (n.bounty) g.append(el('path', { d: 'M12 -22l6 7-6 7-6-7Z', fill: 'url(#map-bounty)', stroke: '#492109' }));
    if (n.prize === 'cash') {
      g.append(el('circle', { cx: -14, cy: -14, r: 7, fill: '#2f7d4a', stroke: '#0f2a18' }));
      g.append(el('text', { x: -14, y: -10.5, 'text-anchor': 'middle', class: 'map-cash' }, '$'));
    }
    if (isTierUp(n)) {
      g.append(el('circle', { cx: -14, cy: -14, r: 7, fill: '#7a3fb0', stroke: '#2a0f3d' }));
      g.append(el('path', { d: 'M-14 -18.5l4 5h-2.5v3h-3v-3h-2.5Z', fill: '#fff' }));
    }
    if (S.tutorial) {
      const side = n.row % 2 ? 1 : -1;
      g.append(el('text', { x: side * 31, y: 4, 'text-anchor': side > 0 ? 'start' : 'end', class: 'map-caption' }, nodeName(n)));
    }
    const card = cards[choices.findIndex((c) => c.id === n.id)];
    inspect(g, n, preview, card);
    if (card) inspect(card, n, preview, g);
    if (next.has(n.id)) {
      const enter = ui.do(() => run.enter(n.id));
      g.setAttribute('tabindex', '0');
      g.setAttribute('role', 'button');
      g.setAttribute('aria-label', nodeName(n));
      g.addEventListener('click', enter);
      g.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          if (!event.repeat) enter();
        }
      });
    }
    svg.append(g);
  }
  return svg;
}

function choiceCard(run, ui, c) {
  const n = c.node;
  return h('div', { class: 'run-card bevel-in row route-choice' },
    venueBadge(n),
    h('div', { class: 'col grow', style: { gap: '0' } },
      h('div', { style: { font: 'bold 14px Georgia, serif' } }, nodeName(n)),
      nodeLines(n, run).map((l) => h('div', { class: 'small' }, describe(l)))),
    btn(c.ok ? 'Go' : `Need ${money(c.cost)}`, { disabled: !c.ok, onclick: ui.do(() => run.enter(c.id)) }));
}

export function floor(run, ui) {
  const S = run.state;
  const choices = run.choices();
  const cards = choices.map((c) => choiceCard(run, ui, c));
  const stuck = run.stuck();
  let dialog = null;
  if (stuck?.lend) {
    dialog = modal("Gaetano's Booth sends a note", h('div', { class: 'col' },
      h('p', {}, talk(run, 'gaetano.lend')),
      h('p', { class: 'small' }, describe(`Borrow ${money(stuck.lend)} on a marker. Markers take 25% vig at the start of each new act.`))),
    [['Call it a night', ui.do(() => run.end('busted'))], [`Borrow ${money(stuck.lend)}`, ui.do(() => run.borrow(stuck.lend))]]);
  } else if (S.friends) {
    // Old Friends (Black Book keystone): one uncommon charm to start the night.
    dialog = modal('Old Friends', h('div', { class: 'col', style: { gap: '6px' } },
      h('p', { class: 'small' }, 'They heard you were in town. Take one.'),
      S.friends.options.map((id) => h('div', { class: 'row', style: { gap: '8px' } },
        itemIcon(id, RARITY_COLOR[ITEM_BY_ID[id].rarity], 28),
        h('div', { class: 'grow small' }, h('b', {}, ITEM_BY_ID[id].name), h('br'), describe(ITEM_BY_ID[id].text)),
        btn('Take', { class: 'tiny', onclick: ui.do(() => run.takeFriend(id)) })))),
    [['None for me', ui.do(() => run.takeFriend(null))]]);
  } else if (stuck?.busted) {
    dialog = modal('Busted', h('p', {}, 'You can\'t cover a seat at any table ahead, and Gaetano has stopped taking your markers.'),
      [['Walk out into the night', ui.do(() => run.end('busted'))]]);
  }
  const act = S.map.act;
  const rows = S.map.rows ?? 10;
  const details = h('div', { class: 'route-details row' });
  const destination = S.map.nodes[S.map.boss] ?? Object.values(S.map.nodes).find((n) => n.type === 'walkout');
  function preview(n = destination) {
    const boss = n.type === 'boss' ? BOSS_BY_ID[n.boss] ?? BOSSES[act] : null;
    const clock = clockLabel(rowClock(n.row, act));
    details.replaceChildren(
      boss ? portraitImage(boss.portrait, boss.name, { width: '62px', height: '62px', flexShrink: 0 }) : venueBadge(n),
      h('div', { class: 'grow' },
        h('b', {}, nodeName(n)), h('span', { class: 'small' }, ' · ' + clock),
        h('div', { class: 'small' }, describe(nodeLines(n, run).join(n.type === 'table' || n.type === 'highroller' ? ' · ' : ' ')))));
  }
  preview();
  return h('div', { class: 'screen', style: { backgroundImage: `url(${asset(ACT_BG[act] ?? 'bg.lobby')})` } },
    h('div', { class: 'safe' },
      h('div', { class: 'abs floor-board col', style: { width: `${W + 16}px` } },
        h('div', { class: 'row map-title' }, h('span', { class: 'tag' }, S.tutorial ? 'TUTORIAL' : `ACT ${act}`), h('b', {}, S.tutorial ? "Frankie's Night" : ACT_NAMES[act]), h('span', { class: 'grow' }),
          h('span', { class: 'small' }, S.at ? `Row ${S.map.nodes[S.at].row} of ${rows} cleared` : 'Start at the bottom ↑')),
        h('div', { class: 'map-box' }, mapSVG(run, ui, choices, cards, preview)),
        h('div', { class: 'map-key' },
          h('span', {}, 'Next stop'), h('span', {}, 'Your path'),
          h('span', {}, 'Bounty'), h('span', {}, 'Short on cash'), S.tutorial ? null : h('span', {}, 'Cash table'))),
      h('div', { class: 'abs col floor-side', style: { left: `${W + 30}px`, right: '8px', top: '8px', bottom: '8px', gap: '6px' } },
        h('div', { class: 'panel bevel-out col route-panel' },
          h('h3', {}, 'Where to next?'),
          h('div', { class: 'col route-list' }, cards)),
        tutorialTip(run, 'map', {}, { inline: true }),
        h('div', { class: 'row', style: { alignItems: 'stretch', gap: '6px' } },
          h('div', { class: 'panel bevel-out col grow' },
            h('h3', { class: 'row' }, h('span', { class: 'grow' }, 'Tonight'),
              S.tutorial ? null : btn('Boss rules', { class: 'tiny', onclick: () => details.replaceChildren(h('div', { class: 'grow' }, bossRules(run))) })),
            statusBlock(run),
            S.tutorial ? null : btn(run.canScram() ? 'Scram' : run.scramLocked() ? 'Scram after the next stop' : `Scram at ${money(run.house().price)}`, {
              class: 'wide', disabled: !run.canScram(), onclick: ui.do(() => run.scram()),
              title: run.scramLocked() ? 'You just turned back on Sal. Finish another stop before you try again.' : 'Try to leave with the money past Sal',
            })),
          h('div', { class: 'panel bevel-out col floor-inventory', style: { width: '170px' } },
            h('h3', {}, 'Drinks'),
            drinkRow(run, ui),
            h('h3', {}, S.build && !S.partnerOffered ? 'Items · Silver for ' + run.buildChoices().find(b => b.id === S.build)?.partner.name : 'Items'),
            h('div', { class: 'scroll-list' }, ownedList(run)))),
        details)),
    dialog);
}
