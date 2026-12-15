// Free play setup: bankroll, table limits and which items you own.
import { h } from '../dom.js';
import { btn, money, RARITY_COLOR } from '../widgets.js';
import { asset } from '../../assets/assets.js';
import { ITEMS, FAMILY_LABEL } from '../../content/items/index.js';
import { BANKROLLS, TABLE_MINIMUMS, SLOT_MACHINES, GAME_NAMES, tableFor } from '../../play/freeplay.js';
import { MACHINES } from '../../games/slots/engine.js';

const POCKETS = [0, '00', ...Array.from({ length: 36 }, (_, i) => i + 1)];
const parsePocket = (v) => (v === '00' ? '00' : Number(v));

function select(value, options, onchange, props = {}) {
  return h('select', { onchange: (e) => onchange(e.target.value), onclick: (e) => e.stopPropagation(), ...props },
    options.map(([v, label]) => h('option', { value: String(v), selected: String(v) === String(value) }, label)));
}

export default {
  id: 'freeplay',
  title: 'Free Play',
  render({ fp, go, refresh }) {
    const root = h('div', { class: 'screen', style: { backgroundImage: `url(${asset('bg.lobby')})` } });
    let resetTo = fp.state.startBankroll;

    function itemRow(def) {
      const owned = fp.item(def.id);
      const params = owned?.params ?? def.params;
      const toggle = () => { fp.setItem(def.id, !owned, def.params ? { ...def.params } : undefined); draw(); };
      const paramControls = def.params ? [
        'pocket' in def.params ? select(params.pocket, POCKETS.map((p) => [p, `#${p}`]), (v) => { fp.setItem(def.id, true, { pocket: parsePocket(v) }); draw(); }, { title: 'Pocket' }) : null,
        'level' in def.params ? select(params.level, [1, 2, 3, 4, 5].map((l) => [l, `L${l}`]), (v) => { fp.setItem(def.id, true, { level: Number(v) }); draw(); }, { title: 'Magnet level' }) : null,
      ] : [];
      return h('div', { class: 'fp-item', onclick: toggle, title: def.text },
        h('input', { type: 'checkbox', checked: !!owned, onclick: (e) => { e.stopPropagation(); toggle(); } }),
        h('div', { class: 'nm' },
          h('span', { class: 'rarity-dot', style: { background: RARITY_COLOR[def.rarity] } }),
          def.name,
          h('span', { class: 'fam' }, FAMILY_LABEL[def.family]),
          owned ? paramControls : null),
        h('div', { class: 'tx' }, def.text));
    }

    function column(game) {
      const seated = fp.seatedAt() === game;
      return h('div', { class: 'bevel-in col fp-col grow', style: { minWidth: 0, overflow: 'hidden' } },
        h('h4', {}, GAME_NAMES[game]),
        h('div', { class: 'col grow fp-scroll' }, ITEMS.filter((it) => it.game === game).map(itemRow)),
        btn(seated ? `Back to ${GAME_NAMES[game]}` : `Sit at ${GAME_NAMES[game]}`, { class: 'wide', onclick: () => go(game) }));
    }

    function draw() {
      const st = fp.state;
      const seat = fp.seatedAt();
      root.replaceChildren(
        h('div', { class: 'abs panel bevel-out row fp-bar', style: { left: '8px', right: '8px', top: '8px', flexWrap: 'wrap' } },
          h('span', { class: 'tag' }, 'FREE PLAY'),
          h('span', { class: 'label' }, 'Bankroll'),
          h('span', { class: 'field bevel-in', style: { minWidth: '80px' } }, money(fp.bankroll())),
          seat ? h('span', { class: 'small' }, `at ${GAME_NAMES[seat]}`) : null,
          h('span', { class: 'label', style: { marginLeft: '8px' } }, 'Reset to'),
          select(resetTo, BANKROLLS.map((b) => [b, money(b)]), (v) => { resetTo = Number(v); }),
          btn('Reset', { onclick: () => { fp.reset(resetTo); draw(); }, title: 'New bankroll and a fresh shuffle. Any open session is dropped.' }),
          h('span', { class: 'grow' }),
          h('span', { class: 'label' }, 'Table min'),
          select(st.minimum, TABLE_MINIMUMS.map((m) => [m, money(m)]), (v) => { fp.set({ minimum: Number(v) }); draw(); }),
          h('span', { class: 'label' }, 'Machine'),
          select(st.machine, SLOT_MACHINES.map((m) => [m, MACHINES[m].name]), (v) => { fp.set({ machine: v }); draw(); }),
          h('label', { class: 'row', style: { gap: '3px' } },
            h('input', { type: 'checkbox', checked: st.laPartage, onchange: (e) => { fp.set({ laPartage: e.target.checked }); draw(); } }), 'La Partage'),
        ),
        h('div', { class: 'abs panel bevel-out col', style: { left: '8px', right: '8px', top: '50px', bottom: '8px' } },
          h('div', { class: 'row small', style: { flexWrap: 'wrap' } },
            h('b', {}, 'Any game:'),
            ITEMS.filter((it) => it.game === 'any' && !it.tags.includes('run') && !it.tags.includes('stan')).map((def) => h('div', { class: 'bevel-in fp-col', style: { padding: '2px 6px', overflow: 'visible' } }, itemRow(def))),
            h('span', { class: 'grow' }),
            h('span', {}, `Limits: ${money(tableFor(st, 'blackjack').minimum)}–${money(tableFor(st, 'blackjack').maximum)} · slots from ${money(tableFor(st, 'slots').minimum)} a pull`)),
          h('div', { class: 'row grow', style: { alignItems: 'stretch', minHeight: 0 } }, ['blackjack', 'roulette', 'slots'].map(column)),
          h('div', { class: 'small' }, 'Items that change rules, charges, strips or lines apply from your next session. Free play keeps no score and adds no Heat penalties.'),
        ),
      );
      refresh();
    }

    draw();
    return root;
  },
};
