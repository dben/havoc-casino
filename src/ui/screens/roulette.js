// Roulette table, played through the engine in free play.
// The layout is drawn on a fixed grid so every bet (splits, corners, streets,
// six lines) has a click zone on the lines between numbers.
import { wheelFace, spinWheel } from '../rouletteWheel.js';
import { balance, flyChips, point, settleCash } from '../cashMotion.js';
import { playTableMotion } from '../tableMotion.js';
import { h } from '../dom.js';
import { asset } from '../../assets/assets.js';
import { portraitImage } from '../portrait.js';
import { btn, chip, CHIP_COLORS, chipRack, chipValues, statusPanel, heatBar, money, receiptLines, tableMessage } from '../widgets.js';
import { layoutRows, colorOf } from '../../games/roulette/wheel.js';
import { isDead, BET_BY_ID, betLimit, validateBets, spinWeights, designatedStraight, wheelNeighbors, BUMP_ODDS, tableSpins } from '../../games/roulette/engine.js';
import { tableRail, cheatLabel, cheatTitle, seat, sessionOver, tableItems, roundLabel, leaveLabel, leaveTitle } from '../table.js';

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
    const root = h('div', { class: 'screen roulette-table-art', style: { backgroundColor: 'var(--felt-dark)', backgroundImage: `url("${asset('bg.roulette')}")` } });
    let s = null;
    let placed = []; // [{ id, amount, chip? }] in the order placed, for Undo
    let value = 0; // selected chip value
    let armed = null; // special chip waiting for a bet, or 'fix' waiting for a number
    let fix = null; // the number The Fix will land on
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
      if (s.phase === 'review') {
        placed = s.lastBets.map((b) => ({ ...b }));
        showLanding();
        return;
      }
      msg = { text: 'Place your bets. Click a line or corner for splits, streets and corners, or the wheel strip for a sector bet. Right-click a bet to remove it.' };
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
    /** With Neighbors owned: the straight-up the engine will designate for this layout. */
    function neighborsPick(owned) {
      if (!s || !owned.some((it) => it.id === 'neighbors')) return null;
      const layout = bets().filter((b) => b.amount > 0); // exactly what spin() sends
      const i = designatedStraight(layout);
      if (i < 0) return null;
      const pocket = BET_BY_ID[layout[i].id].numbers[0];
      return { pocket, sides: wheelNeighbors(s, pocket) };
    }
    const chipsUsed = (c) => bets().filter((b) => b.chip === c).length;

    const location = (selector) => point(root, root.querySelector(selector));
    // Sector bets sit on the board's strip, at their center pocket.
    const betSpot = (id) => (BET_BY_ID[id]?.kind === 'sector' ? location(`[data-sector="${BET_BY_ID[id].numbers[2]}"]`) : location(`[data-bet="${id}"]`));
    const rack = () => point(root, root.querySelector('.chip-rack .picked') ?? root.querySelector('.chip-rack'));

    function place(id) {
      if (!s || s.phase !== 'bet') return;
      const current = bets().find((b) => b.id === id);
      const limit = betLimit(s, BET_BY_ID[id]);
      const room = Math.min(limit - (current?.amount ?? 0), s.bankroll - total());
      if (armed === 'fix') {
        const bet = BET_BY_ID[id];
        if (bet.kind !== 'straight') { msg = { text: 'Click a single number for The Fix.' }; draw(); return; }
        fix = bet.numbers[0];
        armed = null;
        msg = { text: `The Fix is on ${pocketLabel(fix)}. This spin wins up to ${money(fp.fixReady().cap)}. Place your bets.` };
        draw();
        return;
      }
      if (armed) {
        if (current?.chip) { msg = { text: 'That bet already has a special chip.' }; draw(); return; }
        if (chipsUsed(armed) >= (s.charges[armed] ?? 0)) { msg = { text: `No ${CHIP_NAMES[armed]} Chips left this session.` }; armed = null; draw(); return; }
        placed.push({ id, amount: current ? 0 : Math.min(value, Math.max(room, 0)), chip: armed });
        armed = null;
      } else {
        if (room <= 0) { msg = { text: `The limit on this bet is ${money(limit)}.` }; draw(); return; }
        // A sector bet splits evenly over its five pockets.
        const amount = BET_BY_ID[id].kind === 'sector' ? Math.floor(Math.min(value, room) / 5) * 5 : Math.min(value, room);
        if (amount <= 0) { msg = { text: 'Not enough left for a sector bet.' }; draw(); return; }
        placed.push({ id, amount });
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
      if (s.phase !== 'bet') return;
      const amount = bets().find((b) => b.id === id)?.amount;
      placed = placed.filter((p) => p.id !== id);
      draw();
      flyChips(root, amount, betSpot(id), rack());
    }

    function showLanding() {
      landed = s.pendingSpin.pocket;
      const [l1, r1, l2, r2] = wheelNeighbors(s, landed, 2).map(pocketLabel);
      const [stay, near, , far] = BUMP_ODDS;
      msg = { text: `${pocketLabel(landed)}. Keep it or bump once this session: stays put ${stay}%, ` +
        `${l1} or ${r1} ${near}% each, ${l2} or ${r2} ${far}% each.` };
    }

    async function spin() {
      const layout = bets().filter((b) => b.amount > 0);
      const err = validateBets(s, layout);
      if (err) {
        msg = { text: err === 'No bets' ? 'Place a bet first.' : `${err}.` };
        draw();
        return;
      }
      if (fix !== null && !layout.some((b) => BET_BY_ID[b.id].numbers.includes(fix))) {
        msg = { text: `Put a bet on ${fix} first, or call off The Fix.` };
        draw();
        return;
      }
      const bankroll = s.bankroll;
      const r = fp.act(GAME, { type: 'spin', bets: layout, review: fp.canCheat?.('bump') && !s.bumped, ...(fix !== null ? { fix } : {}) });
      fix = null;
      // With a Bump available the ball stops first and waits for Keep or Bump.
      const pocket = s.phase === 'review' ? s.pendingSpin.pocket : r.events.find((x) => x.type === 'spin').pocket;
      await playTableMotion(root, () => spinWheel(root, s.wheel, pocket));
      if (!root.isConnected) return;
      if (s.phase === 'review') {
        showLanding();
        draw();
        return;
      }
      settle(r, layout, bankroll);
    }

    /** Keep or Bump a stopped ball, then settle the layout it locked. */
    async function decide(type, repeatBet = false) {
      const layout = s.lastBets.map((b) => ({ ...b }));
      const bankroll = s.bankroll; // what the counter shows: the stakes are already down
      const r = fp.act(GAME, { type });
      const e = r.events.find((x) => x.type === 'spin');
      if (type === 'bump' && e.pocket !== landed) {
        await playTableMotion(root, () => spinWheel(root, s.wheel, e.pocket));
        if (!root.isConnected) return;
      }
      settle(r, layout, bankroll, repeatBet);
    }

    function settle(r, layout, bankroll, repeatBet = false) {
      const e = r.events.find((x) => x.type === 'spin');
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
      armed = null;
      if (r.over) finished(r.summary);
      const repeated = repeatBet && !r.over && s.phase === 'bet' && restoreBet();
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
      if (repeated) placed.forEach((b) => flyChips(root, b.amount, player, betSpot(b.id), 500));
    }

    function restoreBet() {
      const left = { ...s.charges };
      const layout = s.lastBets.map((b) => {
        const p = { id: b.id, amount: b.amount };
        if (b.chip && left[b.chip] > 0) { p.chip = b.chip; left[b.chip]--; }
        return p;
      });
      const error = validateBets(s, layout);
      if (error) {
        msg = { ...msg, text: `${msg?.text ?? ''} Can't repeat the full bet: ${error}.`.trim() };
        return false;
      }
      placed = layout;
      armed = null;
      return true;
    }

    function repeat() {
      const repeated = restoreBet();
      draw();
      if (repeated) placed.forEach((b) => flyChips(root, b.amount, rack(), betSpot(b.id)));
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
      if (fix !== null) mark(fix, 'FIX');
      for (const b of bets()) if (BET_BY_ID[b.id].kind === 'sector') for (const p of BET_BY_ID[b.id].numbers) mark(p, 'S');
      const nb = neighborsPick(owned);
      if (nb) {
        mark(nb.pocket, 'NB');
        for (const p of nb.sides) mark(p, 'nb');
      }
      const merged = new Map(bets().map((b) => [b.id, b]));

      const cell = (zz) => {
        const id = zz.id;
        const style = { left: `${zz.x}px`, top: `${zz.y}px`, width: `${zz.w}px`, height: `${zz.h}px` };
        let content = null;
        // Valentina's dead color (src/content/twists.js): faded, and the tooltip says why.
        const raw0 = id.startsWith('straight:') ? id.slice(9) : null;
        const dead = !!s?.rules.deadColor && (id === s.rules.deadColor || (raw0 !== null && raw0 !== '00' && isDead(s, Number(raw0))));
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
          class: `abs rl-cell ${isZeroId(id) ? 'zero' : ''} ${dead ? 'dead' : ''}`, style, title: dead ? 'Pays nothing tonight' : betTitle(id), 'data-bet': id,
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
      const chips = [...merged.values()].filter((b) => ZONE_BY_ID[b.id]).map((b) => {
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
        if (fix !== null) lines.splice(0, lines.length, `The Fix: ${fix} · wins up to ${money(fp.fixReady().cap)}`);
        if (s.rules.laPartage) lines.push('La Partage');
        const hers = fp.dealer()?.state?.pocket;
        if (s.rules.deadColor) lines.push(`${s.rules.deadColor === 'red' ? 'Red' : 'Black'} pays nothing`);
        if (hers !== undefined) lines.push(`Valentina's number: ${hers}. It pays nothing.`);
        if (owned.some((it) => it.id === 'neighbors')) {
          const nb = neighborsPick(owned);
          lines.unshift(nb ? `Neighbors: ${nb.pocket} (pays 1:1 on ${nb.sides.join(', ')})` : 'Neighbors: first straight-up bet');
        }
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
      // Earlier players' spins at a croupier's table, then yours. Free Play has only yours.
      const spins = s ? tableSpins(s) : fp.state.spins;
      const recent = spins.slice(-8);
      const chips = h('div', { class: 'row', style: { marginTop: '4px', gap: '2px' } },
        recent.length ? recent.map((n, i) => h('div', {
          class: 'rl-recent',
          style: { background: { red: '#c8102e', black: '#111', green: '#13703a' }[colorOf(n)], outline: i === recent.length - 1 ? '2px solid #fff6a0' : 'none' },
        }, String(n))) : h('div', { class: 'small' }, 'No spins yet.'));
      const sectors = s ? bets().filter((x) => BET_BY_ID[x.id].kind === 'sector') : [];
      // Croupier's Tell (Black Book): the croupier's habit is marked on the strip.
      const tell = new Set(fp.croupierTell?.() ?? []);
      const head = h('div', { class: 'row label small', title: 'Croupiers have habits: some stretch of the wheel comes up more than it should. Look for a cluster.' },
        portraitImage(host.portrait, host.name, { width: '56px', height: '56px', flexShrink: 0 }),
        h('div', { class: 'col grow', style: { gap: '2px' } },
          h('span', { style: { letterSpacing: 'normal', font: 'bold 15px Georgia' } }, host.name),
          h('span', {}, `${spins.length} SPIN${spins.length === 1 ? '' : 'S'}`),
          sectors.length ? h('span', {}, `SECTOR ${money(sectors.reduce((t, x) => t + x.amount, 0))}`) : null,
          tell.size ? h('span', { title: 'Croupier\'s Tell: this stretch comes up more than it should.' }, `HABIT ${[...tell].join(' · ')}`) : null));
      if (!s) return h('div', { class: 'abs bevel-in rl-board', style: { right: '20px' } }, head, chips);
      // Every spin at this table in wheel order (a croupier's habit shows as a cluster).
      // It doubles as the racetrack: click a pocket for a sector bet on it and its neighbors.
      const hits = new Map();
      for (const n of spins) hits.set(n, (hits.get(n) ?? 0) + 1);
      const covered = new Set(sectors.flatMap((x) => BET_BY_ID[x.id].numbers));
      const centers = new Set(sectors.map((x) => BET_BY_ID[x.id].numbers[2]));
      const betting = s.phase === 'bet';
      return h('div', { class: 'abs bevel-in rl-board', style: { right: '20px' } },
        head,
        h('div', { class: `rl-strip${betting ? ' live' : ''}` },
          s.wheel.map(({ pocket }) => h('div', {
            class: `rl-strip-col${covered.has(pocket) ? ' covered' : ''}${centers.has(pocket) ? ' center' : ''}${tell.has(pocket) ? ' tell' : ''}`,
            'data-sector': String(pocket),
            title: `${pocket}: ${hits.get(pocket) ?? 0} of ${spins.length} spins.` + (betting ? ` Click for a sector bet on ${pocket} and two neighbors each side (${BET_BY_ID[`sector:${pocket}`].numbers.join(', ')}); right-click to take it back.` : ''),
            onclick: betting ? () => place(`sector:${pocket}`) : null,
            oncontextmenu: betting ? (e) => { e.preventDefault(); remove(`sector:${pocket}`); } : null,
          }, h('div', { class: 'rl-strip-bar', style: {
            height: `${Math.min(30, 5 * (hits.get(pocket) ?? 0))}px`,
            background: { red: '#e0283f', black: '#d8d0c0', green: '#1fae5c' }[colorOf(pocket)],
          } })))),
        chips);
    }

    function felt() {
      const values = s ? chipValues(s.minimum, s.maximum) : [];
      const special = s ? Object.entries(s.charges).filter(([, n]) => n > 0) : [];
      return h('div', { class: 'abs', style: { left: '160px', top: 0, right: 0, bottom: 0, overflow: 'hidden' } },
        h('div', { class: 'abs', style: { left: '50%', width: '640px', marginLeft: '-320px', top: 0, bottom: 0 } },
          s ? wheelFace(s.wheel, s.pendingSpin?.pocket ?? fp.state.spins.at(-1)) : null,
          wheelPanel(),
          board(),
          s ? layout() : null,
          tableMessage(msg, { style: { left: '70px', width: '500px', top: '430px' } }),
          s?.phase === 'bet' ? h('div', { class: 'abs row', style: { left: 0, right: 0, top: '500px', justifyContent: 'center' } },
            chipRack(values, { selected: value, onpick: (v) => { value = v; armed = null; draw(); } }),
            special.map(([c, n]) => btn(`${CHIP_NAMES[c] ?? c} (${n - chipsUsed(c)})`, {
              class: armed === c ? 'armed' : '',
              disabled: n - chipsUsed(c) <= 0,
              title: `Click, then click a bet to put a ${CHIP_NAMES[c]} Chip on it`,
              onclick: () => { armed = armed === c ? null : c; draw(); },
            })),
            fp.fixReady?.() ? btn(fix === null ? 'The Fix' : `Call off ${fix}`, {
              class: armed === 'fix' || fix !== null ? 'armed' : '',
              title: `Click, then click a number: this spin lands on it. One use, wins up to ${money(fp.fixReady().cap)}. Carmine takes a charm later.`,
              onclick: () => {
                armed = armed === 'fix' || fix !== null ? null : 'fix';
                fix = null;
                msg = armed ? { text: 'The Fix: click the number this spin should land on.' } : null;
                draw();
              },
            }) : null) : null,
          s ? h('div', { class: 'abs small', style: { left: 0, right: 0, top: '558px', textAlign: 'center', color: '#fff', textShadow: '1px 1px 0 #000' } },
            `Straight-up limit ${money(betLimit(s, BET_BY_ID['straight:1']))} · sector ${money(betLimit(s, BET_BY_ID['sector:0']))} · outside bets ${money(s.minimum)}–${money(s.maximum)}${CHIP_NAMES[armed] ? ` · placing a ${CHIP_NAMES[armed]} Chip` : ''}`) : null));
    }

    function panel() {
      if (!s) return null;
      const betting = s.phase === 'bet';
      const reviewing = s.phase === 'review';
      return h('div', { class: 'abs', style: { left: '4px', top: '4px' } },
        statusPanel(
          [['Bet', money(total())], ['Bankroll', balance(s.bankroll, true)], ['Net Result', money(s.net)],
            ['Spin', roundLabel(s, reviewing)], ['Heat ' + fp.state.run.heat, heatBar(fp.state.run.heat)]],
          reviewing ? [
            btn('Keep ' + s.pendingSpin.pocket, { class: 'wide', onclick: () => decide('keep') }),
            btn(cheatLabel(fp, 'bump', 'Bump'), { class: 'wide', disabled: !fp.canCheat('bump'),
              title: cheatTitle(fp, 'bump', `Once per table. The ball stays put ${BUMP_ODDS[0]}% of the time; otherwise it moves one pocket (${BUMP_ODDS[1]}% each way) or two (${BUMP_ODDS[3]}% each way).`),
              onclick: () => decide('bump') }),
            btn('Repeat Bet', { class: 'wide', title: 'Keep this result and place the same bets for the next spin.', onclick: () => decide('keep', true) }),
          ] : [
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
        tableRail(fp, GAME, panel()),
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
  const name = { sector: 'Sector', straight: 'Straight', split: 'Split', street: 'Street', corner: 'Corner', line: 'Six line', dozen: 'Dozen', column: 'Column', even: 'Even money', trio: 'Trio', topline: 'Top line' }[b.kind];
  if (b.kind === 'sector') return `Sector bet on ${b.numbers[2]}: ${b.numbers.join(', ')} (a fifth of the stake on each; pays 35 to 1 on that fifth)`;
  return `${name} ${b.numbers.length <= 6 ? b.numbers.join('-') : ''} · pays ${b.pays} to 1`;
}
