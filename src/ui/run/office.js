// The Back Office (Three Card Poker with Carmine) and Sal's Walk Out (In-Between).
import { h } from '../dom.js';
import { btn, plaque, cardSVG, cardBack, money } from '../widgets.js';
import { asset } from '../../assets/assets.js';
import { ITEM_BY_ID } from '../../content/items/index.js';
import { legalActions as ibLegal } from '../../games/inbetween/engine.js';
import { legalActions as tcLegal, isOver as tcOver, handName } from '../../games/threecard/engine.js';
import { MOODS } from '../../run/walkout.js';
import { milestoneList } from '../../run/economy.js';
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
  const over = tcOver(s);
  const legal = tcLegal(s);
  const can = (t) => legal.some((a) => a.type === t);
  const odds = run.officeOdds();
  const last = o.lastEvents.find((e) => e.type === 'hand');
  const folded = o.lastEvents.find((e) => e.type === 'fold');
  const heatAfter = S.run.heat < 40 ? `Heat stays at ${S.run.heat}.` : 'Heat drops to 40.';
  // Keyed to the office visit and how far the game has gone, so each hand gets its own line.
  const turn = `${S.stats.offices}|${s.wins}|${s.losses}|${s.foldsLeft}`;
  let line = talk(run, o.caught ? 'carmine.caught' : 'carmine.open', S.stats.offices);
  if (last) {
    line = last.result === 'loss' ? talk(run, 'carmine.handLoss', turn, money(Math.floor(s.lost / Math.max(1, s.losses))))
      : last.result === 'push' ? talk(run, 'carmine.push', turn)
        : !last.qualified ? talk(run, 'carmine.noQualify', turn) : talk(run, 'carmine.handWin', turn);
  }
  if (folded) line = talk(run, 'carmine.fold', turn);
  if (over) {
    line = talk(run, s.won ? 'carmine.won' : o.penalty && !o.penalty.paid ? 'carmine.penalty'
      : o.penalty?.paid === 'marker' ? 'carmine.paidMarker' : 'carmine.tookItem', S.stats.offices);
  }
  const RESULT = { win: 'won', loss: 'lost', push: 'a tie, dealt again' };
  const recap = last ? `Last hand: your ${handName(last.hand)} against his ${handName(last.dealer)}${last.qualified ? '' : ' (no Queen, he doesn\'t qualify)'}: ${RESULT[last.result]}.`
    : folded ? `You folded ${handName(folded.hand)}. He had ${handName(folded.dealer)}.` : null;
  // Over: show the hand that decided it. Otherwise his cards stay down until you play.
  const theirs = over && last ? last.dealer : null;
  const yours = over && last ? last.hand : s.hand;
  const row = (label, cards) => h('div', { class: 'row', style: { justifyContent: 'center', gap: '10px', alignItems: 'center' } },
    h('span', { class: 'small', style: { width: '70px', color: '#fff', textAlign: 'right' } }, label),
    cards);
  return h('div', { class: 'screen', style: { backgroundImage: `url(${asset('bg.office')})` } },
    h('div', { class: 'dim' }),
    h('div', { class: 'safe' },
      h('div', { class: 'abs col', style: { left: '16px', top: '16px', width: '220px', alignItems: 'center' } },
        plaque({ portrait: 'portrait.carmine', name: 'Carmine', sub: 'The Back Office' }),
        h('div', { class: 'speech', style: { marginTop: '10px' } }, describe(line))),
      h('div', { class: 'abs panel bevel-out col', style: { left: '256px', width: '500px', top: '16px' } },
        h('h3', {}, 'Three Card Poker'),
        h('div', { class: 'small' }, describe(`Play your three cards against Carmine's, or Fold them. He needs a Queen high to qualify; if he doesn't, the hand is yours. A straight beats a flush. Win ${s.rules.wins} hands before you lose ${s.rules.losses}. Each lost hand costs ${s.rules.lossShare * 100}% of your bankroll. Lose, and Carmine keeps one of your Cheat items, or you owe Gaetano a quarter of what you walked in with.`)),
        h('div', { class: 'col walk-felt', style: { gap: '8px', padding: '12px', border: '2px solid #000' } },
          row('Carmine', theirs ? theirs.map((c) => cardSVG(c)) : [cardBack(), cardBack(), cardBack()]),
          row('You', yours.map((c) => cardSVG(c))),
          h('div', { class: 'small center', style: { color: '#fff' } }, over && last ? `${handName(last.hand)} against ${handName(last.dealer)}` : handName(s.hand))),
        recap && !over ? h('div', { class: 'small center' }, recap) : null,
        pips('Hands won', s.wins, s.rules.wins, '#2ecc40'),
        pips('Losses', s.losses, s.rules.losses, '#e0302a'),
        pips('Folds', s.foldsLeft, Math.max(s.foldsLeft, s.rules.folds), '#f0c020'),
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
            h('span', { class: 'small grow' }, odds ? `If you play: win ${pct(odds.win)} · lose ${pct(odds.loss)} · Chance to beat Carmine: ${pct(odds.overall)}` : ''),
            btn(`Fold (${s.foldsLeft})`, { disabled: !can('fold'), onclick: dealt(ui.do(() => run.officeAct({ type: 'fold' }))) }),
            btn('Play', { disabled: !can('play'), onclick: dealt(ui.do(() => run.officeAct({ type: 'play' }))) })))));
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
              cell(pct(odds.options[i]), '50px'),
              cell(o.leave ? money(o.leave) : '—', 'auto', { flex: '1 1 auto' }),
              btn('Take', { onclick: ui.do(() => run.walkChoose(o.amount)) })),
            gone.length && o.leave ? h('div', { class: 'small' }, `Milestones lost: ${gone.join(', ')}`) : null);
        }),
        S.items.some((e) => e.id === 'sals_pen') ? h('div', { class: 'small' }, "Sal's Pen: Sal starts one mood calmer.") : null,
        h('div', { class: 'small' }, 'Sal deals In-Between at the door. Odds assume your best play.'),
        w.final ? h('div', { class: 'small' }, 'No turning back at dawn.')
          : h('div', { class: 'row' }, h('span', { class: 'grow' }), btn('Not yet', { onclick: ui.do(() => run.walkCancel()), title: 'Back to the floor. Free until the first round.' })))));
}


