// Node screens: the reward pick, Encounters, Stan's Bar, the Gift Shop, Gaetano's Booth, the Cage.
import { FAVOR_BY_ID } from '../../content/favors.js';
import { portraitImage } from '../portrait.js';
import { itemIcon } from '../icons.js';
import { h } from '../dom.js';
import { btn, plaque, money, RARITY_COLOR } from '../widgets.js';
import { asset } from '../../assets/assets.js';
import { ITEM_BY_ID } from '../../content/items/index.js';
import { ENCOUNTER_BY_ID } from '../../content/encounters.js';
import { DRINK_BY_ID } from '../../content/drinks.js';
import { RATINGS, drinkPrice, BAR, BOOTH, CAGE, VIG, TRIM_SYMBOLS, upgradable, GAME_NAMES, ACT_BG } from '../../run/economy.js';
import { itemCard, ownedList, statusBlock, drinkRow, tutorialTip, talk } from './common.js';
import { describe } from '../terms.js';
import { sfx } from '../sound.js';
import { stanTag } from '../../meta/profile.js';

const actBg = (run) => asset(ACT_BG[run.state.run.act] ?? 'bg.lobby');

/**
 * "Take it" for an item. When its slots are full, pick an owned item to swap out.
 * `take(replace)` performs the action.
 */
function takeItem(run, ui, id, label, take, { disabled = false } = {}) {
  const clash = run.slotClash(id);
  if (!clash) return btn(label, { class: 'wide', disabled, onclick: ui.do(() => take()) });
  let replace = clash[0];
  return h('div', { class: 'col', style: { gap: '2px' } },
    h('div', { class: 'small', style: { color: '#a01010' } }, ITEM_BY_ID[id].family === 'charm' ? 'Charm slots full. Swap out:' : 'Slots for this game full. Swap out:'),
    h('select', { onchange: (e) => { replace = Number(e.target.value); } },
      clash.map((i) => h('option', { value: String(i) }, ITEM_BY_ID[run.state.items[i].id].name))),
    btn(`${label} (swap)`, { class: 'wide', disabled, onclick: ui.do(() => take(replace)) }));
}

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
  const who = run.boss();
  const take = (i) => (replace) => run.takeReward(i, { replace });
  const options = boss
    ? n.bossCharms.map((id, i) => itemCard(id, { width: '190px', extra: takeItem(run, ui, id, 'Take it', take(i)) }))
    : n.rewards.map((o, i) => (o.kind === 'item'
      ? itemCard(o.id, { params: o.params, width: '170px', extra: takeItem(run, ui, o.id, o.partner ? 'Take build item' : 'Take it', take(i)) })
      : h('div', { class: 'run-card bevel-in col', style: { width: '170px', borderTop: '5px solid #2f7d4a' } },
        h('b', {}, o.comp ? 'Cash comp' : 'Cash bonus'),
        h('div', { class: 'small' }, o.comp ? `A cash table. ${RATINGS[r.tier]} rating.` : 'From the pit, with compliments.'),
        h('div', { class: 'grow', style: { font: 'bold 22px Georgia, serif', textAlign: 'center', paddingTop: '14px' } }, money(o.amount)),
        btn('Take it', { class: 'wide', onclick: () => { sfx('cash'); ui.do(() => run.takeReward(i))(); } }))));
  const sign = r.net > 0 ? `up ${money(r.net)}` : r.net < 0 ? `down ${money(-r.net)}` : 'even';
  return h('div', { class: 'screen', style: { backgroundImage: `url(${actBg(run)})` } },
    h('div', { class: 'dim' }),
    h('div', { class: 'safe' },
      h('div', { class: 'abs panel bevel-out col', style: { left: '8px', right: '206px', top: '8px' } },
        h('h3', {}, boss ? `${who.name}'s charm: choose 1` : `Comps: ${RATINGS[r.tier]}`),
        h('div', {}, boss
          ? talk(run, `${who.id === 'valentina' ? 'valentina' : 'sal'}.reward`)
          : `${GAME_NAMES[r.game]}: ${r.rounds} rounds, ${sign}. Action ${money(r.action)}.${r.bounty ? ` Bounty paid ${money(r.bounty)}.` : ''}${n.prize === 'cash' ? '' : ' Pick one.'}`),
        h('div', { class: 'row', style: { flexWrap: 'wrap', alignItems: 'stretch', gap: '8px', justifyContent: 'center', padding: '6px 0' } }, options),
        n.prize === 'cash' ? null : h('div', { class: 'row' }, h('span', { class: 'grow' }), btn('Skip', { onclick: ui.do(() => run.takeReward(null)) }))),
      tutorialTip(run, 'reward'),
      sidePanel(run, ui)));
}

// ---------- Encounters ----------

