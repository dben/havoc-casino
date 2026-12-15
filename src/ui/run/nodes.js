// Node screens: the reward pick, Encounters, Stan's Bar, the Gift Shop, Gaetano's Booth.
import { h } from '../dom.js';
import { btn, plaque, money } from '../widgets.js';
import { asset } from '../../assets/assets.js';
import { ITEM_BY_ID } from '../../content/items/index.js';
import { ENCOUNTER_BY_ID } from '../../content/encounters.js';
import { DRINK_BY_ID } from '../../content/drinks.js';
import { RATINGS, itemPrice, drinkPrice, BAR, BOOTH, TRIM_SYMBOLS, upgradable, GAME_NAMES } from '../../run/economy.js';
import { itemCard, ownedList, statusBlock, drinkRow } from './common.js';

const SYMBOL_NAME = { cherry: 'Cherry', lemon: 'Lemon', bell: 'Bell', bar: 'Bar' };

function sidePanel(run, ui) {
  return h('div', { class: 'abs panel bevel-out col', style: { right: '8px', top: '8px', bottom: '8px', width: '190px' } },
    h('h3', {}, 'Tonight'),
    statusBlock(run),
    h('h3', {}, 'Drinks'),
    drinkRow(run, ui),
    h('h3', {}, 'Items'),
    h('div', { class: 'scroll-list grow' }, ownedList(run)));
}

// ---------- Reward pick ----------

export function reward(run, ui) {
  const S = run.state;
  const n = S.node;
  const r = n.result;
  const boss = n.stage === 'boss';
  const options = boss
    ? n.bossCharms.map((id, i) => itemCard(id, { width: '190px', extra: btn('Take it', { class: 'wide', onclick: ui.do(() => run.takeReward(i)) }) }))
    : n.rewards.map((o, i) => (o.kind === 'item'
      ? itemCard(o.id, { params: o.params, width: '170px', extra: btn('Take it', { class: 'wide', onclick: ui.do(() => run.takeReward(i)) }) })
      : h('div', { class: 'run-card bevel-in col', style: { width: '170px', borderTop: '5px solid #2f7d4a' } },
        h('b', {}, 'Cash bonus'),
        h('div', { class: 'small' }, 'From the pit, with compliments.'),
        h('div', { class: 'grow', style: { font: 'bold 22px Georgia, serif', textAlign: 'center', paddingTop: '14px' } }, money(o.amount)),
        btn('Take it', { class: 'wide', onclick: ui.do(() => run.takeReward(i)) }))));
  const sign = r.net > 0 ? `up ${money(r.net)}` : r.net < 0 ? `down ${money(-r.net)}` : 'even';
  return h('div', { class: 'screen', style: { backgroundImage: `url(${asset('bg.lobby')})` } },
    h('div', { class: 'dim' }),
    h('div', { class: 'safe' },
      h('div', { class: 'abs panel bevel-out col', style: { left: '8px', right: '206px', top: '8px' } },
        h('h3', {}, boss ? "Sal's charm: choose 1" : `Comps: ${RATINGS[r.tier]}`),
        h('div', {}, boss
          ? 'Sal slides something across the felt without looking at you. "Take one. Then get out of my pit."'
          : `${GAME_NAMES[r.game]}: ${r.rounds} rounds, ${sign}. Action ${money(r.action)}.${r.bounty ? ` Bounty paid ${money(r.bounty)}.` : ''} Pick one.`),
        h('div', { class: 'row', style: { flexWrap: 'wrap', alignItems: 'stretch', gap: '8px', justifyContent: 'center', padding: '6px 0' } }, options),
        h('div', { class: 'row' }, h('span', { class: 'grow' }), btn('Skip', { onclick: ui.do(() => run.takeReward(null)) }))),
      sidePanel(run, ui)));
}

// ---------- Encounters ----------

export function encounter(run, ui) {
  const S = run.state;
  const ev = ENCOUNTER_BY_ID[S.node.event];
  const api = run.encounterApi();
  return h('div', { class: 'screen', style: { backgroundImage: `url(${asset('bg.lobby')})` } },
    h('div', { class: 'dim' }),
    h('div', { class: 'safe' },
      h('div', { class: 'abs panel bevel-out col', style: { left: '60px', width: '480px', top: '60px' } },
        h('h3', {}, ev.title),
        h('div', { class: 'bevel-in paper' }, ev.text),
        S.node.result
          ? [h('div', { class: 'speech' }, S.node.result),
            h('div', { class: 'row' }, h('span', { class: 'grow' }), btn('Continue', { onclick: ui.do(() => run.leaveNode()) }))]
          : h('div', { class: 'col', style: { gap: '4px' } }, ev.choices.map((c, i) => {
            const cost = c.cost ?? c.costFn?.(api) ?? 0;
            const ok = cost <= S.bankroll && (!c.when || c.when(api));
            const label = c.costFn ? `${c.label.replace(/\s*\(.*\)$/, '')} (${money(cost)})` : c.label;
            return btn(label, { class: 'wide', disabled: !ok, onclick: ui.do(() => run.choose(i)) });
          }))),
      sidePanel(run, ui)));
}

