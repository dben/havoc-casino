// Craps, "Back Alley Dice", shared by Free Play and the night run.
// You set a layout (what each spot should hold), then throw. Bets that ride stay on the
// felt between rolls; the one-roll bets come back to the layout by default ("same bets").
import { balance, flyChips, point, settleCash } from '../cashMotion.js';
import { sfx } from '../sound.js';
import { playTableMotion } from '../tableMotion.js';
import { h } from '../dom.js';
import { asset } from '../../assets/assets.js';
import { btn, plaque, chipRack, chipStack, chipValues, statusPanel, heatBar, money, receiptLines, tableMessage } from '../widgets.js';
import {
  legalActions, checkLayout, repeatLayout, standing, maxOdds, felt, betValues, SPOTS, POINTS,
} from '../../games/craps/engine.js';
import { archetypes, ARCHETYPE_BY_ID } from '../../content/archetypes.js';
import { tableRail, seat, sessionOver, roundLabel, leaveLabel, leaveTitle } from '../table.js';

const GAME = 'craps';
const PIPS = { 1: [[50, 50]], 2: [[27, 27], [73, 73]], 3: [[25, 25], [50, 50], [75, 75]], 4: [[27, 27], [73, 27], [27, 73], [73, 73]],
  5: [[25, 25], [75, 25], [50, 50], [25, 75], [75, 75]], 6: [[27, 22], [73, 22], [27, 50], [73, 50], [27, 78], [73, 78]] };
const ratio = (x) => (Number.isInteger(x) ? `${x} to 1` : x === 1.5 ? '3 to 2' : x === 1.2 ? '6 to 5' : `${x} to 1`);
const placePays = (n) => (n === 7 ? '7 to 6' : n === 8.4 ? '7 to 5' : `${n} to 6`);

/** A die face in SVG. `loaded` marks a Shaved Die's favored face. */
function dieSVG(n, { loaded = false, size = 52 } = {}) {
  const pips = (PIPS[n] ?? []).map(([x, y]) => `<circle cx="${x}" cy="${y}" r="9" fill="${n === 1 ? '#c8102e' : '#f8f2e4'}"/>`).join('');
  return h('div', { class: `cr-die ${loaded ? 'loaded' : ''}`, style: { width: `${size}px`, height: `${size}px` },
    html: `<svg viewBox="0 0 100 100"><rect x="3" y="3" width="94" height="94" rx="16" fill="#b3121f" stroke="#4a0008" stroke-width="4"/>
      <rect x="10" y="8" width="80" height="22" rx="10" fill="#ffffff22"/>${pips}</svg>` });
}

/** Where each spot sits on the felt (px within the 720-wide layout). */
const SPOT_BOX = {
  come: { x: 12, y: 178, w: 474, h: 50 },
  field: { x: 12, y: 234, w: 474, h: 54 },
  dontPass: { x: 12, y: 294, w: 474, h: 30 },
  pass: { x: 12, y: 330, w: 380, h: 50 },
  odds: { x: 400, y: 330, w: 86, h: 50 },
  hard6: { x: 498, y: 106, w: 63, h: 46 },
  hard8: { x: 565, y: 106, w: 63, h: 46 },
  hard4: { x: 498, y: 156, w: 63, h: 46 },
  hard10: { x: 565, y: 156, w: 63, h: 46 },
  any7: { x: 498, y: 206, w: 130, h: 40 },
};
const pointBox = (n) => ({ x: 12 + POINTS.indexOf(n) * 80, y: 106, w: 74, h: 66 });
const boxOf = (spot) => SPOT_BOX[spot] ?? (spot.startsWith('place') ? pointBox(Number(spot.slice(5))) : null);

function describe(s, events) {
  const parts = [];
  let tone = '';
  for (const e of events) {
    if (e.type === 'load') parts.push(`The shaved die favors ${e.face}s.`);
    if (e.type === 'sticky') parts.push(`${e.dice[0]} and ${e.dice[1]}: seven, but the Sticky Die hangs on the rail. Throw again.`);
    if (e.type === 'settle') {
      const hard = e.hard && [4, 6, 8, 10].includes(e.total) ? ' the hard way' : '';
      parts.push(`${e.dice[0]} and ${e.dice[1]}: ${e.total}${hard}.`);
      if (e.pointSet) parts.push(`The point is ${e.pointSet}.`);
      if (e.pointMade) parts.push('Point made, winner!');
      if (e.sevenOut) parts.push('Seven out.');
      else if (e.comeOut && [7, 11].includes(e.total)) parts.push('Front line winner.');
      else if (e.comeOut && [2, 3, 12].includes(e.total)) parts.push('Craps.');
      if (e.net > 0) { parts.push(`You win ${money(e.net)}.`); tone = 'win'; }
      else if (e.net < 0) { parts.push(`You lose ${money(-e.net)}.`); tone = 'lose'; }
    }
    if (e.type === 'newShooter') parts.push('The dice come back to you.');
  }
  if (!events.some((e) => e.type === 'settle')) parts.push(s.point == null ? 'Come-out roll. Bet the Pass Line or Don\'t Pass.' : `The point is ${s.point}.`);
  return { text: parts.join(' '), tone };
}

