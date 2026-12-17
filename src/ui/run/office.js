// The Back Office (In-Between with Carmine) and Sal's Walk Out.
import { h } from '../dom.js';
import { btn, plaque, cardSVG, cardBack, money, symbolSVG } from '../widgets.js';
import { asset } from '../../assets/assets.js';
import { ITEM_BY_ID } from '../../content/items/index.js';
import { legalActions as ibLegal, callChance, isOver as ibOver, spread } from '../../games/inbetween/engine.js';
import { legalActions as bjLegal } from '../../games/blackjack/engine.js';
import { handValue } from '../../games/blackjack/cards.js';
import { MOODS } from '../../run/walkout.js';
import { milestoneList } from '../../run/economy.js';
import { WALK_BETS } from '../../run/run.js';
import { talk } from './common.js';
import { describe } from '../terms.js';
import { sfx } from '../sound.js';

/** A click that deals a card: the sound, then the action. */
const dealt = (fn) => () => { sfx('card'); fn(); };

const pip = (on, color) => h('div', { class: 'pip', style: { background: on ? color : '#444' } });
const pips = (label, n, total, color) => h('div', { class: 'row' },
  h('span', { class: 'label', style: { width: '86px' } }, label),
  Array.from({ length: total }, (_, i) => pip(i < n, color)));
const pct = (p) => `${Math.round(p * 100)}%`;

/** An owned item for Carmine's choice: Magnets name their pocket and level. */
const itemLabel = (e) => {
  const n = ITEM_BY_ID[e.id].name;
  if (e.params?.pocket !== undefined) return `${n} (${e.params.pocket}${e.params.level ? `, level ${e.params.level}` : ''})`;
  return n;
};

export function office(run, ui) {
  const S = run.state;
  const o = S.office;
  const s = o.session;
  const over = ibOver(s);
  const legal = ibLegal(s);
  const can = (t) => legal.some((a) => a.type === t);
  const last = o.lastEvents.find((e) => e.type === 'call');
  const passed = o.lastEvents.find((e) => e.type === 'pass');
  const heatAfter = S.run.heat < 40 ? `Heat stays at ${S.run.heat}.` : 'Heat drops to 40.';
  // Keyed to the office visit and how far the game has gone, so each call gets its own line.
  const turn = `${S.stats.offices}|${s.wins}|${s.losses}|${s.passesLeft}`;
  let line = talk(run, o.caught ? 'carmine.caught' : 'carmine.open', S.stats.offices);
  if (last) line = last.win ? talk(run, 'carmine.callWin', turn) : talk(run, 'carmine.callLoss', turn, money(Math.floor(s.lost / Math.max(1, s.losses))));
  if (passed) line = talk(run, 'carmine.pass', turn);
  if (over) {
    line = talk(run, s.won ? 'carmine.won' : o.penalty && !o.penalty.paid ? 'carmine.penalty'
      : o.penalty?.paid === 'marker' ? 'carmine.paidMarker' : 'carmine.tookItem', S.stats.offices);
  }
  return h('div', { class: 'screen', style: { backgroundImage: `url(${asset('bg.office')})` } },
    h('div', { class: 'dim' }),
    h('div', { class: 'safe' },
      h('div', { class: 'abs col', style: { left: '16px', top: '16px', width: '220px', alignItems: 'center' } },
        plaque({ portrait: 'portrait.carmine', name: 'Carmine', sub: 'The Back Office' }),
        h('div', { class: 'speech', style: { marginTop: '10px' } }, describe(line))),
      h('div', { class: 'abs panel bevel-out col', style: { left: '256px', width: '500px', top: '16px' } },
        h('h3', {}, 'In-Between'),
        h('div', { class: 'small' }, describe(`Call if the next card lands strictly between Carmine's two, or Call Outside if it lands outside them. A card matching either one loses. Win ${s.rules.wins} calls before you lose ${s.rules.losses}. Each lost call costs ${s.rules.lossShare * 100}% of your bankroll. Lose, and Carmine keeps one of your Cheat items, or you owe Gaetano a quarter of what you walked in with.`)),
        h('div', { class: 'row walk-felt', style: { justifyContent: 'center', gap: '18px', padding: '14px', border: '2px solid #000' } },
          over && last ? [cardSVG(last.pair[0]), cardSVG(last.third), cardSVG(last.pair[1])]
            : [cardSVG(s.pair[0]), h('div', { class: 'card-slot' }), cardSVG(s.pair[1])]),
        last && !over ? h('div', { class: 'small center' }, `Last call${last.outside ? ' (outside)' : ''}: ${last.third.rank} against ${last.pair[0].rank} and ${last.pair[1].rank}, ${last.win ? 'won' : 'lost'}.`) : null,
        pips('Calls won', s.wins, s.rules.wins, '#2ecc40'),
        pips('Losses', s.losses, s.rules.losses, '#e0302a'),
        pips('Passes', s.passesLeft, Math.max(s.passesLeft, 3), '#f0c020'),
        h('div', { class: 'row' }, h('span', { class: 'label grow' }, 'Bankroll'), h('b', {}, money(s.bankroll)), s.lost ? h('span', { class: 'small' }, `(lost ${money(s.lost)})`) : null),
        over && o.penalty && !o.penalty.paid
          ? [h('div', { class: 'bevel-in paper' }, describe(`You lose. ${heatAfter} Carmine wants one of your Cheat items, or a marker for ${money(o.penalty.marker)} (a quarter of what you walked in with).`)),
            h('div', { class: 'col', style: { gap: '4px' } },
              S.items.map((e, i) => (ITEM_BY_ID[e.id]?.tags.includes('cheat')
                ? btn(`Give up ${itemLabel(e)}`, { class: 'wide', onclick: ui.do(() => run.officePay({ item: i })) }) : null)),
              btn(`Owe Gaetano ${money(o.penalty.marker)}`, { class: 'wide', onclick: ui.do(() => run.officePay({ marker: true })),
                title: 'A marker: 25% interest each act, and Carmine collects if you owe past your credit line' }))]
          : over
          ? [h('div', { class: 'bevel-in paper' }, describe(s.won
            ? `You win. ${heatAfter}`
            : `You lose. ${heatAfter} ${o.penalty?.paid === 'marker' ? `You owe Gaetano ${money(o.penalty.marker)} more.`
              : o.taken.length ? `Carmine keeps your ${o.taken.map((id) => ITEM_BY_ID[id].name).join(', ')}.` : 'You had no Cheat items, so Carmine settles for the cash.'}`)),
          h('div', { class: 'row' }, h('span', { class: 'grow' }), btn('Back to the floor', { onclick: ui.do(() => run.leaveOffice()) }))]
          : h('div', { class: 'row' },
            h('span', { class: 'small grow' }, `Spread ${spread(s.pair)} · Between ${pct(callChance(s))} · Outside ${pct(callChance(s, true))}`),
            btn(`Pass (${s.passesLeft})`, { disabled: !can('pass'), onclick: dealt(ui.do(() => run.officeAct({ type: 'pass' }))) }),
            s.rules.outside ? btn('Call Outside', { disabled: !can('callOutside'), onclick: dealt(ui.do(() => run.officeAct({ type: 'callOutside' }))) }) : null,
            btn('Call', { disabled: !can('call'), onclick: dealt(ui.do(() => run.officeAct({ type: 'call' }))) })))));
}

