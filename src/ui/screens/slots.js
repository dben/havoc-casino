// Slot machine, played through the engine in free play.
// The cabinet is drawn from the session: its reels, lines, pay table and meters.
import { balance, flyChips, point, settleCash } from '../cashMotion.js';
import { playTableMotion } from '../tableMotion.js';
import { sfx } from '../sound.js';
import { h } from '../dom.js';
import { plaque, btn, symbolSVG, money, receiptLines } from '../widgets.js';
import { asset } from '../../assets/assets.js';
import { ACT_BG } from '../../run/economy.js';
import { MACHINES, machinePaytable, stripCounts, gridFromStops, evaluateGrid, slotPayout, lineBetOptions, defaultLines, FREE_SPINS, canStash, canSwap } from '../../games/slots/engine.js';
import { createReels, buildStrip, spinGrid } from '../../games/slots/reels.js';
import { createRng, hashSeed } from '../../core/rng.js';
import { say } from '../../content/lines.js';
import { tableRail, cheatLabel, cheatTitle, seat, sessionOver, roundLabel, leaveLabel, leaveTitle } from '../table.js';

const GAME = 'slots';
const CAB_CENTER = 170;
const CAB_SPACING = 526;
const LOOK = {
  luckySevens: { name: 'LUCKY SEVENS', tagline: 'TWO SEVENS ON EVERY REEL', c: 'var(--neon-2)' },
  fruitStand: { name: 'FRUIT STAND', tagline: 'FRUIT PAYS DOUBLE', c: '#ffe14a' },
  standard: { name: 'HAVOC CLASSIC', tagline: 'ONE OF EVERYTHING', c: '#bff6ff' },
};

function cabinetStyle(machineId, x) {
  // A relative URL in --glass would resolve against the built stylesheet.
  const glass = new URL(asset('glass.' + machineId), document.baseURI);
  return {
    left: `${x}px`, top: '26px',
    '--glass': `url("${glass.href}")`,
    '--m-c': LOOK[machineId].c,
  };
}

const PAY_ORDER = ['seven', 'doublebar', 'bar', 'bell', 'lemon', 'cherry'];

// Reel window geometry (matches .reel in slots.css).
const ROW = 44;
const REEL_W = 90;
const GAP = 4;
const RW = 3 * REEL_W + 2 * GAP;
// Lines are numbered the way the glass shows them: middle row first.
// Engine order on 3 rows: top, middle, bottom, diagonal down, diagonal up, then pattern lines.
const LABEL = [2, 1, 3, 4, 5, 6, 7, 8];
const LINE_COLOR = { 1: '#ff2a2a', 2: '#ffd400', 3: '#29d0ff', 4: '#ff5ad8', 5: '#6cff5a', 6: '#ff9a2a', 7: '#ffffff', 8: '#b07aff' };

function candleArt(machineId) {
  const lens = `candle-lens-${machineId}`;
  const metal = `candle-metal-${machineId}`;
  return `<svg viewBox="0 0 28 30" width="28" height="30" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <radialGradient id="${lens}" cx="39%" cy="29%" r="76%">
        <stop offset="0" stop-color="#fff3c2"/><stop offset=".25" stop-color="#ff6250"/>
        <stop offset=".65" stop-color="#c81f26"/><stop offset="1" stop-color="#751b33"/>
      </radialGradient>
      <linearGradient id="${metal}">
        <stop offset="0" style="stop-color:var(--metal-mid)"/><stop offset=".24" style="stop-color:var(--metal-hi)"/>
        <stop offset=".5" style="stop-color:var(--metal-mid)"/><stop offset=".75" style="stop-color:var(--metal-hi)"/>
        <stop offset="1" style="stop-color:var(--metal-lo)"/>
      </linearGradient>
    </defs>
    <rect x="1" y="24" width="26" height="5" rx="2" fill="url(#${metal})"/>
    <path d="M5 24 V15 Q14 12 23 15 V24 Q14 27 5 24Z" fill="url(#${metal})"/>
    <path d="M5 14 V9 C5 3 8 1 14 1 S23 3 23 9 V14 Q14 17 5 14Z" fill="url(#${lens})"/>
    <path d="M8 12 V8 Q8 5 11 4" fill="none" stroke="#ffe7bb" stroke-opacity=".65" stroke-width="1.5" stroke-linecap="round"/>
  </svg>`;
}

