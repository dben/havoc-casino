// Blackjack table shared by Free Play and the night run.
import { blackjackArt } from '../blackjackArt.js';
import { animateHand } from '../blackjackMotion.js';
import { balance, flyChips, point, settleCash } from '../cashMotion.js';
import { playTableMotion } from '../tableMotion.js';
import { h } from '../dom.js';
import { asset } from '../../assets/assets.js';
import {
  btn, plaque, cardSVG, cardBack, chipRack, chipStack, chipValues, statusPanel, heatBar, money,
  modal, receiptLines, tableMessage,
} from '../widgets.js';
import { handValue, isBlackjack, SUIT_GLYPH } from '../../games/blackjack/cards.js';
import { legalActions, validBet, extraHand, trueCount, markedNext } from '../../games/blackjack/engine.js';
import { EXTRA_HAND_HEAT } from '../../run/economy.js';
import { strategyPlay } from '../../games/blackjack/policies.js';
import { blunder, strategyChart } from '../../games/blackjack/advice.js';
import { archetypes, ARCHETYPE_BY_ID } from '../../content/archetypes.js';
import { tableRail, cheatLabel, cheatTitle, seat, sessionOver, roundLabel, leaveLabel, leaveTitle } from '../table.js';

const GAME = 'blackjack';
const PAYS = { 1.5: '3 TO 2', 2: '2 TO 1', 1.2: '6 TO 5', 1: '1 TO 1' };
const RESULT = { win: 'WIN', lose: 'LOSE', push: 'PUSH', blackjack: 'BLACKJACK', bust: 'BUST', charlie: 'CHARLIE', surrender: 'SURRENDER' };
const cardName = (c) => `${c.rank}${SUIT_GLYPH[c.suit]}`;
const totalText = (cards) => {
  const v = handValue(cards);
  return `${v.soft && v.total < 21 ? 'soft ' : ''}${v.total}`;
};

/** One line describing what just happened, from the engine's events. */
function describe(s, events) {
  const parts = [];
  let tone = '';
  for (const e of events) {
    if (e.type === 'shuffle') parts.push('New shoe.');
    if (e.type === 'peek') parts.push(`Peek: the hole card is ${cardName(e.card)}.`);
    if (e.type === 'sleight') parts.push('Replaced the ' + cardName(e.card) + '.');
    if (e.type === 'burn') parts.push(`Burned the ${cardName(e.card)}.`);
    if (e.type === 'insurancePaid') parts.push('Insurance pays 2 to 1.');
    if (e.type === 'insuranceLost') parts.push('No dealer blackjack. Insurance lost.');
    if (e.type === 'settle') {
      const allBust = e.hands.every((x) => x.result === 'bust' || x.result === 'surrender');
      const d = handValue(e.dealer).total;
      if (!allBust) parts.push(isBlackjack(e.dealer) ? 'Dealer has blackjack.' : d > 21 ? 'Dealer busts.' : `Dealer has ${d}.`);
      else if (e.hands.some((x) => x.result === 'bust')) parts.push('Bust.');
      if (e.hands.some((x) => x.result === 'blackjack')) parts.push('Blackjack!');
      if (e.hands.some((x) => x.result === 'charlie')) parts.push('Five-card Charlie!');
      if (e.net > 0) { parts.push(`You win ${money(e.net)}.`); tone = 'win'; }
      else if (e.net < 0) { parts.push(`You lose ${money(-e.net)}.`); tone = 'lose'; }
      else parts.push('Push.');
    }
  }
  if (s.phase === 'insurance') parts.push('Dealer shows an Ace. Insurance?');
  if (s.phase === 'play') {
    const hand = s.hands[s.active];
    const which = s.hands.length > 1 ? `Hand ${s.active + 1}: ` : '';
    parts.push(`${which}${totalText(hand.cards)} against ${s.dealer[0].rank === 'A' ? 'an Ace' : 'a ' + s.dealer[0].rank}.`);
  }
  if (s.phase === 'bet' && !events.some((e) => e.type === 'settle')) parts.push('Place your bet.');
  return { text: parts.join(' '), tone };
}