export function walkout(run, ui) {
  const S = run.state;
  const w = S.walkout;
  if (w.phase === 'choose') return takeHome(run, ui);
  const mood = MOODS.find((m) => m.id === w.mood);
  const s = w.session;
  const odds = run.walkOdds();
  const legal = ibLegal(s);
  const can = (t) => legal.some((a) => a.type === t);
  const last = w.history.at(-1);
  const over = w.phase !== 'play';
  const act = (type) => (type === 'peek' ? ui.do(() => run.walkAct({ type })) : dealt(ui.do(() => run.walkAct({ type }))));
  const move = (type, label) => btn(label, {
    disabled: !can(type), onclick: act(type),
    ...(odds.advice === type ? { class: 'advised', title: 'Strategy Card: the best move' } : {}),
  });
  const sal = over ? '' : last ? talk(run, `sal.${last.result}`, w.history.length) : talk(run, 'sal.door');
  const felt = s.peeked
    ? [cardSVG(s.pair[0]), cardSVG(s.peeked, { class: 'peeked' }), cardSVG(s.pair[1])]
    : [cardSVG(s.pair[0]), h('div', { class: 'card-slot' }), cardSVG(s.pair[1])];
  return h('div', { class: 'screen', style: { backgroundImage: `url(${asset('bg.lobby')})` } },
    h('div', { class: 'dim' }),
    h('div', { class: 'safe' },
      h('div', { class: 'abs col', style: { left: '16px', top: '16px', width: '200px', alignItems: 'center' } },
        mood.extra === 'gaetanoDeals' ? plaque({ portrait: 'portrait.gaetano', name: 'Gaetano', sub: 'Deals for Sal' })
          : plaque({ portrait: 'portrait.sal', name: 'Sal', sub: mood.name }),
        h('div', { class: 'speech', style: { marginTop: '10px' } }, sal)),
      h('div', { class: 'abs panel bevel-out col', style: { left: '232px', width: '540px', top: '16px' } },
        h('h3', {}, "Sal's Walk Out"),
        h('div', { class: 'small' }, describe([
          `${mood.name}: win ${w.need} calls before you lose ${w.limit}.`,
          `Your whole stack (${money(run.netWorth())}) rides on it.`,
          w.leave ? `Get out and you take home ${money(w.takeHome)}; ${money(w.leave)} stays with the casino.` : '',
          w.pen ? "Sal's Pen: one mood calmer." : '',
          w.key ? 'House Key: one win counted.' : '',
        ].filter(Boolean).join(' '))),
        h('div', { class: 'small' }, describe('Call if the next card lands strictly between the two, Call Outside if it lands outside them. A card matching either one loses.')),
        h('div', { class: 'row walk-felt', style: { justifyContent: 'center', gap: '18px', padding: '14px', border: '2px solid #000' } },
          over && last ? [cardSVG(last.pair[0]), cardSVG(last.third), cardSVG(last.pair[1])] : felt),
        last && !over ? h('div', { class: 'small center' },
          `Last call${last.outside ? ' (outside)' : ''}: ${last.third.rank} against ${last.pair[0].rank} and ${last.pair[1].rank}, ${last.result === 'win' ? 'won' : 'lost'}.`) : null,
        s.peeked && !over ? h('div', { class: 'small center' }, `Peek: the next card is the ${s.peeked.rank}.`) : null,
        pips('Wins', w.wins, w.need, '#2ecc40'),
        pips('Losses', w.losses, w.limit, '#e0302a'),
        pips('Passes', s.passesLeft, Math.max(s.passesLeft, mood.passes), '#f0c020'),
        over ? null : h('div', { class: 'small' },
          `Between ${pct(odds.between)} · Outside ${pct(odds.outside)}${odds.counted && !s.peeked ? " (Count Book: Sal's deck)" : ''} · Chance to get out: ${pct(odds.overall)}`),
        over ? null : h('div', { class: 'row' },
          s.peeksLeft > 0 || s.peeked ? move('peek', `Peek (${s.peeksLeft})`) : null,
          move('pass', `Pass (${s.passesLeft})`),
          h('span', { class: 'grow' }),
          move('callOutside', 'Call Outside'),
          move('call', 'Call')),
        over || w.final ? (w.final && !over ? h('div', { class: 'small' }, 'No turning back at dawn.') : null)
          : h('div', { class: 'row' }, h('span', { class: 'grow' }),
            btn('Turn Back (+15 Heat)', { disabled: !!s.peeked, onclick: ui.do(() => run.turnBack()), title: 'Go back to the floor with your money. Sal will be one step worse next time.' })))));
}