function leverArt(machineId) {
  const metal = `lever-metal-${machineId}`;
  const pivot = `lever-pivot-${machineId}`;
  const knob = `lever-knob-${machineId}`;
  return `<svg viewBox="0 0 44 220" width="44" height="220" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="${metal}">
        <stop offset="0" style="stop-color:var(--metal-lo)"/><stop offset=".24" style="stop-color:var(--metal-mid)"/>
        <stop offset=".41" style="stop-color:var(--metal-hi)"/><stop offset=".64" style="stop-color:var(--metal-mid)"/>
        <stop offset=".89" style="stop-color:var(--metal-lo)"/><stop offset="1" style="stop-color:var(--metal-mid)"/>
      </linearGradient>
      <radialGradient id="${pivot}" cx="32%" cy="26%" r="80%">
        <stop offset="0" style="stop-color:var(--metal-hi)"/><stop offset=".52" style="stop-color:var(--metal-mid)"/>
        <stop offset=".86" style="stop-color:var(--metal-lo)"/><stop offset="1" style="stop-color:var(--metal-mid)"/>
      </radialGradient>
      <radialGradient id="${knob}" cx="32%" cy="24%" r="80%">
        <stop offset="0" stop-color="#ffbb9e"/><stop offset=".26" stop-color="#f96148"/>
        <stop offset=".69" stop-color="#ae2027"/><stop offset=".9" stop-color="#681731"/><stop offset="1" stop-color="#8a3444"/>
      </radialGradient>
    </defs>
    <rect x="0" y="142" width="20" height="70" rx="7" fill="url(#${metal})"/>
    <rect class="lever-shaft" x="23" y="30" width="8" height="151" rx="4" fill="url(#${metal})"/>
    <circle cx="22" cy="180" r="13" fill="url(#${pivot})"/>
    <circle cx="22" cy="180" r="5" fill="url(#${metal})"/>
    <circle class="lever-knob" cx="30" cy="26" r="13" fill="url(#${knob})"/>
  </svg>`;
}

const ptX = (reel) => reel * (REEL_W + GAP) + REEL_W / 2;
const ptY = (row) => row * ROW + ROW / 2;

function linesSVG(lines, lit) {
  const paths = lines.map((rows, i) => {
    const n = LABEL[i];
    const on = lit ? lit.has(i) : n === 1;
    const pts = rows.map((r, reel) => `${reel === 0 ? 0 : reel === rows.length - 1 ? RW : ptX(reel)},${ptY(r)}`).join(' ');
    return `<polyline points="${pts}" fill="none" stroke="${LINE_COLOR[n]}" stroke-width="${on ? 2 : 1.6}" opacity="${on ? 0.85 : lit ? 0.12 : 0.42}"/>`;
  });
  return `<svg class="lines" viewBox="0 0 ${RW} ${ROW * 3}" width="${RW}" height="${ROW * 3}" xmlns="http://www.w3.org/2000/svg">${paths.join('')}</svg>`;
}

/** Side tabs: one per line, spread out where several lines start on the same row. */
function lineTabs(lines, side) {
  const byRow = new Map();
  lines.forEach((rows, i) => {
    const r = side === 'left' ? rows[0] : rows[rows.length - 1];
    byRow.set(r, [...(byRow.get(r) ?? []), i]);
  });
  const tabs = [];
  for (const [r, list] of byRow) {
    const sorted = list.sort((a, b) => (LABEL[a] - LABEL[b]));
    // The straight row line sits in the middle of its group.
    const straight = sorted.find((i) => lines[i].every((x) => x === r));
    const others = sorted.filter((i) => i !== straight);
    const ordered = [...others.slice(0, Math.ceil(others.length / 2)), straight, ...others.slice(Math.ceil(others.length / 2))].filter((x) => x !== undefined);
    ordered.forEach((i, k) => tabs.push([LABEL[i], ptY(r) + (k - (ordered.length - 1) / 2) * 17]));
  }
  return h('div', { class: `line-tabs ${side}` },
    tabs.map(([n, ty]) => h('div', { class: 'line-tab', style: { top: `${ty + 4}px`, background: LINE_COLOR[n] } }, String(n))));
}

function led(label, value, digits, counter, title) {
  return h('div', { class: 'meter', title },
    h('div', { class: 'led' }, h('span', { class: 'ghost' }, '8'.repeat(digits)), h('span', { class: 'val', 'data-led': counter, 'data-balance': counter === 'credits' }, String(value))),
    h('label', {}, label));
}

const key = (label, color, opts = {}) => h('button', {
  class: `key ${opts.big ? 'big' : ''} ${opts.on ? 'on' : ''}`,
  style: { '--k': color, '--glow': opts.lit ? color : 'transparent' },
  disabled: opts.disabled,
  onclick: opts.onclick,
  title: opts.title,
}, label, opts.note ? h('small', {}, opts.note) : null);