// ---------- Stan's Bar ----------

export function bar(run, ui) {
  const S = run.state;
  const n = S.node;
  const full = S.drinks.length >= 3;
  let tune = S.items.findIndex(upgradable);
  let symbol = 'lemon';
  const rowItem = (title, text, price, button) => h('div', { class: 'row bevel-in paper', style: { padding: '3px 6px' } },
    h('b', { style: { width: '108px' } }, title), h('span', { class: 'grow small' }, text), price != null ? h('b', {}, money(price)) : null, button);
  const tunable = S.items.map((e, i) => ({ e, i })).filter(({ e }) => upgradable(e));
  return h('div', { class: 'screen', style: { backgroundImage: `url(${asset('bg.bar')})` } },
    h('div', { class: 'safe' },
      h('div', { class: 'abs col', style: { left: '12px', top: '12px', width: '170px', alignItems: 'center' } },
        plaque({ portrait: 'portrait.stan', name: 'S.TAN', sub: 'Bartender' }),
        h('div', { class: 'speech', style: { marginTop: '10px' } },
          n.advice ?? '"Sooner or later, the house wins. If you\'re ahead, there\'s no shame in going home."'),
        btn('Ask for advice', { class: 'wide', onclick: ui.do(() => run.advice()) })),
      h('div', { class: 'abs panel bevel-out col', style: { left: '192px', right: '206px', top: '12px', gap: '3px' } },
        h('h3', {}, 'On the Menu'),
        n.drinks.map((id) => rowItem(DRINK_BY_ID[id].name, DRINK_BY_ID[id].text, drinkPrice(id, S.run.act),
          btn('Buy', { class: 'tiny', disabled: full, title: full ? 'Your drink slots are full' : null, onclick: ui.do(() => run.barDrink(id)) }))),
        rowItem('Cool Off', `Heat −${BAR.coolOff.heat}. Stan keeps it quiet.`, BAR.coolOff.price,
          btn('Buy', { class: 'tiny', disabled: S.run.heat <= 0, onclick: ui.do(() => run.coolOff()) })),
        rowItem('Tune-Up', tunable.length
          ? h('select', { onchange: (e) => { tune = Number(e.target.value); } },
            tunable.map(({ e, i }) => h('option', { value: String(i), selected: i === tune }, ITEM_BY_ID[e.id].name)))
          : 'More charges for a Move, Chip or Control, or a level on a Magnet.', BAR.tuneUp,
        btn('Buy', { class: 'tiny', disabled: n.tuned || !tunable.length, onclick: ui.do(() => run.tuneUp(tune)) })),
        rowItem('Trim the reels', h('span', {}, 'Remove one ',
          h('select', { onchange: (e) => { symbol = e.target.value; } }, TRIM_SYMBOLS.map((t) => h('option', { value: t, selected: t === symbol }, SYMBOL_NAME[t]))),
          ' from every reel tonight.'), BAR.trim,
        btn('Buy', { class: 'tiny', disabled: n.trimmed, onclick: ui.do(() => run.trim(symbol)) })),
        n.stan.length ? h('h3', {}, "Stan's shelf") : null,
        n.stan.map((id) => rowItem(ITEM_BY_ID[id].name, ITEM_BY_ID[id].text, BAR.items[id],
          btn('Buy', { class: 'tiny', onclick: ui.do(() => run.buyStan(id)) }))),
        h('div', { class: 'row' }, h('span', { class: 'grow' }), btn('Back to the floor', { onclick: ui.do(() => run.leaveNode()) }))),
      sidePanel(run, ui)));
}

// ---------- Gift Shop ----------

