// Roulette table, played through the engine in free play.
// The layout is drawn on a fixed grid so every bet (splits, corners, streets,
// six lines) has a click zone on the lines between numbers.
import { wheelFace, spinWheel } from '../rouletteWheel.js';
import { balance, flyChips, point, settleCash } from '../cashMotion.js';
import { playTableMotion } from '../tableMotion.js';
import { h } from '../dom.js';
import { portraitImage } from '../portrait.js';
import { btn, chip, CHIP_COLORS, chipRack, chipValues, statusPanel, heatBar, money, receiptLines, tableMessage, itemList } from '../widgets.js';
import { layoutRows, colorOf } from '../../games/roulette/wheel.js';
import { BET_BY_ID, betLimit, validateBets, spinWeights } from '../../games/roulette/engine.js';
import { seat, sessionOver, tableItems, roundLabel, leaveLabel, leaveTitle } from '../table.js';

const GAME = 'roulette';
const GX = 24; // zero column left
const GY = 224; // top of the number grid
const ZW = 44; // zero column width
const CW = 40; // number cell
const CH = 42;
const NX = GX + ZW; // left of the number grid
const OUT_H = 34;

const colOf = (n) => Math.floor((n - 1) / 3);
const rowOf = (n) => 2 - ((n - 1) % 3); // 0 = top row (3, 6 ... 36)
const OVAL = { red: '#c8102e', black: '#111', green: 'transparent' };
const CHIP_NAMES = { rubber: 'Rubber', golden: 'Golden', silver: 'Silver' };
const CHIP_RING = { rubber: '#ff8a1a', golden: '#ffd700', silver: '#e8e8f0' };

/** Every clickable bet: id, zone rectangle and where its chips sit. */
function zones() {
  const z = [];
  const add = (id, x, y, w, hh, kind = 'line') => z.push({ id, x, y, w, h: hh, cx: x + w / 2, cy: y + hh / 2, kind });
  // Cells first (they sit under the line zones).
  add('straight:00', GX, GY, ZW, CH * 1.5, 'cell');
  add('straight:0', GX, GY + CH * 1.5, ZW, CH * 1.5, 'cell');
  for (let n = 1; n <= 36; n++) add(`straight:${n}`, NX + colOf(n) * CW, GY + rowOf(n) * CH, CW, CH, 'cell');
  for (let r = 0; r < 3; r++) add(`column:${3 - r}`, NX + 12 * CW, GY + r * CH, ZW, CH, 'cell');
  for (let d = 0; d < 3; d++) add(`dozen:${d + 1}`, NX + d * CW * 4, GY + CH * 3, CW * 4, OUT_H, 'cell');
  ['low', 'even', 'red', 'black', 'odd', 'high'].forEach((id, i) => add(id, NX + i * CW * 2, GY + CH * 3 + OUT_H, CW * 2, OUT_H, 'cell'));
  // Lines between numbers.
  add('split:0-00', GX + 8, GY + CH * 1.5 - 6, ZW - 16, 12);
  for (let n = 1; n <= 36; n++) {
    const c = colOf(n);
    const r = rowOf(n);
    if (n <= 33) add(`split:${n}-${n + 3}`, NX + (c + 1) * CW - 6, GY + r * CH + 12, 12, CH - 24);
    if (n % 3 !== 0) add(`split:${n}-${n + 1}`, NX + c * CW + 8, GY + r * CH - 6, CW - 16, 12);
    if (n % 3 === 1) add(`street:${n}-${n + 1}-${n + 2}`, NX + c * CW + 8, GY + CH * 3 - 6, CW - 16, 12);
  }
  for (let n = 1; n <= 36; n++) {
    const c = colOf(n);
    const r = rowOf(n);
    if (n % 3 !== 0 && n <= 32) add(`corner:${n}-${n + 1}-${n + 3}-${n + 4}`, NX + (c + 1) * CW - 7, GY + r * CH - 7, 14, 14, 'dot');
    if (n % 3 === 1 && n <= 31) add(`line:${n}-${n + 1}-${n + 2}-${n + 3}-${n + 4}-${n + 5}`, NX + (c + 1) * CW - 7, GY + CH * 3 - 7, 14, 14, 'dot');
  }
  return z;
}
const ZONES = zones();
const ZONE_BY_ID = Object.fromEntries(ZONES.map((zz) => [zz.id, zz]));