export default {
  id: 'craps',
  title: 'Craps — Free Play',
  render(ctx) {
    const { fp, refresh, go } = ctx;
    const root = h('div', { class: 'screen', style: { backgroundColor: '#07402a', backgroundImage: `url("${asset('bg.craps')}")` } });
    let s = null;
    let want = {};
    let value = 0;
    let msg = null;
    let dialog = null;
    let setDie = null; // Dice Control: the face chosen for the next throw, or 'choose'
    let tumble = false;

    function sitDown() {
      const r = seat(fp, GAME, go);
      if (r.block) {
        dialog = r.block;
        return;
      }
      s = r.session;
      value = s.minimum;
      want = repeatLayout(s);
      msg = { text: s.roundsPlayed ? `Welcome back. ${describe(s, []).text}` : 'You have the dice. Bet the Pass Line, then throw.' };
    }

    function finished(summary) {
      dialog = sessionOver(ctx, summary, () => { dialog = null; sitDown(); draw(); });
    }

    const location = (spot) => point(root, root.querySelector(`[data-spot="${spot}"]`));
    const rack = () => point(root, root.querySelector('.chip-rack .picked') ?? root.querySelector('.chip-rack'));

    /** Can this spot take more chips now? Returns a reason when not. */
    function closed(spot) {
      if (s.phase === 'over') return 'The session is over.';
      if ((spot === 'pass' || spot === 'dontPass') && s.point != null) return 'Line bets wait for the next come-out.';
      if (spot === 'come' && s.point == null) return 'Come bets need a point. Bet the Pass Line on the come-out.';
      if (spot === 'odds' && !(s.point != null && (want.pass ?? 0) > 0)) return 'Odds go behind a Pass Line bet once there is a point.';
      return null;
    }

    function add(spot) {
      const why = closed(spot);
      if (why) { msg = { text: why }; draw(); return; }
      const now = want[spot] ?? 0;
      const cap = spot === 'odds' ? maxOdds(s, want.pass) : s.maximum;
      let amount = Math.min(cap, now + value);
      // A first chip on a spot meets the minimum (Odds have none).
      if (spot !== 'odds' && amount < s.minimum) amount = Math.min(cap, s.minimum);
      // Place bets pay 7 to 6: round them to a multiple of 6 when the chip allows.
      if (spot.startsWith('place') && amount >= 6) amount = Math.max(s.minimum, Math.floor(amount / 6) * 6);
      const next = { ...want, [spot]: amount };
      const check = checkLayout(s, next);
      if (!check.ok && check.reason !== 'Put a bet down') { msg = { text: `${check.reason}.` }; draw(); return; }
      if (amount === now) return;
      want = next;
      draw();
      flyChips(root, amount - now, rack(), location(spot));
    }

    function remove(spot) {
      if (s.phase === 'over') return;
      const floor = (spot === 'pass' || spot === 'dontPass') && s.point != null ? standing(s)[spot] : 0;
      const now = want[spot] ?? 0;
      if (now <= floor) return;
      want = { ...want, [spot]: floor };
      draw();
      flyChips(root, now - floor, location(spot), rack());
    }

    /** Everything that can come down comes down; line bets on a point stay. */
    function clearNew() {
      want = Object.fromEntries(SPOTS.map((k) => [k, 0]));
      if (s.point != null) Object.assign(want, { pass: s.bets.pass, dontPass: s.bets.dontPass });
      draw();
    }

    async function throwDice() {
      const check = checkLayout(s, want);
      if (!check.ok) { msg = { text: check.reason === 'Put a bet down' ? 'Put a bet down first.' : `${check.reason}.` }; draw(); return; }
      const bankroll = s.bankroll + felt(s);
      const action = { type: 'roll', layout: want };
      if (typeof setDie === 'number') action.set = { die: 0, face: setDie };
      const r = fp.act(GAME, action);
      setDie = null;
      msg = { ...describe(s, r.events), receipt: receiptLines(r.log) };
      if (r.over) finished(r.summary);
      if (s.phase !== 'over') want = repeatLayout(s);
      tumble = true;
      draw();
      tumble = false;
      sfx('card');
      await playTableMotion(root, () => [...root.querySelectorAll('.cr-tray .cr-die')].map((el, i) => el.animate([
        { transform: 'translate(260px, -40px) rotate(540deg)', opacity: 0.2 },
        { transform: 'translate(40px, 10px) rotate(160deg)', opacity: 1, offset: 0.7 },
        { transform: 'none', opacity: 1 },
      ], { duration: 620, delay: i * 70, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'backwards' })));
      if (!root.isConnected) return;
      const st = r.events.find((e) => e.type === 'settle');
      settleCash(root, bankroll, s.bankroll + felt(s), st?.net);
    }

    function load(face) {
      const r = fp.act(GAME, { type: 'load', face });
      msg = describe(s, r.events);
      draw();
    }

    function leave() {
      finished(fp.leave(GAME));
      draw();
    }

    // ---------- View ----------

    function spot(id, label, sub, extra = {}) {
      const b = boxOf(id);
      const amount = want[id] ?? 0;
      const riding = STANDS.has(id) ? s?.bets[id] ?? 0 : 0;
      const shut = s && closed(id) && !amount;
      return h('div', {
        class: `abs cr-spot ${shut ? 'shut' : ''} ${extra.class ?? ''}`, 'data-spot': id,
        style: { left: `${b.x}px`, top: `${b.y}px`, width: `${b.w}px`, height: `${b.h}px` },
        title: extra.title, onclick: () => add(id), oncontextmenu: (e) => { e.preventDefault(); remove(id); },
      },
      h('div', { class: 'cr-label' }, label), sub ? h('div', { class: 'cr-sub' }, sub) : null,
      amount ? h('div', { class: `cr-chips ${amount !== riding ? 'new' : ''}` }, chipStack(amount, s ? chipValues(s.minimum, s.maximum) : undefined)) : null);
    }

    function feltView() {
      const rules = s?.rules;
      const v = rules ? betValues(rules) : null;
      const edge = (k, n) => {
        if (!v || !fp.owns?.('strategy_card')) return '';
        const x = n != null ? v[k][n] : v[k];
        return ` Strategy Card: ${x >= 0 ? '+' : ''}${(x * 100).toFixed(1)}% per bet.`;
      };
      const face = rules?.load?.[0]?.face;
      const dice = s?.dice ?? [5, 2];
      const comeOn = new Map();
      for (const c of s?.come ?? []) comeOn.set(c.point, (comeOn.get(c.point) ?? 0) + c.amount);

      const points = POINTS.map((n) => {
        const b = pointBox(n);
        const placeable = n === 6 || n === 8;
        const on = s?.point === n;
        const inner = [
          h('div', { class: 'cr-num' }, n === 6 ? 'SIX' : n === 9 ? 'NINE' : String(n)),
          on ? h('div', { class: 'cr-puck on' }, 'ON') : null,
          comeOn.get(n) ? h('div', { class: 'cr-come-chip', title: `Come bet on ${n}` }, money(comeOn.get(n))) : null,
        ];
        if (!placeable) {
          return h('div', { class: `abs cr-spot cr-point ${on ? 'lit' : ''}`, style: { left: `${b.x}px`, top: `${b.y}px`, width: `${b.w}px`, height: `${b.h}px` },
            title: `Odds behind a ${n} pay ${ratio(rules?.oddsPay[n] ?? 1)}.` }, inner);
        }
        const id = `place${n}`;
        const amount = want[id] ?? 0;
        return h('div', {
          class: `abs cr-spot cr-point place ${on ? 'lit' : ''}`, 'data-spot': id,
          style: { left: `${b.x}px`, top: `${b.y}px`, width: `${b.w}px`, height: `${b.h}px` },
          title: `Place ${n}: wins if ${n} comes before a 7, pays ${placePays(rules?.place ?? 7)}, and stays up. Off on the come-out.${edge(id)}`,
          onclick: () => add(id), oncontextmenu: (e) => { e.preventDefault(); remove(id); },
        }, inner, h('div', { class: 'cr-sub' }, `PLACE ${placePays(rules?.place ?? 7)}`),
        amount ? h('div', { class: 'cr-chips' }, chipStack(amount, chipValues(s.minimum, s.maximum))) : null);
      });

      const fieldPays = rules ? [2, 3, 4, 9, 10, 11, 12].map((t) => (rules.field[t] > 1 ? `${t} pays ${rules.field[t]} to 1` : String(t))).join(' · ') : '';
      const loadedFaces = face ? `Shaved die on ${face}` : null;

      return h('div', { class: 'abs cr-table', style: { left: '160px', top: 0, right: 0, bottom: 0 } },
        h('div', { class: 'abs cr-layout', style: { left: '50%', width: '640px', marginLeft: '-320px', top: 0, bottom: 0 } },
          // The printed layout (Codex art, tools/art/prompts/decal-craps.txt): ink only, under the live spots.
          h('div', { class: 'abs cr-decal', style: { backgroundImage: `url("${asset('table.craps')}")` } }),
          h('div', { class: 'cr-print' },
            h('div', { class: 'sm-title' }, 'BACK ALLEY DICE'),
            rules ? h('div', { class: 'sm-rules' }, `Odds ${rules.odds}× · Hardways ${rules.hard[6]} to 1 and ${rules.hard[4]} to 1 · Any 7 pays ${rules.any7} to 1${rules.eleven > 1 ? ` · Yo 11 pays ${rules.eleven} to 1` : ''}`) : null),
          h('div', { class: 'abs cr-tray row', style: { left: '12px', top: '40px', width: '474px' } },
            dieSVG(dice[0], { loaded: face === dice[0] }), dieSVG(dice[1], { loaded: rules?.matched && face === dice[1] }),
            h('div', { class: 'cr-status' },
              h('b', {}, s?.point != null ? `POINT ${s.point}` : 'COME-OUT'),
              h('div', { class: 'small' }, s ? `Shooter ${s.shooters} · ${s.shooter.points} point${s.shooter.points === 1 ? '' : 's'} made` : ''),
              loadedFaces ? h('div', { class: 'small' }, loadedFaces) : null)),
          ...points,
          spot('come', 'COME', 'like the Pass Line, rolled while a point is on', { title: `Come: a Pass Line bet made while a point is on. 7 or 11 wins, 2, 3 or 12 loses, any other number becomes its point.${edge('come')}` }),
          spot('field', 'FIELD', fieldPays, { title: `Field: one roll. Wins on ${fieldPays} (the rest pay 1 to 1); 5, 6, 7 and 8 lose.${edge('field')}` }),
          spot('dontPass', "DON'T PASS BAR", rules?.barTwelve === false ? '12 wins' : 'bar 12', { title: `Don't Pass: 2 or 3 wins on the come-out, 7 or 11 loses${rules?.barTwelve === false ? '' : ', 12 pushes'}; then a 7 before the point wins.${edge('dontPass')}` }),
          spot('pass', 'PASS LINE', null, { title: `Pass Line: 7 or 11 on the come-out wins, 2, 3 or 12 loses; any other number is the point, and it must come again before a 7.${edge('pass')}` }),
          spot('odds', 'ODDS', s?.point != null ? ratio(rules.oddsPay[s.point]) : 'true odds', { class: 'prop', title: `Odds behind the Pass Line: up to ${rules?.odds ?? 2}× your Pass bet once there is a point. Pays true odds, so the house has no edge on it.${s?.point != null ? edge('odds', s.point) : ''}` }),
          spot('hard6', 'HARD 6', `${rules?.hard[6] ?? 9} to 1`, { class: 'prop', title: `Hard 6: 3 and 3 before an easy 6 or a 7. Stays up after a win; off on the come-out.${edge('hard6')}` }),
          spot('hard8', 'HARD 8', `${rules?.hard[8] ?? 9} to 1`, { class: 'prop', title: `Hard 8: 4 and 4 before an easy 8 or a 7.${edge('hard8')}` }),
          spot('hard4', 'HARD 4', `${rules?.hard[4] ?? 7} to 1`, { class: 'prop', title: `Hard 4: 2 and 2 before an easy 4 or a 7.${edge('hard4')}` }),
          spot('hard10', 'HARD 10', `${rules?.hard[10] ?? 7} to 1`, { class: 'prop', title: `Hard 10: 5 and 5 before an easy 10 or a 7.${edge('hard10')}` }),
          spot('any7', 'ANY 7', `${rules?.any7 ?? 4} to 1`, { class: 'prop red', title: `Any 7: one roll, pays ${rules?.any7 ?? 4} to 1.${edge('any7')}` }),
          tableMessage(msg, { style: { left: '12px', width: '454px', top: '392px' } }),
          s && s.phase !== 'over' ? h('div', { class: 'abs row', style: { left: '12px', width: '474px', top: '520px', justifyContent: 'center' } },
            chipRack(chipValues(s.minimum, s.maximum), { selected: value, onpick: (x) => { value = x; draw(); } })) : null,
          h('div', { class: 'abs small cr-help', style: { left: '498px', top: '256px', width: '130px' } },
            'Click a spot to add the chip you hold; right-click to take a bet down. Bets that ride stay on the felt between rolls.'),
          h('div', { class: 'abs', style: { left: '500px', top: '400px', transform: 'scale(0.75)', transformOrigin: 'top left' } },
            plaque({ portrait: fp.state.tutorial ? 'portrait.frankie' : (ARCHETYPE_BY_ID[fp.state.archetype] ?? archetypes[0]).portrait, name: 'Shooter', sub: s ? balance(s.bankroll) : '' })),
        ));
    }

    function panel() {
      if (!s) return null;
      const legal = legalActions(s);
      const can = (type) => legal.some((a) => a.type === type);
      const check = s.phase !== 'over' ? checkLayout(s, want) : { ok: false };
      const onFelt = Object.entries(want).reduce((a, [, x]) => a + (x ?? 0), 0) + s.come.reduce((a, c) => a + c.amount, 0);
      const buttons = [];
      if (s.phase !== 'over') {
        buttons.push(btn(setDie != null && setDie !== 'choose' ? `Throw (die set to ${setDie})` : 'Throw', {
          class: 'wide', disabled: !check.ok, onclick: throwDice,
          title: check.ok ? (check.cost > 0 ? `Puts ${money(check.cost)} more on the felt.` : null) : check.reason,
        }));
        buttons.push(btn('Clear new bets', { class: 'wide', onclick: clearNew, title: 'Take down everything that can come down. Pass and Come bets on a point stay.' }));
        if (s.charges.set > 0) {
          buttons.push(btn(setDie == null ? `Dice Control (${s.charges.set})` : 'Cancel Dice Control', { class: 'wide',
            onclick: () => { setDie = setDie == null ? 'choose' : null; draw(); },
            title: 'Set one die to the face you want for the next throw.' }));
          if (setDie != null) {
            buttons.push(h('div', { class: 'row cr-faces' }, [1, 2, 3, 4, 5, 6].map((f) => btn(String(f), {
              class: setDie === f ? 'pressed' : '', onclick: () => { setDie = f; draw(); }, title: `Set a die to ${f}`,
            }))));
          }
        }
        if (s.charges.sticky > 0) buttons.push(h('div', { class: 'small', title: 'The first seven-out is thrown again.' }, `Sticky Die ready (${s.charges.sticky})`));
        if (can('load')) {
          const face = s.rules.load[0].face;
          buttons.push(h('div', { class: 'small' }, 'Shaved die favors:'));
          buttons.push(h('div', { class: 'row cr-faces' }, [1, 2, 3, 4, 5, 6].map((f) => btn(String(f), {
            class: face === f ? 'pressed' : '', disabled: face === f, onclick: () => load(f), title: `Favor ${f}s. You can change it between points.`,
          }))));
        }
        buttons.push(btn(leaveLabel(s), { class: 'wide', onclick: leave, disabled: !fp.canLeave(s) || s.phase === 'point',
          title: s.phase === 'point' ? 'Your Pass and Come bets ride until their points are decided.' : leaveTitle(fp, s) }));
      }
      return h('div', { class: 'abs', style: { left: '4px', top: '4px' } },
        statusPanel(
          [['On the felt', money(onFelt)], ['Bankroll', balance(s.bankroll, true)], ['Net Result', money(s.net)],
            ['Roll', roundLabel(s, false)],
            ['Heat ' + fp.state.run.heat, heatBar(fp.state.run.heat)]],
          buttons));
    }

    function draw() {
      root.replaceChildren(feltView(), tableRail(fp, GAME, panel()), dialog);
      if (!tumble) for (const el of root.querySelectorAll('.cr-tray .cr-die')) el.getAnimations?.().forEach((a) => a.finish());
      refresh();
    }

    sitDown();
    draw();
    return root;
  },
};

const STANDS = new Set(['pass', 'odds', 'dontPass', 'place6', 'place8', 'hard4', 'hard6', 'hard8', 'hard10']);