export function encounter(run, ui) {
  const S = run.state;
  const ev = ENCOUNTER_BY_ID[S.node.event];
  const api = run.encounterApi();
  const character = typeof ev.character === 'function' ? ev.character(api) : ev.character;
  return h('div', { class: 'screen', style: { backgroundImage: `url(${actBg(run)})` } },
    h('div', { class: 'dim' }),
    h('div', { class: 'safe' },
      character ? h('div', { class: 'abs', style: { left: '60px', top: '60px' } }, plaque(character)) : null,
      h('div', { class: 'abs panel bevel-out col', style: { left: character ? '230px' : '60px', width: character ? '360px' : '480px', top: '60px' } },
        h('h3', {}, ev.title),
        h('div', { class: 'bevel-in paper' }, describe(typeof ev.text === 'function' ? ev.text(api) : ev.text)),
        S.node.result
          ? [h('div', { class: 'speech' }, describe(S.node.result)),
            S.node.note ? h('div', { class: 'small', style: { color: '#a01010' } }, describe(S.node.note)) : null,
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
  const full = S.drinks.length >= run.drinkSlots();
  let tune = S.items.findIndex(upgradable);
  let symbol = 'lemon';
  const rowItem = (title, text, price, button) => h('div', { class: 'row bevel-in paper', style: { padding: '3px 6px' } },
    h('b', { class: 'row', style: { flex: '0 0 115px' } },
      DRINK_BY_ID[title] || ITEM_BY_ID[title] ? itemIcon(title, RARITY_COLOR[ITEM_BY_ID[title]?.rarity], 24) : null,
      DRINK_BY_ID[title]?.name ?? ITEM_BY_ID[title]?.name ?? title), h('span', { class: 'grow small' }, describe(text)), price != null ? h('b', {}, money(price)) : null, button);
  const tunable = S.items.map((e, i) => ({ e, i })).filter(({ e }) => upgradable(e));
  return h('div', { class: 'screen', style: { backgroundImage: `url(${asset('bg.bar')})` } },
    h('div', { class: 'safe' },
      h('div', { class: 'abs col', style: { left: '12px', top: '12px', width: '170px', alignItems: 'center' } },
        plaque({ portrait: 'portrait.stan', name: stanTag(S.stage), sub: 'Bartender' }),
        h('div', { class: 'speech', style: { marginTop: '10px' } },
          describe(n.advice ?? talk(run, n.gift ? 'stan.gift' : 'stan.greeting'))),
        btn('Ask for advice', { class: 'wide', onclick: ui.do(() => run.advice()) })),
      h('div', { class: 'abs panel bevel-out col', style: { left: '192px', right: '206px', top: '12px', gap: '3px' } },
        h('h3', {}, 'On the Menu'),
        n.drinks.map((id) => rowItem(id, DRINK_BY_ID[id].text, drinkPrice(id, S.run.act, run.stakes()),
          btn('Buy', { class: 'tiny', disabled: full, title: full ? 'Your drink slots are full' : null, onclick: ui.do(() => run.barDrink(id)) }))),
        rowItem('Cool Off', `Heat −${BAR.coolOff.heat}. Stan keeps it quiet.`, BAR.coolOff.price,
          btn('Buy', { class: 'tiny', disabled: S.run.heat <= 0, onclick: ui.do(() => run.coolOff()) })),
        rowItem('Tune-Up', tunable.length
          ? h('select', { onchange: (e) => { tune = Number(e.target.value); } },
            tunable.map(({ e, i }) => h('option', { value: String(i), selected: i === tune }, ITEM_BY_ID[e.id].name)))
          : '+1 use on an item with limited uses, or +1 level on a Magnet.', BAR.tuneUp,
        btn('Buy', { class: 'tiny', disabled: n.tuned || !tunable.length, onclick: ui.do(() => run.tuneUp(tune)) })),
        rowItem('Trim the reels', h('span', {}, 'Remove one ',
          h('select', { onchange: (e) => { symbol = e.target.value; } }, TRIM_SYMBOLS.map((t) => h('option', { value: t, selected: t === symbol }, SYMBOL_NAME[t]))),
          ' from every reel tonight.'), BAR.trim,
        btn('Buy', { class: 'tiny', disabled: n.trimmed, onclick: ui.do(() => run.trim(symbol)) })),
        n.stan.length ? h('h3', {}, "Stan's shelf") : null,
        n.stan.map((id) => rowItem(id, ITEM_BY_ID[id].text, BAR.items[id],
          btn('Buy', { class: 'tiny', onclick: ui.do(() => run.buyStan(id)) }))),
        n.gift ? h('div', { class: 'small' }, `Stan gave you the ${ITEM_BY_ID[n.gift].name}.`) : null,
        n.former ? h('div', { class: 'row bevel-in paper', style: { padding: '3px 6px', alignItems: 'flex-start' } },
          portraitImage(n.former.portrait, n.former.name, { width: '40px', height: '40px', flexShrink: 0 }),
          h('div', { class: 'small' }, h('b', {}, `${n.former.name}, on the next stool: `), n.former.line)) : null,
        h('div', { class: 'row' }, h('span', { class: 'grow' }), btn('Back to the floor', { onclick: ui.do(() => run.leaveNode()) }))),
      tutorialTip(run, 'bar'),
      sidePanel(run, ui)));
}

// ---------- Gift Shop ----------

export function shop(run, ui) {
  const S = run.state;
  const st = S.node.stock;
  const full = S.drinks.length >= run.drinkSlots();
  let remove = 0;
  return h('div', { class: 'screen', style: { backgroundImage: `url(${actBg(run)})` } },
    h('div', { class: 'dim' }),
    h('div', { class: 'safe' },
      h('div', { class: 'abs panel bevel-out col', style: { left: '8px', right: '206px', top: '8px', bottom: '8px' } },
        h('h3', {}, 'The Gift Shop'),
        h('div', { class: 'row', style: { overflowY: 'auto', minHeight: 0, flexWrap: 'wrap', gap: '6px', alignItems: 'stretch' } },
          st.items.map((it, i) => itemCard(it.id, {
            params: it.params, width: '184px',
            extra: it.sold ? h('div', { class: 'tag center' }, 'Sold')
              : takeItem(run, ui, it.id, `Buy ${money(run.shopItemPrice(it.id))}`, (replace) => run.buyItem(i, { replace }), { disabled: run.shopItemPrice(it.id) > S.bankroll }),
          })),
          st.drinks.map((d, i) => itemCard(d.id, {
            width: '184px',
            extra: d.sold ? h('div', { class: 'tag center' }, 'Sold')
              : btn(`Buy ${money(run.shopDrinkPrice(d.id))}`, { class: 'wide', disabled: full || run.shopDrinkPrice(d.id) > S.bankroll, onclick: ui.do(() => run.buyShopDrink(i)) }),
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
  const clear = run.owns('countess_ring') ? 0 : BOOTH.clearHeat(S.run.act, run.stakes());
  return h('div', { class: 'screen', style: { backgroundImage: `url(${asset('bg.highlimit')})` } },
    h('div', { class: 'safe' },
      h('div', { class: 'abs col', style: { left: '12px', top: '12px', width: '200px', alignItems: 'center' } },
        plaque({ portrait: 'portrait.gaetano', name: 'Gaetano', sub: 'His usual booth' }),
        h('div', { class: 'speech', style: { marginTop: '10px' } },
          talk(run, S.markers ? 'gaetano.boothOwed' : 'gaetano.boothClear'))),
      h('div', { class: 'abs panel bevel-out col', style: { left: '224px', right: '206px', top: '12px' } },
        h('h3', {}, 'Markers'),
        h('div', { class: 'row' }, h('span', { class: 'label grow' }, 'You owe'), h('b', {}, money(S.markers))),
        h('div', { class: 'row' }, h('span', { class: 'label grow' }, 'Credit line'), h('b', {}, money(S.credit))),
        h('div', { class: 'small' }, describe(`Markers take ${VIG * 100}% vig at the start of each new act. Owe more than your credit line then, and Carmine comes to collect. Repay any amount here or at the Cage.`)),
        h('div', { class: 'row', style: { flexWrap: 'wrap' } }, h('span', { class: 'label' }, 'Borrow'),
          BOOTH.borrow.map((a) => btn(money(a), { disabled: a > room, onclick: ui.do(() => run.borrow(a)) }))),
        h('div', { class: 'row', style: { flexWrap: 'wrap' } }, h('span', { class: 'label' }, 'Repay'),
          btn(money(1000), { disabled: S.markers <= 0 || S.bankroll <= 0, onclick: ui.do(() => run.repay(1000)) }),
          btn('All of it', { disabled: S.markers <= 0 || S.bankroll <= 0, onclick: ui.do(() => run.repay(S.markers)) })),
        madeSection(run, ui),
        favorSection(run, ui),
        h('h3', {}, 'A word with security'),
        h('div', { class: 'small' }, describe(`Gaetano makes a call and your Heat goes to 0. ${money(clear)}.`)),
        h('div', { class: 'row' }, btn(`Clear Heat (${money(clear)})`, { disabled: S.run.heat <= 0 || clear > S.bankroll, onclick: ui.do(() => run.clearHeat()) })),
        h('div', { class: 'row' }, h('span', { class: 'grow' }), btn('Back to the floor', { onclick: ui.do(() => run.leaveNode()) }))),
      sidePanel(run, ui)));
}

/** From stage 2: one piece of Gaetano's own collection, free. The drawback is the price. */
function madeSection(run, ui) {
  const n = run.state.node;
  if (!n.made) return null;
  const def = ITEM_BY_ID[n.made];
  return [
    h('h3', {}, 'From his own collection'),
    h('div', { class: 'row bevel-in paper', style: { padding: '3px 6px', gap: '6px' } },
      itemIcon(def.id, RARITY_COLOR.made, 28),
      h('div', { class: 'grow col' }, h('b', {}, def.name), h('span', { class: 'small' }, describe(def.text))),
      n.madeTaken ? h('b', { class: 'small' }, 'Taken') : h('div', { style: { width: '120px' } },
        takeItem(run, ui, def.id, 'Take it', (replace) => run.takeMade({ replace })))),
  ];
}

/** Gaetano's Favors at the Booth: two on offer, one held at a time. */
function favorSection(run, ui) {
  const S = run.state;
  const n = S.node;
  if (!n.favors?.length) return null;
  const held = S.favor ? FAVOR_BY_ID[S.favor.id] : null;
  let pocket = 17;
  const pockets = [0, '00', ...Array.from({ length: 36 }, (_, i) => i + 1)];
  return [
    h('h3', {}, 'A favor'),
    held ? h('div', { class: 'small' }, `You hold ${held.name}. One at a time.`) : null,
    n.favors.map((id) => {
      const f = FAVOR_BY_ID[id];
      return h('div', { class: 'bevel-in paper col', style: { padding: '3px 6px', gap: '2px' } },
        h('div', { class: 'row' }, h('b', { class: 'grow' }, f.name),
          f.pocket ? h('select', { onchange: (e) => { pocket = e.target.value; } },
            pockets.map((p) => h('option', { value: String(p), selected: String(p) === String(pocket) }, String(p)))) : null,
          btn('Take it', { class: 'tiny', disabled: !!S.favor || n.favorTaken, onclick: ui.do(() => run.takeFavor(id, pocket), true) })),
        h('div', { class: 'small' }, describe(f.when)),
        h('div', { class: 'small', style: { color: '#a01010' } }, describe(`He'll want: ${f.cost}`)));
    }),
  ];
}

// ---------- The Cage ----------

export function cage(run, ui) {
  const S = run.state;
  const n = S.node;
  const canWithdraw = S.safe.amount > 0 && !n.deposited && S.safe.at !== n.id;
  let amount = Math.floor(S.bankroll / 2 / 100) * 100;
  let take = S.safe.amount;
  const field = (value, set) => h('input', { type: 'number', min: '0', step: '100', value: String(value), style: { width: '110px' }, oninput: (e) => set(Number(e.target.value)) });
  return h('div', { class: 'screen', style: { backgroundImage: `url(${actBg(run)})` } },
    h('div', { class: 'dim' }),
    h('div', { class: 'safe' },
      h('div', { class: 'abs panel bevel-out col', style: { left: '60px', right: '206px', top: '40px' } },
        h('h3', {}, 'The Cage'),
        h('div', { class: 'bevel-in paper' }, 'A cashier behind brass bars counts out bills without looking at them. Money in a safe deposit box can\'t be bet or lost, and still counts toward the house and the Velvet Rope.'),
        h('div', { class: 'row' }, h('span', { class: 'label grow' }, 'In the box'), h('b', {}, money(S.safe.amount))),
        h('h3', {}, 'Deposit'),
        h('div', { class: 'small' }, `${CAGE.depositFee * 100}% fee. You can only take it out at a different Cage.`),
        h('div', { class: 'row' }, field(amount, (v) => { amount = v; }),
          btn('Deposit', { disabled: S.bankroll <= 0, onclick: ui.do(() => `Deposited. The Cage kept ${money(run.deposit(amount))}.`, true) })),
        h('h3', {}, 'Withdraw'),
        h('div', { class: 'small' }, canWithdraw ? `${CAGE.withdrawFee * 100}% fee.` : S.safe.amount ? 'Not at the Cage where you made a deposit.' : 'The box is empty.'),
        h('div', { class: 'row' }, field(take, (v) => { take = v; }),
          btn('Withdraw', { disabled: !canWithdraw, onclick: ui.do(() => `Withdrawn. The Cage kept ${money(run.withdraw(take))}.`, true) })),
        S.markers ? [h('h3', {}, 'Markers'),
          h('div', { class: 'row' }, h('span', { class: 'small grow' }, `You owe Gaetano ${money(S.markers)}.`),
            btn('Repay all', { disabled: S.bankroll <= 0, onclick: ui.do(() => run.repay(S.markers)) }))] : null,
        h('div', { class: 'row' }, h('span', { class: 'grow' }), btn('Back to the floor', { onclick: ui.do(() => run.leaveNode()) }))),
      sidePanel(run, ui)));
}