function payTable(machineId, paytable, win) {
  const counts = stripCounts(MACHINES[machineId]);
  const rows = PAY_ORDER.filter((sym) => counts[sym] > 0).map((sym) => [sym, ...paytable[sym].slice(0, 3)]);
  const winRuns = new Map((win ?? []).map((w) => [w.symbol, w.run]));
  return h('table', { class: 'paytable' },
    h('tr', {}, h('th', {}), ['3 IN A ROW', '4 🔒', '5 🔒'].map((t) => h('th', {}, t))),
    rows.map(([sym, ...pays]) => h('tr', { class: winRuns.get(sym) >= 3 ? 'hit' : '' },
      h('td', { class: 'combo', html: symbolSVG(sym, 16).repeat(3) }),
      pays.map((p, i) => h('td', { class: `c${i + 1} ${i > 0 ? 'locked' : ''} ${i === 0 ? 'on' : ''}` }, p.toLocaleString('en-US'))))),
    h('tr', { class: winRuns.get('cherry') === 2 ? 'hit' : '' },
      h('td', { class: 'combo', html: `${symbolSVG('cherry', 16).repeat(2)}<span class="any">ANY</span>` }),
      h('td', { class: 'c1 on' }, '1'), h('td', { class: 'c2 locked' }, '—'), h('td', { class: 'c3 locked' }, '—')),
    h('tr', { class: 'foot' }, h('td', { colspan: 4, html:
      `${counts.wild ? `${symbolSVG('wild', 16)} SUBSTITUTES &nbsp;·&nbsp; ` : ''}3 ${symbolSVG('scatter', 16)} ON REELS 1–3 = ${FREE_SPINS} FREE SPINS` })),
  );
}

/** A dimmed neighbor machine: a fixed sample grid, click to move over. */
function neighbor(machineId, x, onclick) {
  const look = LOOK[machineId];
  const rng = createRng(`neighbor:${machineId}`);
  const reels = createReels(rng.stream('m'), 3, buildStrip(stripCounts(MACHINES[machineId])));
  const grid = spinGrid(rng.stream('r'), reels, 3);
  const lines = defaultLines(3, 3);
  return h('div', {
    class: 'slot-cab dimmed neighbor', style: cabinetStyle(machineId, x),
    onclick, title: `Move to ${MACHINES[machineId].name}`,
  },
  h('div', { class: 'cab-crown' }, h('div', { class: 'cab-candle', html: candleArt(machineId) })),
  h('div', { class: 'cab-body' },
    h('div', { class: 'cab-glass' },
      h('div', { class: 'cab-logo' }, h('span', {}, look.name), h('small', {}, look.tagline)),
      payTable(machineId, machinePaytable(MACHINES[machineId]))),
    h('div', { class: 'cab-bay' },
      lineTabs(lines, 'left'),
      h('div', { class: 'reels' },
        [0, 1, 2].map((reel) => h('div', { class: 'reel' }, grid.map((row) => h('div', { html: symbolSVG(row[reel], 46) })))),
        h('div', { html: linesSVG(lines, null), style: { display: 'contents' } })),
      lineTabs(lines, 'right')),
    h('div', { class: 'cab-meters' }, led('LINES', '5', 1), led('CREDITS', '0', 6), led('BET', '0', 4), led('WINNER PAID', '0', 5)),
    h('div', { class: 'cab-warning' }, 'MALFUNCTION VOIDS ALL PAYS AND PLAYS'),
    h('div', { class: 'cab-deck' },
      ['COLOR UP', 'BET ONE', 'BET MAX', 'HOLD', 'NUDGE'].map((k, i) => key(k, ['#e8e8e8', '#ffd23a', '#ffd23a', '#3fd8d8', '#3fd8d8'][i], { disabled: true })),
      key('SPIN', '#3ccf4e', { big: true, disabled: true })),
    h('div', { class: 'cab-tray' })),
  h('div', { class: 'cab-lever', html: leverArt(machineId) }));
}