// ---------- Sal's Walk Out ----------

/** Before the Walk Out: how much to carry past Sal. Less money, an easier Sal. */
function takeHome(run, ui) {
  const S = run.state;
  const w = S.walkout;
  const odds = run.walkOdds();
  const house = run.house().price;
  const ats = new Map(milestoneList(house).map((m) => [m.id, m.at]));
  const lost = (amount) => S.milestones.filter((m) => (ats.get(m.id) ?? 0) > amount).map((m) => m.label);
  const cell = (text, width, extra = {}) => h('span', { style: { width, ...extra } }, text);
  return h('div', { class: 'screen', style: { backgroundImage: `url(${asset('bg.lobby')})` } },
    h('div', { class: 'dim' }),
    h('div', { class: 'safe' },
      h('div', { class: 'abs col', style: { left: '16px', top: '16px', width: '200px', alignItems: 'center' } },
        plaque({ portrait: 'portrait.sal', name: 'Sal', sub: 'Pit boss' }),
        h('div', { class: 'speech', style: { marginTop: '10px' } },
          talk(run, 'sal.takeHome'))),
      h('div', { class: 'abs panel bevel-out col', style: { left: '232px', width: '540px', top: '16px' } },
        h('h3', {}, 'Take-home'),
        h('div', { class: 'small' }, `Net worth ${money(w.netWorth)}, house ${money(house)}. Carry out less and Sal goes easier. Get out, and the rest stays with the casino. Get cut off, and it's all gone.`),
        h('div', { class: 'row small', style: { fontWeight: 'bold' } },
          cell('Take home', '110px'), cell('Sal', '110px'), cell('Format', '90px'), cell('Odds', '50px'), cell('Left behind', 'auto', { flex: '1 1 auto' })),
        w.options.map((o, i) => {
          const gone = lost(o.amount);
          return h('div', { class: 'col bevel-in', style: { gap: '2px', padding: '4px' } },
            h('div', { class: 'row' },
              cell(h('b', {}, money(o.amount)), '110px'),
              cell(o.mood.name, '110px'),
              cell(`Win ${o.mood.wins}, lose ${o.mood.losses}`, '90px'),
              cell(`~${pct(odds.options[i])}`, '50px'),
              cell(o.leave ? money(o.leave) : '—', 'auto', { flex: '1 1 auto' }),
              btn('Take', { onclick: ui.do(() => run.walkChoose(o.amount)) })),
            gone.length && o.leave ? h('div', { class: 'small' }, `Milestones lost: ${gone.join(', ')}`) : null);
        }),
        S.items.some((e) => e.id === 'sals_pen') ? h('div', { class: 'small' }, "Sal's Pen: Sal starts one mood calmer.") : null,
        h('div', { class: 'small' }, `Odds assume your best game each round: about ${pct(odds.blackjack)} at blackjack, ${pct(odds.roulette)} at roulette, ${pct(odds.slots)} at slots.`),
        w.final ? h('div', { class: 'small' }, 'No turning back at dawn.')
          : h('div', { class: 'row' }, h('span', { class: 'grow' }), btn('Not yet', { onclick: ui.do(() => run.walkCancel()), title: 'Back to the floor. Free until the first round.' })))));
}