export default {
  id: 'blackjack',
  title: 'Blackjack — Free Play',
  render(ctx) {
    const { fp, settings, refresh, go } = ctx;
    const root = h('div', { class: 'screen', style: { backgroundColor: 'var(--felt-dark)', backgroundImage: `url("${asset('bg.blackjack')}")` } });
    let s = null; // the live session (or the finished one while its summary shows)
    let pending = 0; // the bet being built between hands
    let msg = null;
    let dialog = null;

    const resetBet = () => { pending = Math.min(s.lastBet || s.minimum, s.maximum, s.bankroll); };

    function sitDown() {
      const r = seat(fp, GAME, go);
      if (r.block) {
        dialog = r.block;
        return;
      }
      s = r.session;
      resetBet();
      msg = { text: s.phase === 'insurance' ? 'Insurance?' : s.phase === 'play' ? 'Your move.'
        : extraHand(s) ? `Welcome back. One more hand costs +${EXTRA_HAND_HEAT} Heat.`
        : s.roundsPlayed ? 'Welcome back. Place your bet.' : 'Place your bet.' };
    }

    function finished(summary) {
      dialog = sessionOver(ctx, summary, () => { dialog = null; sitDown(); draw(); });
    }

    async function act(action, checked = false) {
      if (!checked && settings.blunders) {
        const warning = blunder(s, action);
        if (warning) {
          dialog = modal('Are you sure?', h('p', {}, warning), [
            ['Take it back', () => { dialog = null; draw(); }],
            ['Do it anyway', () => { dialog = null; act(action, true); }],
          ]);
          draw();
          return;
        }
      }
      const active = s.active;
      const bankroll = s.bankroll;
      const r = fp.act(GAME, action);
      if (action.type !== 'burn') {
        await playTableMotion(root, () => animateHand(root, felt(true, bankroll), action.type, active, s, r.log));
        if (!root.isConnected) return;
      }
      msg = { ...describe(s, r.events), receipt: receiptLines(r.log) };
      if (!r.over && extraHand(s)) msg.text += ` That's your ${s.rounds} hands. Color up, or stay for one more (+${EXTRA_HAND_HEAT} Heat).`;
      if (r.over) finished(r.summary);
      else if (s.phase === 'bet') resetBet();
      draw();
      settleCash(root, bankroll, s.bankroll, r.events.find((event) => event.type === 'settle')?.net);
    }

    function changeBet(amount, source) {
      const delta = amount - pending;
      const rack = point(root, source);
      const table = point(root, root.querySelector('.bet-circle'));
      pending = amount;
      draw();
      flyChips(root, Math.abs(delta), delta > 0 ? rack : table, delta > 0 ? table : rack);
    }

    function leave() {
      finished(fp.leave(GAME));
      draw();
    }

    function strategyCard() {
      const c = strategyChart(s.rules);
      const table = (title, rows) => h('table', { class: 'strategy' },
        h('caption', {}, title),
        h('tr', {}, h('th', { class: 'rowhead' }, ''), c.ups.map((u) => h('th', {}, u))),
        rows.map((r) => h('tr', {}, h('th', { class: 'rowhead' }, r.label), r.cells.map((x) => h('td', { class: x }, x)))));
      dialog = modal('Strategy Card',
        h('div', { class: 'col' },
          h('div', { class: 'row', style: { alignItems: 'flex-start', gap: '12px' } },
            h('div', { class: 'col' }, table('Hard totals', c.hard), table('Soft totals', c.soft)),
            table('Pairs', c.pairs)),
          h('div', { class: 'small' }, 'H hit · S stand · D double, else hit · Ds double, else stand · P split · R surrender, else hit. Dealer card across the top.')),
        [['Close', () => { dialog = null; draw(); }]],
        { style: { maxWidth: '620px' } });
      draw();
    }

    // ---------- View ----------

    function felt(moving = false, bankroll = s?.bankroll) {
      const rules = s?.rules;
      const inRound = s && (s.phase === 'insurance' || s.phase === 'play');
      const showHole = s && (!inRound || s.peeked || s.holeShown);
      const pays = PAYS[rules?.blackjackPays ?? 1.5] ?? `${rules.blackjackPays} TO 1`;
      const ruleLine = [`Dealer ${rules?.hitSoft17 ? 'hits soft 17' : 'stands on all 17s'}`, rules?.charlie ? `${rules.charlie}-card Charlie wins` : null, rules?.penetration === 0 ? 'Reshuffles every hand' : null, rules?.noDouble ? 'No doubling' : null].filter(Boolean).join(' · ');

      const dealer = s?.dealer.length
        ? s.dealer.map((c, i) => (i === 1 && !showHole ? cardBack() : cardSVG(c, { class: i === 1 && inRound ? 'peeked' : '' })))
        : [];
      if (dealer.length && !showHole) dealer[1].classList.add('bj-hole-down');
      const turn = moving ? 'IN PLAY'
        : inRound ? (s.phase === 'insurance' ? 'INSURANCE' : s.hands.length > 1 ? `YOUR TURN · HAND ${s.active + 1}` : 'YOUR TURN')
        : dealer.length ? `DEALER · ${totalText(s.dealer)}` : 'BETS OPEN';

      const hands = (s?.hands ?? []).map((hd, i) => h('div', { class: `hand-box ${!moving && inRound && i === s.active ? 'active' : ''}` },
        h('div', { class: 'hand' }, hd.cards.map((c) => cardSVG(c))),
        h('div', { class: 'row', style: { gap: '4px', visibility: moving ? 'hidden' : 'visible' } },
          h('div', { class: 'tag' }, totalText(hd.cards)),
          !inRound && hd.result ? h('div', { class: `result-tag ${hd.result}` }, RESULT[hd.result]) : null,
          hd.doubled ? h('div', { class: 'tag', style: { background: '#7a2bb5' } }, '×2') : null),
        inRound || moving ? h('div', { class: 'bj-wager' }, chipStack(hd.bet)) : null));

      const betting = !moving && s && s.phase === 'bet';
      const values = s ? chipValues(s.minimum, s.maximum) : [];

      return h('div', { class: 'abs bj-table', style: { left: '160px', top: 0, right: 0, bottom: 0 } },
        !fp.dealer() ? h('div', { class: 'abs', style: { left: '14px', top: '14px', transform: 'scale(0.75)', transformOrigin: 'top left' } },
          plaque({ portrait: 'portrait.dealer', name: 'Dealer' })) : null,
        h('div', { class: 'abs', style: { right: '14px', top: '14px', transform: 'scale(0.75)', transformOrigin: 'top right' } },
          plaque(fp.dealer() ?? { portrait: 'portrait.sal', name: 'Sal', sub: 'Pit boss · watching' })),
        h('div', { class: 'abs', style: { left: '50%', width: '640px', marginLeft: '-320px', top: 0, bottom: 0 } },
          blackjackArt(pays, ruleLine),
          h('div', { class: 'abs row', style: { left: 0, right: 0, top: '22px', justifyContent: 'center' } },
            h('div', { class: 'hand bj-dealer' }, dealer)),
          h('div', { class: `bj-light ${!moving && inRound ? 'player' : ''}` }, turn),
          moving ? null : tableMessage(msg, { style: { left: '90px', width: '460px', top: '276px' } }),
          h('div', { class: 'abs row', style: { left: 0, right: 0, top: '326px', justifyContent: 'center', alignItems: 'flex-start', gap: '28px' } }, hands),
          betting ? h('div', { class: 'abs bet-circle', style: { left: '278px', top: '450px' } }, chipStack(pending, values)) : null,
          betting ? h('div', { class: 'abs row', style: { left: 0, right: 0, top: '540px', justifyContent: 'center' } },
            chipRack(values, { onpick: (v, el) => changeBet(Math.min(pending + v, s.maximum, s.bankroll), el) }),
            btn('Clear', { onclick: () => changeBet(0, root.querySelector('.chip-rack')) })) : null,
          betting ? h('div', { class: 'abs bet-presets' }, presets().map(([label, amount]) => btn(label, {
            onclick: () => changeBet(amount, root.querySelector('.chip-rack')), disabled: amount < s.minimum, title: money(amount),
          }))) : null,
          h('div', { class: 'abs', style: { left: '0', top: '340px', transform: 'scale(0.8)', transformOrigin: 'top left' } },
            plaque({ portrait: fp.state.tutorial ? 'portrait.frankie' : (ARCHETYPE_BY_ID[fp.state.archetype] ?? archetypes[0]).portrait, name: 'You', sub: s ? balance(bankroll) : '' })),
          h('div', { class: 'abs', style: { right: '0', top: '340px', transform: 'scale(0.8)', transformOrigin: 'top right' } },
            plaque({ portrait: 'portrait.whale', name: 'The Whale', sub: 'High roller' })),
        ));
    }

    /** Preset bets: multiples of the minimum and shares of the bankroll, clamped to the table limits. */
    function presets() {
      const cap = Math.min(s.maximum, s.bankroll);
      const clamp = (x) => Math.max(Math.min(s.minimum, cap), Math.min(cap, Math.floor(x)));
      return [['Min', clamp(s.minimum)], ['2×', clamp(s.minimum * 2)], ['5×', clamp(s.minimum * 5)],
        ['10%', clamp(s.bankroll * 0.1)], ['25%', clamp(s.bankroll * 0.25)], ['All in', cap]];
    }

    function panel() {
      if (!s) return null;
      const legal = legalActions(s);
      const can = (type) => legal.some((a) => a.type === type);
      // Frankie's night: the basic-strategy play glows.
      const tip = fp.state.tutorial ? strategyPlay(s, legal)?.type : null;
      const a = (label, action, extra = {}) => btn(label, {
        class: `wide${tip === action.type ? ' hint' : ''}`, disabled: !can(action.type), onclick: () => act(action),
        title: tip === action.type ? 'The Strategy Card play' : null, ...extra,
      });
      const charges = (type, label) => (s.charges[type] > 0 || can(type) ? a(`${label} (${s.charges[type]})`, { type }) : null);
      const peek = () => s.charges.peek > 0 ? charges('peek', 'Peek') :
        can('peek') && fp.canCheat?.('peek') ? a(cheatLabel(fp, 'peek', 'Peek'), { type: 'peek' },
          { title: cheatTitle(fp, 'peek', 'See the hole card. Peek charges are used first, for free.') }) : null;
      const onTable = s.phase === 'bet' ? pending : s.hands.reduce((t, hd) => t + hd.bet, 0) + s.insurance;

      let buttons;
      if (s.phase === 'bet') {
        buttons = [
          btn(extraHand(s) ? `One More Hand (+${EXTRA_HAND_HEAT} Heat)` : 'Deal', {
            class: 'wide', disabled: !validBet(s, pending), onclick: () => act({ type: 'bet', amount: pending }),
            title: extraHand(s) ? `You've played your ${s.rounds} hands. Stay on, one hand at a time, up to ${s.stayTo}.` : null,
          }),
          charges('burn', 'Burn'),
          btn(leaveLabel(s), { class: 'wide', onclick: leave, disabled: !fp.canLeave(s), title: leaveTitle(fp, s) }),
        ];
      } else if (s.phase === 'insurance') {
        buttons = [
          a(`Insure (${money(Math.floor(s.hands[0].bet / 2))})`, { type: 'insure' }),
          a('No Insurance', { type: 'decline' }),
          peek(),
        ];
      } else {
        buttons = [
          a('Hit', { type: 'hit' }), a('Stand', { type: 'stand' }), a('Double', { type: 'double' }), a('Split', { type: 'split' }),
          s.rules.surrender ? a('Surrender', { type: 'surrender' }) : null,
          peek(), charges('burn', 'Burn'),
          can('sleight') && fp.canCheat?.('sleight') ? a(cheatLabel(fp, 'sleight', 'Sleight'), { type: 'sleight' },
            { title: cheatTitle(fp, 'sleight', 'Sleight of Hand: replace your last card with the next card. Once per round. You can bust.') }) : null,
        ];
      }
      if (fp.owns('strategy_card')) buttons.push(btn('Strategy Card', { class: 'wide', onclick: strategyCard }));

      return h('div', { class: 'abs', style: { left: '4px', top: '4px' } },
        statusPanel(
          [['Bet', money(onTable)], ['Bankroll', balance(s.bankroll, true)], ['Net Result', money(s.net)],
            ['Hand', roundLabel(s, s.phase !== 'bet')],
            s.marked ? ['Next card', s.phase === 'play' || s.phase === 'insurance' ? (markedNext(s) ? `${cardName(markedNext(s))} (marked)` : 'unmarked') : '—'] : null,
            fp.owns('count_book') ? ['Count', `${s.count.running >= 0 ? '+' : ''}${s.count.running} · true ${trueCount(s) >= 0 ? '+' : ''}${trueCount(s).toFixed(1)}`] : null,
            ['Heat ' + fp.state.run.heat, heatBar(fp.state.run.heat)]].filter(Boolean),
          buttons.filter(Boolean)));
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