// Build a temporary strip from the actual reel, including both visible windows.
// A pull scrolls down, while a nudge can travel one stop in either direction.
function spinReels(root, s, before, action) {
  const cabinet = root.querySelector('.slot-cab:not(.neighbor)');
  const pull = action.type === 'pull';
  const motions = [];
  if (pull) {
    sfx('lever');
    const timing = { duration: 420, easing: 'ease-in-out' };
    // Foreshorten the shaft while keeping the knob round and the pivot fixed.
    motions.push(cabinet.querySelector('.lever-shaft').animate([
      { transform: 'rotate(4deg) scaleY(1)' },
      { transform: 'rotate(4deg) scaleY(.44)', offset: .38 },
      { transform: 'rotate(4deg) scaleY(1)' },
    ], timing));
    motions.push(cabinet.querySelector('.lever-knob').animate([
      { transform: 'translateY(0) scale(1)' },
      { transform: 'translateY(86px) scale(1.12)', offset: .38 },
      { transform: 'translateY(0) scale(1)' },
    ], timing));
  }
  root.querySelector('.slot-msg')?.remove();
  cabinet.querySelectorAll('.hit').forEach((row) => row.classList.remove('hit'));
  cabinet.querySelector('.lines').style.opacity = '.15';
  cabinet.querySelectorAll('.reel').forEach((reel, i) => {
    if (pull ? action.hold?.includes(i) : action.reel !== i) return;
    const strip = s.reels[i];
    const len = strip.length;
    const up = !pull && action.dir > 0;
    const distance = pull ? len + (before[i] - s.stops[i] + len) % len : 1;
    const first = up ? before[i] : s.stops[i];
    const track = h('div', { class: 'reel-track' },
      Array.from({ length: distance + s.rows }, (_, j) =>
        h('div', { html: symbolSVG(strip[(first + j) % len], 46) })));
    reel.style.height = `${s.rows * ROW}px`;
    reel.style.overflow = 'hidden';
    reel.replaceChildren(track);
    const travel = -distance * ROW;
    const move = (y) => `translateY(${y}px)`;
    motions.push(track.animate([
      { transform: move(up ? 0 : travel), easing: pull ? 'cubic-bezier(.24,.08,.55,.98)' : 'ease-out' },
      { transform: move(up ? travel - 2 : 3), offset: .93 },
      { transform: move(up ? travel : 0) },
    ], { duration: pull ? 880 + 245 * i : 190, fill: 'both' }));
    sfx('reelStop', { delay: (pull ? 880 + 245 * i : 190) * 0.93 });
  });
  return motions;
}