const RESULT_TEXT = { win: 'Won', loss: 'Lost', replay: 'Replay' };

/** Reels picked to hold on the next exit pull. Cleared after each pull. */
let walkHeld = new Set();
const GAME = { blackjack: 'Blackjack', roulette: 'Roulette', slots: 'Slots' };

export function walkout(run, ui) {
  const S = run.state;
  const w = S.walkout;
  if (w.phase === 'choose') return takeHome(run, ui);
  const mood = MOODS.find((m) => m.id === w.mood);
  const odds = run.walkOdds();
  const s = run.walkSession();
  const live = !!s && (w.game === 'slots' ? s.phase === 'adjust' : s.phase !== 'over');
  const m = w.slots;
  const canHold = !live && !!m?.grid && m.charges.hold > 0;
  if (!canHold) walkHeld = new Set();
  let bet = 'red';

  let table = null;
  if (s && w.game === 'blackjack') {
    const total = (cards) => handValue(cards).total;
    const inRound = s.phase === 'play' || s.phase === 'insurance';
    const legal = bjLegal(s);
    const can = (t) => legal.some((a) => a.type === t);
    const a = (label, type) => btn(label, { disabled: !can(type), onclick: dealt(ui.do(() => run.walkAct({ type }))) });
    table = h('div', { class: 'col walk-felt' },
      h('div', { class: 'row', style: { justifyContent: 'center' } },
        s.dealer.map((c, i) => (i === 1 && inRound && !s.peeked && !s.holeShown ? cardBack() : cardSVG(c))),
        !inRound ? h('div', { class: 'tag' }, `Dealer ${total(s.dealer)}`) : null),
      h('div', { class: 'row', style: { justifyContent: 'center', gap: '18px' } },
        s.hands.map((hd, i) => h('div', { class: `hand-box ${inRound && i === s.active ? 'active' : ''}` },
          h('div', { class: 'hand' }, hd.cards.map((c) => cardSVG(c))),
          h('div', { class: 'tag' }, String(total(hd.cards)))))),
      live ? h('div', { class: 'row', style: { justifyContent: 'center' } },
        s.phase === 'insurance' ? [a('Insure', 'insure'), a('No Insurance', 'decline')]
          : [a('Hit', 'hit'), a('Stand', 'stand'), a('Double', 'double'), a('Split', 'split'), s.charges.peek > 0 ? a(`Peek (${s.charges.peek})`, 'peek') : null]) : null);
  } else if (s && w.game === 'roulette') {
    const spin = s.history.at(-1);
    table = h('div', { class: 'col walk-felt center' },
      h('div', { style: { font: 'bold 40px Georgia, serif', color: '#fff' } }, String(spin)),
      h('div', { class: 'small', style: { color: '#fff' } }, `Your bet: ${s.lastBets[0].id.replace(':', ' ')}`));
  }
  // The exit machine stays on screen once used, so Hold can pick from the last pull.
  if (m?.grid && (w.game === 'slots' || canHold)) {
    const nudging = live && m.charges.nudge > 0;
    const toggle = (i) => ui.do(() => { if (walkHeld.has(i)) walkHeld.delete(i); else walkHeld.add(i); });
    const reel = (c) => h('div', {
      class: `reel ${canHold ? 'pickable' : ''} ${walkHeld.has(c) ? 'held' : ''}`,
      style: { background: '#fff', border: '2px solid #000', position: 'relative' },
      onclick: canHold ? toggle(c) : null,
      title: canHold ? 'Click to hold this reel for the next pull' : null,
    },
    m.grid.map((row) => h('div', { html: symbolSVG(row[c], 40) })),
    walkHeld.has(c) ? h('div', { class: 'held-tag' }, 'HELD') : null,
    nudging ? h('button', { class: 'nudge up', title: 'Nudge up', onclick: ui.do(() => run.walkAct({ type: 'nudge', reel: c, dir: 1 })) }, '▲') : null,
    nudging ? h('button', { class: 'nudge down', title: 'Nudge down', onclick: ui.do(() => run.walkAct({ type: 'nudge', reel: c, dir: -1 })) }, '▼') : null);
    table = h('div', { class: 'col walk-felt', style: { alignItems: 'center', gap: '4px' } },
      h('div', { class: 'row', style: { justifyContent: 'center', gap: '4px' } }, m.grid[0].map((_, c) => reel(c))),
      h('div', { class: 'small', style: { color: '#fff' } },
        live ? 'Nudge a reel or collect.' : canHold ? 'Click reels to hold them for the next pull.' : '',
        ` Nudge ${m.charges.nudge} · Hold ${m.charges.hold} left this Walk Out.`),
      live ? btn('Collect', { onclick: ui.do(() => run.walkAct({ type: 'collect' })) }) : null);
  }

  const lastRound = w.history.at(-1);
  const sal = w.phase !== 'play' ? ''
    : lastRound ? talk(run, `sal.${lastRound.result}`, w.history.length)
      : talk(run, 'sal.door');
  return h('div', { class: 'screen', style: { backgroundImage: `url(${asset('bg.lobby')})` } },
    h('div', { class: 'dim' }),
    h('div', { class: 'safe' },
      h('div', { class: 'abs col', style: { left: '16px', top: '16px', width: '200px', alignItems: 'center' } },
        plaque({ portrait: 'portrait.sal', name: 'Sal', sub: mood.name }),
        h('div', { class: 'speech', style: { marginTop: '10px' } }, sal)),
      h('div', { class: 'abs panel bevel-out col', style: { left: '232px', width: '540px', top: '16px' } },
        h('h3', {}, "Sal's Walk Out"),
        h('div', { class: 'small' }, `${mood.name}: win ${w.need} before you lose ${w.limit}. No money changes hands; your whole stack (${money(run.netWorth())}) rides on it. One round at a time, any game.${w.pen ? " Sal's Pen: one mood calmer." : ''}${w.leave ? ` Get out and you take home ${money(w.takeHome)}; ${money(w.leave)} stays with the casino.` : ''}`),
        h('div', { class: 'small' }, describe([
          w.rules.tiesGoToPlayer ? 'Blackjack ties go to you.' : 'Sal is furious: blackjack ties replay.',
          '0 and 00 replay unless your bet covers them.', 'Any paying slot line wins; your Nudge and Hold work, one session\'s worth for the whole Walk Out.',
          w.key ? 'Your House Key counts one win.' : '',
          w.disabled.length ? `Disabled tonight: ${w.disabled.map((id) => ITEM_BY_ID[id].name).join(', ')}.` : '',
        ].filter(Boolean).join(' '))),
        pips('Wins', w.wins, w.need, '#2ecc40'),
        pips('Losses', w.losses, w.limit, '#e0302a'),
        h('div', { class: 'small' }, `About ${pct(odds.blackjack)} a round at blackjack, ${pct(odds.roulette)} at roulette, ${pct(odds.slots)} at slots${odds.slotNudge ? ' (counting a nudge)' : ''}. Chance to get out from here: about ${pct(odds.overall)}.`),
        table,
        lastRound && !live ? h('div', { class: 'bevel-in paper center' }, `${GAME[lastRound.game]}: ${RESULT_TEXT[lastRound.result]}.`) : null,
        live ? null : h('div', { class: 'col', style: { gap: '4px' } },
          h('div', { class: 'row' },
            btn('Blackjack hand', { class: 'grow', onclick: ui.do(() => run.walkRound('blackjack')) }),
            btn(walkHeld.size ? `Slot pull (hold ${walkHeld.size})` : 'Slot pull', { class: 'grow', onclick: ui.do(() => {
              const hold = [...walkHeld].sort((a, b) => a - b);
              walkHeld = new Set();
              return run.walkRound('slots', { hold });
            }) })),
          h('div', { class: 'row' },
            h('select', { class: 'grow', onchange: (e) => { bet = e.target.value; } }, WALK_BETS.map((b) => h('option', { value: b }, b.replace('dozen:', 'Dozen ').replace(/^\w/, (c) => c.toUpperCase())))),
            btn('Roulette spin', { class: 'grow', onclick: ui.do(() => run.walkRound('roulette', bet)) })),
          w.final ? h('div', { class: 'small' }, 'No turning back at dawn.') : h('div', { class: 'row' }, h('span', { class: 'grow' }),
            btn('Turn Back (+15 Heat)', { onclick: ui.do(() => run.turnBack()), title: 'Go back to the floor with your money. Sal will be one step worse next time.' }))))));
}