const pocketLabel = (p) => `${p} ${{ red: 'Red', black: 'Black', green: 'Green' }[colorOf(p)]}`;

export default {
  id: 'roulette',
  title: 'Roulette — Free Play',
  render(ctx) {
    const { fp, refresh, go } = ctx;
    const root = h('div', { class: 'screen', style: { background: 'var(--chrome-face)' } });
    let s = null;
    let placed = []; // [{ id, amount, chip? }] in the order placed, for Undo
    let value = 0; // selected chip value
    let armed = null; // special chip waiting for a bet
    let msg = null;
    let dialog = null;
    let landed = null;

    function sitDown() {
      const r = seat(fp, GAME, go);
      if (r.block) {
        dialog = r.block;
        return;
      }
      s = r.session;
      placed = [];
      value = s.minimum;
      msg = { text: 'Place your bets. Click a line or corner for splits, streets and corners. Right-click a bet to remove it.' };
    }

    /** Placements merged per bet id. */
    function bets() {
      const by = new Map();
      for (const p of placed) {
        const b = by.get(p.id) ?? { id: p.id, amount: 0 };
        b.amount += p.amount;
        if (p.chip) b.chip = p.chip;
        by.set(p.id, b);
      }
      return [...by.values()];
    }
    const total = () => placed.reduce((t, p) => t + p.amount, 0);
    const chipsUsed = (c) => bets().filter((b) => b.chip === c).length;

    const location = (selector) => point(root, root.querySelector(selector));
    const betSpot = (id) => location(`[data-bet="${id}"]`);
    const rack = () => point(root, root.querySelector('.chip-rack .picked') ?? root.querySelector('.chip-rack'));

    function place(id) {
      if (!s || s.phase !== 'bet') return;
      const current = bets().find((b) => b.id === id);
      const limit = betLimit(s, BET_BY_ID[id]);
      const room = Math.min(limit - (current?.amount ?? 0), s.bankroll - total());
      if (armed) {
        if (current?.chip) { msg = { text: 'That bet already has a special chip.' }; draw(); return; }
        if (chipsUsed(armed) >= (s.charges[armed] ?? 0)) { msg = { text: `No ${CHIP_NAMES[armed]} Chips left this session.` }; armed = null; draw(); return; }
        placed.push({ id, amount: current ? 0 : Math.min(value, Math.max(room, 0)), chip: armed });
        armed = null;
      } else {
        if (room <= 0) { msg = { text: `The limit on this bet is ${money(limit)}.` }; draw(); return; }
        placed.push({ id, amount: Math.min(value, room) });
      }
      landed = null;
      draw();
      flyChips(root, placed.at(-1).amount, rack(), betSpot(id));
    }

    function takeBack(all) {
      const returned = all ? bets() : placed.slice(-1);
      placed = all ? [] : placed.slice(0, -1);
      if (all) armed = null;
      draw();
      for (const bet of returned) flyChips(root, bet.amount, betSpot(bet.id), rack());
    }

    function remove(id) {
      const amount = bets().find((b) => b.id === id)?.amount;
      placed = placed.filter((p) => p.id !== id);
      draw();
      flyChips(root, amount, betSpot(id), rack());
    }

    async function spin() {
      const layout = bets().filter((b) => b.amount > 0);
      const err = validateBets(s, layout);
      if (err) {
        msg = { text: err === 'No bets' ? 'Place a bet first.' : `${err}.` };
        draw();
        return;
      }
      const bankroll = s.bankroll;
      const r = fp.act(GAME, { type: 'spin', bets: layout });
      const e = r.events.find((x) => x.type === 'spin');
      await playTableMotion(root, () => spinWheel(root, s.wheel, e.pocket));
      if (!root.isConnected) return;
      landed = e.pocket;
      const half = e.results.some((x) => x.result === 'half');
      const pushed = e.results.some((x) => x.result === 'push');
      const net = e.net;
      msg = {
        text: `${pocketLabel(e.pocket)}. ${net > 0 ? `You win ${money(net)}.` : net < 0 ? `You lose ${money(-net)}.` : 'Even.'}${half ? ' La Partage returns half on even-money bets.' : ''}${pushed ? ' Zero Tolerance returns your outside bets.' : ''}`,
        tone: net > 0 ? 'win' : net < 0 ? 'lose' : '',
        receipt: receiptLines(r.log),
      };
      placed = [];
      if (r.over) finished(r.summary);
      draw();
      settleCash(root, bankroll, s.bankroll, net);
      const house = location('.rl-wheel');
      const player = rack();
      for (const [i, result] of e.results.entries()) {
        const spot = betSpot(result.id);
        const stake = layout[i].amount;
        const delay = Math.min(i, 5) * 35;
        if (result.amount > 0) flyChips(root, result.amount, house, spot, delay);
        if (result.amount < 0) flyChips(root, -result.amount, spot, house, delay);
        flyChips(root, stake + result.amount, spot, player, delay + (result.amount > 0 ? 300 : 0));
      }
    }

    function repeat() {
      const left = { ...s.charges };
      placed = s.lastBets.map((b) => {
        const p = { id: b.id, amount: b.amount };
        if (b.chip && left[b.chip] > 0) { p.chip = b.chip; left[b.chip]--; }
        return p;
      });
      draw();
      placed.forEach((b) => flyChips(root, b.amount, rack(), betSpot(b.id)));
    }

    function finished(summary) {
      dialog = sessionOver(ctx, summary, () => { dialog = null; landed = null; sitDown(); draw(); });
    }

    // ---------- View ----------

    function layout() {
      const owned = tableItems(fp, GAME);
      const marks = new Map(); // pocket -> labels
      const mark = (p, t) => marks.set(p, [...(marks.get(p) ?? []), t]);
      for (const it of owned) {
        if (it.id === 'magnet') mark(it.params.pocket, `M${it.params.level}`);
        if (it.id === 'gold_leaf') mark(it.params.pocket, 'GL');
        if (it.id === 'lucky_charm_pocket') mark(it.params.pocket, 'LC');
        if (it.id === 'copper_pocket') mark(it.params.pocket, 'CP');
      }
      const hers = fp.dealer()?.state?.pocket;
      if (hers !== undefined) mark(hers, 'VAL');
      const merged = new Map(bets().map((b) => [b.id, b]));

      const cell = (zz) => {
        const id = zz.id;
        const style = { left: `${zz.x}px`, top: `${zz.y}px`, width: `${zz.w}px`, height: `${zz.h}px` };
        let content = null;
        if (id.startsWith('straight:')) {
          const raw = id.slice(9);
          const n = raw === '00' ? '00' : Number(raw);
          const isZero = n === 0 || n === '00';
          content = [
            isZero ? h('div', { class: 'rl-zero' }, String(n)) : h('div', { class: 'rl-oval', style: { background: OVAL[colorOf(n)] } }, String(n)),
            marks.has(n) ? h('div', { class: 'rl-mark' }, marks.get(n).join(' ')) : null,
          ];
          if (landed === n) style.boxShadow = 'inset 0 0 0 3px #fff6a0, 0 0 10px #fff6a0';
        } else if (id.startsWith('column:')) content = h('div', { class: 'rl-out small' }, '2 to 1');
        else if (id.startsWith('dozen:')) content = h('div', { class: 'rl-out' }, ['1st 12', '2nd 12', '3rd 12'][Number(id.slice(6)) - 1]);
        else if (id === 'red' || id === 'black') content = h('div', { class: 'rl-diamond', style: { background: OVAL[id] } });
        else content = h('div', { class: 'rl-out' }, { low: '1-18', high: '19-36', even: 'EVEN', odd: 'ODD' }[id]);
        return h('div', {
          class: `abs rl-cell ${isZeroId(id) ? 'zero' : ''}`, style, title: betTitle(id), 'data-bet': id,
          onclick: () => place(id), oncontextmenu: (e) => { e.preventDefault(); remove(id); },
        }, content);
      };
      const line = (zz) => h('div', {
        class: `abs rl-zone ${zz.kind}`,
        style: { left: `${zz.x}px`, top: `${zz.y}px`, width: `${zz.w}px`, height: `${zz.h}px` },
        title: betTitle(zz.id),
        'data-bet': zz.id,
        onclick: () => place(zz.id),
        oncontextmenu: (e) => { e.preventDefault(); remove(zz.id); },
      });
      const chips = [...merged.values()].map((b) => {
        const zz = ZONE_BY_ID[b.id];
        const v = [...chipValues(s.minimum, s.maximum)].reverse().find((c) => c <= b.amount) ?? chipValues(s.minimum, s.maximum)[0];
        return h('div', { class: 'abs rl-chip', style: { left: `${zz.cx - 19}px`, top: `${zz.cy - 19}px` } },
          chip(v, { style: { '--c': CHIP_COLORS[v] ?? '#b22', ...(b.chip ? { boxShadow: `0 0 0 3px ${CHIP_RING[b.chip]}, 2px 2px 0 rgba(0,0,0,.5)` } : {}) } }),
          b.amount !== v ? h('div', { class: 'rl-chip-amt' }, money(b.amount)) : null);
      });
      return [
        ...ZONES.filter((zz) => zz.kind === 'cell').map(cell),
        ...ZONES.filter((zz) => zz.kind !== 'cell').map(line),
        ...chips,
      ];
    }

    function wheelPanel() {
      const owned = tableItems(fp, GAME);
      const lines = [];
      if (s) {
        const w = spinWeights(s, fp.env(GAME));
        const tot = w.reduce((a, b) => a + b, 0);
        const base = 1 / s.wheel.length;
        const changed = s.wheel.map((p, i) => ({ pocket: p.pocket, chance: w[i] / tot })).filter((x) => Math.abs(x.chance - base) > 1e-9 && x.chance > base);
        changed.sort((a, b) => b.chance - a.chance);
        for (const c of changed.slice(0, 3)) lines.push(`#${c.pocket}: ${(c.chance * 100).toFixed(2)}%`);
        if (changed.length > 3) lines.push(`+${changed.length - 3} more pockets`);
        if (!changed.length) lines.push(`Every pocket ${(base * 100).toFixed(2)}%`);
        else lines.push(`Others ${((Math.min(...w) / tot) * 100).toFixed(2)}%`);
        if (s.rules.laPartage) lines.push('La Partage');
        const hers = fp.dealer()?.state?.pocket;
        if (hers !== undefined) lines.push(`Valentina's number: ${hers}. It pays nothing.`);
      }
      const last = fp.state.spins.at(-1);
      return h('div', { class: 'abs bevel-in rl-board', style: { left: '20px' } },
        h('div', { class: 'small label' }, 'LAST NUMBER'),
        h('div', { class: 'rl-result' }, last == null ? '—' : pocketLabel(last)),
        h('div', { class: 'small label' }, `WHEEL · AMERICAN${owned.some((it) => it.family === 'pocket') ? ' · RIGGED' : ''}`),
        lines.map((l) => h('div', { class: 'small' }, l)));
    }

    function board() {
      const host = fp.dealer() ?? { portrait: 'portrait.croupier', name: 'Croupier' };
      const recent = fp.state.spins.slice(-8);
      return h('div', { class: 'abs bevel-in rl-board', style: { right: '20px' } },
        h('div', { class: 'row label small' },
          portraitImage(host.portrait, host.name, { width: '78px', height: '78px', flexShrink: 0 }),
          h('span', { class: 'grow', style: { letterSpacing: 'normal', font: 'bold 15px Georgia' } }, host.name)),
          h('div', { class: 'small label' }, 'LAST 8 SPINS'),
        h('div', { class: 'row', style: { marginTop: '6px', gap: '2px' } },
          recent.length ? recent.map((n, i) => h('div', {
            class: 'rl-recent',
            style: { background: { red: '#c8102e', black: '#111', green: '#13703a' }[colorOf(n)], outline: i === recent.length - 1 ? '2px solid #fff6a0' : 'none' },
          }, String(n))) : h('div', { class: 'small' }, 'No spins yet.')));
    }

    function felt() {
      const values = s ? chipValues(s.minimum, s.maximum) : [];
      const special = s ? Object.entries(s.charges).filter(([, n]) => n > 0) : [];
      return h('div', { class: 'abs', style: { left: '160px', top: 0, right: 0, bottom: 0, overflow: 'hidden' } },
        h('div', { class: 'felt' }),
        h('div', { class: 'felt-rail square' }),
        h('div', { class: 'abs', style: { left: '50%', width: '640px', marginLeft: '-320px', top: 0, bottom: 0 } },
          s ? wheelFace(s.wheel, fp.state.spins.at(-1)) : null,
          wheelPanel(),
          board(),
          s ? layout() : null,
          tableMessage(msg, { style: { left: '70px', width: '500px', top: '430px' } }),
          s ? h('div', { class: 'abs row', style: { left: 0, right: 0, top: '500px', justifyContent: 'center' } },
            chipRack(values, { selected: value, onpick: (v) => { value = v; armed = null; draw(); } }),
            special.map(([c, n]) => btn(`${CHIP_NAMES[c] ?? c} (${n - chipsUsed(c)})`, {
              class: armed === c ? 'armed' : '',
              disabled: n - chipsUsed(c) <= 0,
              title: `Click, then click a bet to put a ${CHIP_NAMES[c]} Chip on it`,
              onclick: () => { armed = armed === c ? null : c; draw(); },
            }))) : null,
          s ? h('div', { class: 'abs small', style: { left: 0, right: 0, top: '558px', textAlign: 'center', color: '#fff', textShadow: '1px 1px 0 #000' } },
            `Straight-up limit ${money(betLimit(s, BET_BY_ID['straight:1']))} · outside bets ${money(s.minimum)}–${money(s.maximum)}${armed ? ` · placing a ${CHIP_NAMES[armed]} Chip` : ''}`) : null));
    }

    function panel() {
      if (!s) return null;
      const betting = s.phase === 'bet';
      return h('div', { class: 'abs', style: { left: '4px', top: '4px' } },
        statusPanel(
          [['Bet', money(total())], ['Bankroll', balance(s.bankroll, true)], ['Net Result', money(s.net)],
            ['Spin', roundLabel(s, false)], ['Heat', heatBar(fp.state.run.heat)]],
          [
            btn('Spin', { class: 'wide', disabled: !betting || !placed.length, onclick: spin }),
            btn('Repeat Bet', { class: 'wide', disabled: !betting || !s.lastBets.length, onclick: repeat }),
            btn('Undo', { class: 'wide', disabled: !placed.length, onclick: () => takeBack(false) }),
            btn('Clear', { class: 'wide', disabled: !placed.length, onclick: () => takeBack(true) }),
            btn(leaveLabel(s), { class: 'wide', disabled: !betting || !fp.canLeave(s), title: leaveTitle(fp, s), onclick: () => { finished(fp.leave(GAME)); draw(); } }),
          ]));
    }

    function draw() {
      root.replaceChildren(
        felt(),
        panel(),
        h('div', { class: 'abs', style: { left: '4px', bottom: '4px' } }, itemList(tableItems(fp, GAME))),
        dialog);
      refresh();
    }

    sitDown();
    draw();
    return root;
  },
};

function isZeroId(id) {
  return id === 'straight:0' || id === 'straight:00';
}

function betTitle(id) {
  const b = BET_BY_ID[id];
  if (!b) return id;
  const name = { straight: 'Straight', split: 'Split', street: 'Street', corner: 'Corner', line: 'Six line', dozen: 'Dozen', column: 'Column', even: 'Even money', trio: 'Trio', topline: 'Top line' }[b.kind];
  return `${name} ${b.numbers.length <= 6 ? b.numbers.join('-') : ''} · pays ${b.pays} to 1`;
}