export default {
  id: 'slots',
  title: 'Slots — Free Play',
  render(ctx) {
    const { fp, refresh, go } = ctx;
    const floor = fp.mode === 'run' && fp.state.run.act === 4 ? ACT_BG[4] : 'bg.lobby';
    const root = h('div', { class: 'screen slot-screen', style: { background: '#000' } });
    let s = null;
    let lineBet = 0;
    let holdMode = false;
    let pause = true;
    let held = new Set();
    let binMode = null; // 'stash' or 'swap' while picking a symbol for the Parts Bin
    let lastWins = null; // { wins, lit: Set of line indexes }
    let msg = null;
    let dialog = null;

    function sitDown() {
      const r = seat(fp, GAME, go);
      if (r.block) {
        dialog = r.block;
        return;
      }
      s = r.session;
      lineBet = s.lineBet || s.unit;
      if (s.phase === 'adjust') {
        msg = result({ events: [], log: [] });
        return;
      }
      fixBet();
      msg = { text: `${MACHINES[s.machine].name}. ${money(s.unit)} a line, ${s.lines.length} lines.` };
    }

    function fixBet() {
      const opts = lineBetOptions(s);
      if (!opts.includes(lineBet)) lineBet = [...opts].reverse().find((b) => b <= lineBet) ?? opts[0] ?? s.unit;
    }

    function finished(summary) {
      dialog = sessionOver(ctx, summary, () => { dialog = null; lastWins = null; sitDown(); draw(); });
    }

    function result(r) {
      const parts = [];
      let tone = '';
      for (const e of r.events) {
        if (e.type === 'stash') parts.push(`Stashed a ${e.sym} from reel ${e.reel + 1}.`);
        if (e.type === 'swap') parts.push(`Swapped a ${e.sym} onto reel ${e.reel + 1}; the ${e.out} goes in the bin.`);
        if (e.type === 'kick') parts.push('Shifted ' + e.moves.map((m) => 'reel ' + (m.reel + 1) + (m.dir > 0 ? ' ↑' : ' ↓')).join(', ') + '.');
        if (e.type === 'pull' && e.free) parts.push('Free spin.');
        if (e.type === 'settle') {
          lastWins = { wins: e.wins, lit: new Set(e.wins.map((w) => w.line)) };
          if (e.paid > 0) {
            parts.push(`${e.wins.length} line${e.wins.length > 1 ? 's pay' : ' pays'} ${money(e.paid)}.`);
            tone = 'win';
          } else parts.push('No win.');
        }
        if (e.type === 'freeSpins') parts.push(`Three coins: ${e.added} free spins!`);
        if (e.type === 'jackpot') {
          parts.push(`Jackpot! ${money(e.amount)}.`);
          tone = 'win';
        }
      }
      if (s.phase === 'adjust') {
        const pre = evaluateGrid(s.grid, s.lines, s.paytable);
        const { linePay, jackpot } = slotPayout(s, pre);
        lastWins = { wins: pre.wins, lit: new Set(pre.wins.map((w) => w.line)) };
        parts.push(`Pays ${money(linePay + (jackpot ?? 0))} as it stands.`);
      }
      return { text: parts.join(' '), tone, receipt: receiptLines(r.log) };
    }

    /** lead: an earlier result (Collect & Spin's collect) shown ahead of this one. */
    async function act(action, lead = null) {
      const before = [...s.stops];
      const bankroll = s.bankroll;
      const previousPayout = s.phase === 'adjust' ? slotPayout(s) : null;
      const spot = (selector) => point(root, root.querySelector('.slot-cab:not(.neighbor) ' + selector));
      if (action.type === 'pull' && !s.freeSpins) {
        flyChips(root, action.lineBet * s.lines.length, spot('[data-led="credits"]'), spot('.bill-slot'));
      }
      const r = fp.act(GAME, action);
      binMode = null;
      if (!['collect', 'stash', 'swap'].includes(action.type)) {
        await playTableMotion(root, () => spinReels(root, s, before, action));
        if (!root.isConnected) return;
      }
      msg = result(r);
      if (lead) msg = { ...msg, text: lead.text + ' ' + msg.text, receipt: [...(lead.receipt ?? []), ...(msg.receipt ?? [])] };
      if (r.over) finished(r.summary);
      else if (s.phase === 'bet') fixBet();
      draw();
      const settled = r.events.find((event) => event.type === 'settle');
      const beforePaid = settled && previousPayout ? previousPayout.linePay + (previousPayout.jackpot ?? 0) : 0;
      settleCash(root, bankroll, s.bankroll, settled?.net, settled?.paid, beforePaid);
      if (settled?.paid) flyChips(root, settled.paid, spot('.cab-tray'), spot('[data-led="credits"]'));
      if (settled?.net > 0 || r.events.some((e) => e.type === 'freeSpins')) {
        sfx('ding', { big: (settled?.wins?.length ?? 0) >= 3 || r.events.some((e) => e.type === 'freeSpins') });
      }
    }

    function spin(lead = null) {
      if (!s) return;
      if (s.phase === 'adjust') return act({ type: 'collect' });
      if (s.phase !== 'bet') return undefined;
      const hold = holdMode ? [...held].sort() : [];
      if (holdMode && (hold.length === 0 || hold.length >= s.reels.length)) {
        msg = { text: hold.length ? 'Leave at least one reel free to spin.' : 'Click the reels to hold, or press Hold again to cancel.' };
        return draw();
      }
      holdMode = false;
      held = new Set();
      return act({ type: 'pull', review: pause && fp.canCheat?.('kick'), lineBet: s.freeSpins > 0 ? s.lineBet : lineBet, ...(hold.length ? { hold } : {}) }, lead);
    }

    /** Collect the waiting pull, then pull again at the same bet. Both results stay in the message. */
    function collectAndSpin() {
      if (s?.phase !== 'adjust') return undefined;
      const r = fp.act(GAME, { type: 'collect' });
      const first = result(r);
      if (r.over) {
        msg = first;
        finished(r.summary);
        return draw();
      }
      fixBet();
      // One draw, after the reels stop: redrawing now would cut the animation off.
      return spin(first);
    }

    async function switchMachine(target, direction) {
      if (root.inert) return;
      if (!fp.canSwitch()) {
        msg = { text: fp.mode === 'run' ? 'You can only switch machines before your first pull.' : 'Finish this pull first.' };
        return draw();
      }
      const strip = root.querySelector('.slot-bank');
      const incoming = strip?.querySelector(`[data-side="${direction}"]`);
      const outgoing = strip?.querySelector('.slot-cab:not(.neighbor)');
      const neighborFilter = incoming && getComputedStyle(incoming).filter;
      fp.switchMachine(target);
      lastWins = null;
      holdMode = false;
      held = new Set();
      binMode = null;
      sitDown();
      root.classList.remove('machine-played');
      root.querySelector('.slot-neighbor-character')?.remove();
      if (incoming && outgoing && s && strip.animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        const row = machineRow();
        const next = withMeter(cabinet(CAB_CENTER + direction * CAB_SPACING), row.bank[row.at], '', bankLights(row.bank, row.at));
        incoming.replaceWith(next);
        const beyond = neighborCabinet(row, direction, CAB_CENTER + 2 * direction * CAB_SPACING);
        if (beyond) strip.append(beyond);
        const options = { duration: 340, easing: 'cubic-bezier(.2,.7,.25,1)', fill: 'forwards' };
        root.classList.add('switching-machines');
        await playTableMotion(root, () => [
          strip.animate([{ transform: 'translateX(0)' }, { transform: `translateX(${-direction * CAB_SPACING}px)` }], options),
          outgoing.animate([{ filter: 'brightness(1)' }, { filter: 'brightness(.5) saturate(.85)' }], options),
          next.animate([{ filter: neighborFilter }, { filter: 'brightness(1)' }], options),
        ]);
        root.classList.remove('switching-machines');
        if (!root.isConnected) return;
      }
      return draw();
    }

    function cabinet(x = CAB_CENTER) {
      const look = LOOK[s.machine];
      const grid = s.grid ?? gridFromStops(s.reels, s.stops, s.rows);
      const betting = s.phase === 'bet';
      const free = s.freeSpins > 0;
      const adjust = s.phase === 'adjust';
      const preview = adjust ? slotPayout(s) : null;
      const payout = preview ? preview.linePay + (preview.jackpot ?? 0) : s.lastPaid ?? 0;
      const opts = lineBetOptions(s);
      const canHold = betting && !free && s.charges.hold > 0 && !!s.grid;
      const nudging = adjust && s.charges.nudge > 0;

      const reel = (i) => h('div', {
        class: `reel ${holdMode ? 'pickable' : ''} ${held.has(i) ? 'held' : ''}`,
        onclick: holdMode ? () => { if (held.has(i)) held.delete(i); else held.add(i); draw(); } : null,
      },
      grid.map((row, r) => {
        const pick = binMode === 'stash' ? canStash(s, i, r) : binMode === 'swap' && i === s.bin?.reel && canSwap(s, r);
        return h('div', {
          html: symbolSVG(row[i], 46),
          style: pick ? { outline: '2px dashed #3fd8d8', outlineOffset: '-3px', cursor: 'pointer' } : null,
          onclick: pick ? (e) => { e.stopPropagation(); act(binMode === 'stash' ? { type: 'stash', reel: i, row: r } : { type: 'swap', row: r }); } : null,
        });
      }),
      held.has(i) ? h('div', { class: 'held-tag' }, 'HELD') : null,
      nudging ? h('button', { class: 'nudge up', title: 'Nudge up', onclick: (e) => { e.stopPropagation(); act({ type: 'nudge', reel: i, dir: 1 }); } }, '▲') : null,
      nudging ? h('button', { class: 'nudge down', title: 'Nudge down', onclick: (e) => { e.stopPropagation(); act({ type: 'nudge', reel: i, dir: -1 }); } }, '▼') : null);

      return h('div', { class: 'slot-cab', style: cabinetStyle(s.machine, x) },
        h('div', { class: 'cab-crown' }, h('div', { class: 'cab-candle', html: candleArt(s.machine) })),
        h('div', { class: 'cab-body' },
          h('div', { class: 'cab-glass' },
            h('div', { class: 'cab-logo' }, h('span', {}, look.name), h('small', {}, free ? `FREE SPINS: ${s.freeSpins} LEFT` : look.tagline)),
            payTable(s.machine, s.paytable, lastWins?.wins)),
          h('div', { class: 'cab-bay' },
            lineTabs(s.lines, 'left'),
            h('div', { class: 'reels' },
              s.reels.map((_, i) => reel(i)),
              h('div', { html: linesSVG(s.lines, lastWins?.lit ?? null), style: { display: 'contents' } })),
            lineTabs(s.lines, 'right'),
            h('div', { class: 'bill-acceptor' },
              h('div', {}, 'INSERT', h('br'), 'BILLS'),
              h('div', { class: 'arrow' }),
              h('div', { class: 'arrow' }),
              h('div', { class: 'bill-slot' }))),
          h('div', { class: 'cab-meters' },
            led('LINES', String(s.lines.length), 1),
            led('CREDITS', String(s.bankroll), 6, 'credits'),
            h('div', { class: 'meter' }, h('div', { class: 'denom' }, money(free ? s.lineBet : lineBet)), h('label', {}, 'PER LINE')),
            led('BET', String(free ? 0 : lineBet * s.lines.length), 4),
            led(adjust ? 'WINNER PAYS' : 'WINNER PAID', String(payout), 5, 'paid',
              adjust ? 'Current payout including any jackpot, before item effects.' : 'Amount paid on the last collected pull.')),
          h('div', { class: 'cab-warning' }, 'MALFUNCTION VOIDS ALL PAYS AND PLAYS'),
          h('div', { class: 'cab-deck' },
            s.cheats ? h('div', { class: 'cab-kick' }, key(cheatLabel(fp, 'kick', 'KICK'), '#ed7842', {
              title: cheatTitle(fp, 'kick', 'Shift one or two random reels by one stop. Repeat until you collect or hit the Heat cap.'),
              disabled: !adjust || !fp.canCheat('kick'), lit: adjust && fp.canCheat('kick'), onclick: () => act({ type: 'kick' }),
            })) : null,
            key(leaveLabel(s).toUpperCase(), '#e8e8e8', { disabled: !betting || free || !fp.canLeave(s), title: leaveTitle(fp, s), onclick: () => { finished(fp.leave(GAME)); draw(); } }),
            key('BET ONE', '#ffd23a', { disabled: !betting || free, onclick: () => { lineBet = opts[(opts.indexOf(lineBet) + 1) % opts.length]; draw(); } }),
            key('BET MAX', '#ffd23a', { disabled: !betting || free, onclick: () => { lineBet = opts[opts.length - 1]; draw(); } }),
            key('HOLD', '#3fd8d8', { note: `${s.charges.hold} left`, disabled: !canHold, on: holdMode, title: 'Hold reels for the next pull',
              onclick: () => { holdMode = !holdMode; held = new Set(); msg = { text: holdMode ? 'Click the reels to hold, then spin.' : 'Hold cancelled.' }; draw(); } }),
            key('NUDGE', '#3fd8d8', { note: `${s.charges.nudge} left`, disabled: !nudging, on: nudging, title: 'After a pull, use the arrows on a reel' }),
            // Lights up while a pull waits for Kick, Nudge or Collect: take the pay and pull again.
            key('COLLECT & SPIN', '#ff8a1e', { lit: adjust, disabled: !adjust, title: 'Collect this pull, then pull again at the same bet', onclick: collectAndSpin }),
            key(adjust ? 'COLLECT' : free ? 'FREE SPIN' : 'SPIN', '#3ccf4e', { big: true, lit: true, disabled: !(betting || adjust), onclick: () => spin() })),
          h('div', { class: 'cab-tray' })),
        h('button', { class: 'cab-lever', html: leverArt(s.machine), title: adjust ? 'Collect' : 'Pull', onclick: () => spin() }));
    }

    /** Parts Bin: what's stashed, swaps left, and a button to pick a symbol. */
    function binPanel() {
      const rows = [...Array(s.rows).keys()];
      const stash = s.phase === 'bet' && !!s.grid && s.reels.some((_, i) => rows.some((r) => canStash(s, i, r)));
      const swap = rows.some((r) => canSwap(s, r));
      const mode = stash ? 'stash' : swap ? 'swap' : null;
      const hint = mode === 'stash' ? 'Click a symbol to stash for a later pull (no Wilds, Coins or Sevens).' : `Click a spot on reel ${(s.bin?.reel ?? 0) + 1} to swap the stashed symbol in.`;
      return h('div', { class: 'col' },
        h('div', {}, h('span', { class: 'label' }, 'Parts Bin: '),
          s.bin ? h('span', { html: symbolSVG(s.bin.sym, 16) }) : 'empty',
          s.bin ? ` reel ${s.bin.reel + 1}` : '', ` · ${s.charges.swap} swap${s.charges.swap === 1 ? '' : 's'}`),
        mode ? btn(binMode ? 'Cancel' : mode === 'stash' ? 'Stash a symbol' : 'Swap it in', {
          title: hint,
          onclick: () => { binMode = binMode ? null : mode; msg = { text: binMode ? hint : 'Cancelled.' }; draw(); },
        }) : null);
    }

    function sessionPanel() {
      return h('div', { class: 'abs panel bevel-out col slot-session', style: { left: '6px', top: '10px', width: '158px', gap: '3px' } },
        h('h3', {}, 'Session'),
        h('div', {}, h('span', { class: 'label' }, 'Pull: '), roundLabel(s, s.phase === 'adjust')),
        s.freeSpins ? h('div', {}, h('span', { class: 'label' }, 'Free spins: '), String(s.freeSpins)) : null,
        h('div', {}, h('span', { class: 'label' }, 'Lines: '), `${s.lines.length} · ${s.reels.length}×${s.rows} grid`),
        h('div', {}, h('span', { class: 'label' }, 'Bankroll: '), balance(s.bankroll)),
        h('div', {}, h('span', { class: 'label' }, 'Net: '), money(s.net)),
        s.charges.swap !== undefined ? binPanel() : null,
        s.cheats ? h('div', { class: 'col' },
          h('b', {}, 'Heat ' + fp.state.run.heat),
          s.phase !== 'adjust' ? h('label', { title: 'Pause after each pull to decide whether to kick the machine.' },
            h('input', { type: 'checkbox', checked: pause, onchange: (e) => { pause = e.target.checked; } }), ' Pause for kicks')
            : h('div', { class: 'small' }, 'Kick moves 1–2 random reels one stop. Collect to lock in the result.')) : null,
        msg ? h('div', { class: `bevel-in slot-msg ${msg.tone ?? ''}` },
          h('div', {}, msg.text),
          msg.receipt?.length ? h('div', { class: 'receipt' }, msg.receipt.join(' · ')) : null) : null);
    }

    const machinePlayed = () => !!s && (s.roundsPlayed > 0 || !!s.pending);

    // A past sucker at the next machine (runs only), else the Lucky Lady.
    function neighborPlaque() {
      if (!machinePlayed()) return null;
      const who = fp.neighbor?.();
      // Pick chatter per paid pull so it stays consistent while the player kicks or collects.
      const pull = s.roundsPlayed + (s.pending && !s.pending.free ? 1 : 0);
      const key = `${fp.state.seed}|${fp.state.node?.id ?? 'free'}|${s.machine}|${pull}`;
      const line = who ? who.line : (pull === 1 || hashSeed(`lucky-lady|${key}`)[0] % 3 === 0 ? say('luckyLady.slots', key) : '');
      return h('div', { class: 'abs col slot-neighbor-character' },
        plaque(who ? { portrait: who.portrait, name: who.name, sub: 'Next machine' } : { portrait: 'portrait.old_lady', name: 'Lucky Lady', sub: 'Next machine' }),
        line ? h('div', { class: 'speech', 'aria-live': 'polite' }, line) : null);
    }

    // ---------- The slot bank (runs): meters, arrows, where you are in the row ----------

    /** Keep the displayed order aligned with the actual bank, including repeated machine types. */
    function machineRow() {
      const bank = fp.bank?.() ?? [];
      const machines = bank.length ? bank.map((cab) => cab.machine) : fp.machines();
      const at = bank.length ? fp.cabinet() ?? 0 : machines.indexOf(s?.machine ?? fp.state.machine);
      return { bank, machines, at };
    }

    function adjacent(row, direction) {
      if (row.machines.length < 2) return null;
      const index = (row.at + direction + row.machines.length) % row.machines.length;
      const machine = row.machines[index];
      return { machine, target: row.bank.length ? index : machine, entry: row.bank[index] };
    }

    /** A cabinet with its jackpot meter over the crown; `side` pins a neighbor's toward the middle. */
    function withMeter(cab, entry, side = '', extra = null) {
      if (!entry) return cab;
      const text = money(entry.meter);
      // With the Repairman (Black Book keystone) each cabinet shows how it's set.
      const setting = entry.setting ? h('span', { class: `cab-setting ${entry.setting}` }, entry.setting.toUpperCase()) : null;
      cab.append(h('div', { class: `cab-progressive ${side}`, title: 'Pays on the top symbol across the middle row' }, led('JACKPOT', text, text.length), setting, extra));
      return cab;
    }

    /** Left and right through the row, plus a light for each cabinet. */
    function neighborCabinet(row, direction, x = CAB_CENTER + direction * CAB_SPACING) {
      const cab = adjacent(row, direction);
      if (!cab) return null;
      const el = neighbor(cab.machine, x, () => switchMachine(cab.target, direction));
      el.dataset.side = String(direction);
      return withMeter(el, cab.entry, direction < 0 ? 'to-right' : 'to-left');
    }

    function bankControls(row) {
      if (row.machines.length < 2) return null;
      const open = fp.canSwitch();
      return [-1, 1].map((direction) => {
        const cab = adjacent(row, direction);
        return h('button', {
          class: `bank-arrow ${direction < 0 ? 'left' : 'right'}`, disabled: !open, 'aria-label': direction < 0 ? 'Previous machine' : 'Next machine',
          title: open ? `Move to ${MACHINES[cab.machine].name}` : 'Seated until the session ends',
          onclick: () => switchMachine(cab.target, direction),
        }, direction < 0 ? '‹' : '›');
      });
    }

    /** A light for each cabinet in the row, the seated one lit. */
    function bankLights(bank, at) {
      if (!bank.length) return null;
      return h('div', { class: 'bank-lights', role: 'img', 'aria-label': `Machine ${at + 1} of ${bank.length}` },
        bank.map((_, i) => h('span', { class: i === at ? 'on' : '' })));
    }

    function draw() {
      const row = machineRow();
      root.classList.toggle('machine-played', machinePlayed());
      root.replaceChildren(
        h('div', { class: 'slot-floor', style: { backgroundImage: `url(${asset(floor)})` } }),
        h('div', { class: 'safe' },
          h('div', { class: 'slot-bank' },
            neighborCabinet(row, -1), neighborCabinet(row, 1),
            s ? withMeter(cabinet(), row.bank[row.at], '', bankLights(row.bank, row.at)) : null),
          bankControls(row)),
        neighborPlaque(),
        tableRail(fp, GAME, s ? sessionPanel() : null),
        dialog);
      refresh();
    }

    sitDown();
    draw();
    return root;
  },
};