export function shop(run, ui) {
  const S = run.state;
  const st = S.node.stock;
  const full = S.drinks.length >= 3;
  let remove = 0;
  return h('div', { class: 'screen', style: { backgroundImage: `url(${asset('bg.lobby')})` } },
    h('div', { class: 'dim' }),
    h('div', { class: 'safe' },
      h('div', { class: 'abs panel bevel-out col', style: { left: '8px', right: '206px', top: '8px', bottom: '8px' } },
        h('h3', {}, 'The Gift Shop'),
        h('div', { class: 'row', style: { flexWrap: 'wrap', gap: '6px', alignItems: 'stretch' } },
          st.items.map((it, i) => itemCard(it.id, {
            params: it.params, width: '184px',
            extra: it.sold ? h('div', { class: 'tag center' }, 'Sold')
              : btn(`Buy ${money(itemPrice(it.id, S.run.act))}`, { class: 'wide', disabled: itemPrice(it.id, S.run.act) > S.bankroll, onclick: ui.do(() => run.buyItem(i)) }),
          })),
          st.drinks.map((d, i) => itemCard(d.id, {
            width: '184px',
            extra: d.sold ? h('div', { class: 'tag center' }, 'Sold')
              : btn(`Buy ${money(drinkPrice(d.id, S.run.act))}`, { class: 'wide', disabled: full || drinkPrice(d.id, S.run.act) > S.bankroll, onclick: ui.do(() => run.buyShopDrink(i)) }),
          }))),
        h('div', { class: 'grow' }),
        h('div', { class: 'row' },
          S.items.length ? [
            h('span', { class: 'small' }, 'Sell back:'),
            h('select', { onchange: (e) => { remove = Number(e.target.value); } }, S.items.map((e, i) => h('option', { value: String(i) }, ITEM_BY_ID[e.id].name))),
            btn(`Remove (${money(run.removePrice())})`, { onclick: ui.do(() => run.sellBack(remove)) }),
          ] : null,
          h('span', { class: 'grow' }),
          btn(`Reroll (${money(run.rerollPrice())})`, { onclick: ui.do(() => run.reroll()) }),
          btn('Back to the floor', { onclick: ui.do(() => run.leaveNode()) }))),
      sidePanel(run, ui)));
}

// ---------- Gaetano's Booth ----------

export function booth(run, ui) {
  const S = run.state;
  const room = S.credit - S.markers;
  const clear = BOOTH.clearHeat(S.run.act);
  return h('div', { class: 'screen', style: { backgroundImage: `url(${asset('bg.highlimit')})` } },
    h('div', { class: 'safe' },
      h('div', { class: 'abs col', style: { left: '12px', top: '12px', width: '200px', alignItems: 'center' } },
        plaque({ portrait: 'portrait.gaetano', name: 'Gaetano', sub: 'His usual booth' }),
        h('div', { class: 'speech', style: { marginTop: '10px' } },
          S.markers ? '"You remember what you owe. Good. I remember too."' : '"Sit, sit. How is my casino treating you?"')),
      h('div', { class: 'abs panel bevel-out col', style: { left: '224px', right: '206px', top: '12px' } },
        h('h3', {}, 'Markers'),
        h('div', { class: 'row' }, h('span', { class: 'label grow' }, 'You owe'), h('b', {}, money(S.markers))),
        h('div', { class: 'row' }, h('span', { class: 'label grow' }, 'Credit line'), h('b', {}, money(S.credit))),
        h('div', { class: 'small' }, 'Markers take 25% vig at the start of each new act. Repay any amount here.'),
        h('div', { class: 'row', style: { flexWrap: 'wrap' } }, h('span', { class: 'label' }, 'Borrow'),
          BOOTH.borrow.map((a) => btn(money(a), { disabled: a > room, onclick: ui.do(() => run.borrow(a)) }))),
        h('div', { class: 'row', style: { flexWrap: 'wrap' } }, h('span', { class: 'label' }, 'Repay'),
          btn(money(1000), { disabled: S.markers <= 0 || S.bankroll <= 0, onclick: ui.do(() => run.repay(1000)) }),
          btn('All of it', { disabled: S.markers <= 0 || S.bankroll <= 0, onclick: ui.do(() => run.repay(S.markers)) })),
        h('h3', {}, 'A word with security'),
        h('div', { class: 'small' }, `Gaetano makes a call and your Heat goes to 0. ${money(clear)}.`),
        h('div', { class: 'row' }, btn(`Clear Heat (${money(clear)})`, { disabled: S.run.heat <= 0 || clear > S.bankroll, onclick: ui.do(() => run.clearHeat()) })),
        h('div', { class: 'row' }, h('span', { class: 'grow' }), btn('Back to the floor', { onclick: ui.do(() => run.leaveNode()) }))),
      sidePanel(run, ui)));
}
