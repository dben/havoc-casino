// Three Card Poker on the floor, shared by Free Play and the night run.
import { balance, flyChips, point, settleCash } from '../cashMotion.js';
import { sfx } from '../sound.js';
import { playTableMotion } from '../tableMotion.js';
import { h } from '../dom.js';
import { asset } from '../../assets/assets.js';
import { btn, plaque, cardSVG, cardBack, chipRack, chipStack, chipValues, statusPanel, heatBar, money, receiptLines, tableMessage } from '../widgets.js';
import { SUIT_GLYPH } from '../../games/blackjack/cards.js';
import { legalActions, validBet, handName, pokerScore, PLAY_LINE, roundCost } from '../../games/poker/engine.js';
import { archetypes, ARCHETYPE_BY_ID } from '../../content/archetypes.js';
import { tableRail, cheatLabel, cheatTitle, seat, sessionOver, roundLabel, leaveLabel, leaveTitle } from '../table.js';

const GAME = 'poker';
const RESULT = { win: 'WIN', lose: 'LOSE', push: 'PUSH', noqualify: 'NO QUALIFY', fold: 'FOLD' };
const QUAL = { 11: 'Jack', 12: 'Queen', 13: 'King' };
const PP_ORDER = [['pair', 'Pair'], ['flush', 'Flush'], ['straight', 'Straight'], ['trips', 'Trips'], ['straightFlush', 'Str. flush']];
const AB_ORDER = [['straight', 'Straight'], ['trips', 'Trips'], ['straightFlush', 'Str. flush']];
const cardName = (c) => (c.wild ? 'wild card' : `${c.rank}${SUIT_GLYPH[c.suit]}`);

function describe(s, events) {
  const parts = [];
  let tone = '';
  for (const e of events) {
    if (e.type === 'peek') parts.push(`Peek: the dealer holds the ${cardName(e.card)}.`);
    if (e.type === 'burn') parts.push(`Burned the ${cardName(e.out)} for the ${cardName(e.card)}.`);
    if (e.type === 'settle') {
      if (e.result === 'fold') parts.push(`Folded. The dealer had ${e.dealerName}.`);
      else if (!e.qualified) parts.push(`Dealer has ${e.dealerName} and doesn't qualify: the Ante pays, Play pushes.`);
      else parts.push(`Dealer has ${e.dealerName}.`);
      if (e.bonus) parts.push('Ante Bonus pays.');
      if (e.pairPlusWon) parts.push('Pair Plus pays.');
      if (e.net > 0) { parts.push(`You win ${money(e.net)}.`); tone = 'win'; }
      else if (e.net < 0) { parts.push(`You lose ${money(-e.net)}.`); tone = 'lose'; }
      else parts.push('Push.');
    }
  }
  if (s.phase === 'decide') parts.push(`You have ${handName(s.hand)}. ${s.rules.noFold ? `Play costs ${money(s.bets.ante)}.` : `Play ${money(s.bets.ante)} or fold?`}`);
  if (s.phase === 'bet' && !events.some((e) => e.type === 'settle')) parts.push('Place your Ante.');
  return { text: parts.join(' '), tone };
}

export default {
  id: 'poker',
  title: 'Three Card Poker — Free Play',
  render(ctx) {
    const { fp, refresh, go } = ctx;
    const root = h('div', { class: 'screen', style: { backgroundColor: '#073b28', backgroundImage: `url("${asset('bg.poker')}")` } });
    let s = null;
    let pending = 0;
    let pairPlus = false;
    let msg = null;
    let dialog = null;
    let seen = { hand: 0, dealer: 0 }; // cards already on the felt, for the deal motion

    const ppAmount = () => (pairPlus ? pending : 0);
    const anteCap = () => Math.min(s.maximum, Math.floor(s.bankroll / (pairPlus ? 3 : 2)));
    const resetBet = () => {
      pending = Math.max(0, Math.min(s.lastBet || s.minimum, anteCap()));
      pairPlus = s.roundsPlayed ? s.lastPairPlus > 0 : pairPlus;
    };

    function sitDown() {
      const r = seat(fp, GAME, go);
      if (r.block) {
        dialog = r.block;
        return;
      }
      s = r.session;
      resetBet();
      msg = s.phase === 'decide' ? describe(s, []) : { text: s.roundsPlayed ? 'Welcome back. Place your Ante.' : 'Place your Ante. Pair Plus is optional.' };
      seen = { hand: s.hand.length, dealer: s.dealer.length };
    }

    function finished(summary) {
      dialog = sessionOver(ctx, summary, () => { dialog = null; sitDown(); draw(); });
    }

    async function act(action) {
      const bankroll = s.bankroll;
      if (action.type === 'bet') seen = { hand: 0, dealer: 0 };
      const r = fp.act(GAME, action);
      msg = { ...describe(s, r.events), receipt: receiptLines(r.log) };
      if (r.over) finished(r.summary);
      else if (s.phase === 'bet') resetBet();
      draw();
      await playTableMotion(root, () => [...root.querySelectorAll('.pk-new')].map((el, i) => (sfx('card', { delay: i * 120 }), el).animate([
        { transform: 'translate(240px, -170px) rotate(10deg)', opacity: 0 },
        { transform: 'none', opacity: 1 },
      ], { duration: 240, delay: i * 120, easing: 'ease-out', fill: 'backwards' })));
      if (!root.isConnected) return;
      settleCash(root, bankroll, s.bankroll, r.events.find((e) => e.type === 'settle')?.net);
    }

    function changeBet(amount, source) {
      const delta = amount - pending;
      const rack = point(root, source);
      const table = point(root, root.querySelector('.bet-circle'));
      pending = Math.max(0, amount);
      draw();
      flyChips(root, Math.abs(delta), delta > 0 ? rack : table, delta > 0 ? table : rack);
    }

    function togglePairPlus() {
      pairPlus = !pairPlus;
      pending = Math.min(pending, anteCap());
      draw();
    }

    function leave() {
      finished(fp.leave(GAME));
      draw();
    }

    // ---------- View ----------

    function felt() {
      const rules = s?.rules;
      const deciding = s?.phase === 'decide';
      const over = s && !deciding;
      const canBurn = deciding && legalActions(s).some((a) => a.type === 'burn');
      const dealer = (s?.dealer ?? []).map((c, i) => {
        const el = over || s.shown[i] ? cardSVG(c, { class: deciding ? 'peeked' : '' }) : cardBack();
        if (i >= seen.dealer) el.classList.add('pk-new');
        return el;
      });
      const hand = (s?.hand ?? []).map((c, i) => {
        const el = cardSVG(c, canBurn ? { class: 'pk-burnable' } : {});
        if (i >= seen.hand) el.classList.add('pk-new');
        if (canBurn) {
          el.title = `Burn the ${cardName(c)}: swap it for the next card.`;
          el.onclick = () => act({ type: 'burn', index: i });
        }
        return el;
      });
      if (s) seen = { hand: s.hand.length, dealer: s.dealer.length };
      const turn = deciding ? 'YOUR TURN' : dealer.length ? `DEALER · ${handName(s.dealer)}` : 'BETS OPEN';
      const betting = s && s.phase === 'bet';
      const values = s ? chipValues(s.minimum, s.maximum) : [];
      const ppLine = rules ? 'PAIR PLUS · ' + PP_ORDER.map(([k, label]) => `${label} ${rules.pairPlus[k]}`).join(' · ') : '';
      const abLine = rules ? `${rules.qualify > 0 ? `Dealer qualifies with ${QUAL[rules.qualify] ?? rules.qualify}-high` : 'Dealer always qualifies'}${rules.noFold ? ' · No folding' : ''} · ${rules.anteBonus.straight ? 'Ante Bonus: ' + AB_ORDER.map(([k, label]) => `${label} ${rules.anteBonus[k]}`).join(' · ') : 'No Ante Bonus'}` : '';
      const bets = s?.bets;

      return h('div', { class: 'abs bj-table sm-table pk-table', style: { left: '160px', top: 0, right: 0, bottom: 0 } },
        h('div', { class: 'abs', style: { left: '14px', top: '14px', transform: 'scale(0.75)', transformOrigin: 'top left' } },
          plaque({ portrait: 'portrait.dealer', name: 'Dealer' })),
        h('div', { class: 'abs', style: { right: '14px', top: '14px', transform: 'scale(0.75)', transformOrigin: 'top right' } },
          plaque(fp.dealer?.() ?? { portrait: 'portrait.carmine', name: 'Carmine', sub: 'Floor man · watching' })),
        h('div', { class: 'abs', style: { left: '50%', width: '640px', marginLeft: '-320px', top: 0, bottom: 0 } },
          h('div', { class: 'sm-print' },
            h('div', { class: 'sm-title' }, 'THREE CARD POKER'),
            h('div', { class: 'sm-pays pk-pays' }, ppLine),
            h('div', { class: 'sm-rules' }, abLine)),
          h('div', { class: 'abs row sm-dealer-row' },
            h('div', { class: 'hand bj-dealer' }, dealer)),
          h('div', { class: `bj-light ${deciding ? 'player' : ''}` }, turn),
          tableMessage(msg, { style: { left: '90px', width: '460px', top: '276px' } }),
          h('div', { class: 'abs row', style: { left: 0, right: 0, top: '326px', justifyContent: 'center' } },
            hand.length ? h('div', { class: `hand-box ${deciding ? 'active' : ''}` },
              h('div', { class: 'hand' }, hand),
              h('div', { class: 'row', style: { gap: '4px' } },
                h('div', { class: 'tag' }, handName(s.hand)),
                !deciding && s.result ? h('div', { class: `result-tag ${s.result === 'noqualify' ? 'win' : s.result === 'fold' ? 'lose' : s.result}` }, RESULT[s.result]) : null),
              deciding ? h('div', { class: 'row pk-wagers' },
                h('div', { class: 'bj-wager', title: 'Ante' }, chipStack(bets.ante)),
                bets.pairPlus ? h('div', { class: 'bj-wager', title: 'Pair Plus' }, chipStack(bets.pairPlus)) : null) : null) : null),
          betting ? h('div', { class: 'abs bet-circle', style: { left: '268px', top: '450px' }, title: 'Ante' }, chipStack(pending, values), h('span', { class: 'pk-spot' }, 'ANTE')) : null,
          betting ? h('div', { class: `abs bet-circle pk-pp ${pairPlus ? '' : 'off'}`, style: { left: '372px', top: '450px' }, title: 'Pair Plus: the same as your Ante. Pays on your hand alone, even if you fold.', onclick: togglePairPlus },
            pairPlus ? chipStack(pending, values) : null, h('span', { class: 'pk-spot' }, 'PAIR PLUS')) : null,
          betting ? h('div', { class: 'abs row', style: { left: 0, right: 0, top: '540px', justifyContent: 'center' } },
            chipRack(values, { onpick: (v, el) => changeBet(Math.min(pending + v, anteCap()), el) }),
            btn('Clear', { onclick: () => changeBet(0, root.querySelector('.chip-rack')) })) : null,
          betting ? h('div', { class: 'abs bet-presets' }, presets().map(([label, amount]) => btn(label, {
            onclick: () => changeBet(amount, root.querySelector('.chip-rack')), disabled: amount < s.minimum, title: money(amount),
          }))) : null,
          h('div', { class: 'abs', style: { left: '0', top: '340px', transform: 'scale(0.8)', transformOrigin: 'top left' } },
            plaque({ portrait: fp.state.tutorial ? 'portrait.frankie' : (ARCHETYPE_BY_ID[fp.state.archetype] ?? archetypes[0]).portrait, name: 'You', sub: s ? balance(s.bankroll) : '' })),
        ));
    }

    function presets() {
      const cap = anteCap();
      const clamp = (x) => Math.max(Math.min(s.minimum, cap), Math.min(cap, Math.floor(x)));
      return [['Min', clamp(s.minimum)], ['2×', clamp(s.minimum * 2)], ['5×', clamp(s.minimum * 5)],
        ['5%', clamp(s.bankroll * 0.05)], ['10%', clamp(s.bankroll * 0.1)], ['Max', cap]];
    }

    function panel() {
      if (!s) return null;
      const legal = legalActions(s);
      const can = (type) => legal.some((a) => a.type === type);
      // The Strategy Card: Play with Queen-6-4 or better.
      const advice = s.phase === 'decide' && fp.owns('strategy_card') ? (pokerScore(s.hand) >= PLAY_LINE || !can('fold') ? 'play' : 'fold') : null;
      const a = (label, action, extra = {}) => btn(label, {
        class: `wide${advice === action.type ? ' advised' : ''}`, disabled: !can(action.type), onclick: () => act(action),
        title: advice === action.type ? 'The Strategy Card play: Queen-6-4 or better' : null, ...extra,
      });
      const charges = (type, label) => (s.charges[type] > 0 ? a(`${label} (${s.charges[type]})`, { type }, type === 'burn' ? { title: `Uses ${s.rules.burnCost} charges: swap your weakest card for the next one, or click a card to choose.` } : {}) : null);
      const peek = () => s.charges.peek > 0 ? charges('peek', 'Peek') :
        can('peek') && fp.canCheat?.('peek') ? a(cheatLabel(fp, 'peek', 'Peek'), { type: 'peek' },
          { title: cheatTitle(fp, 'peek', "See one of the dealer's cards. Peek charges are used first, for free.") }) : null;
      const bets = s.bets;
      const onTable = s.phase === 'bet' ? pending + ppAmount() : bets.ante + bets.pairPlus + bets.play;

      let buttons;
      if (s.phase === 'bet') {
        buttons = [
          btn('Deal', { class: 'wide', disabled: !validBet(s, pending, ppAmount()), onclick: () => act({ type: 'bet', amount: pending, pairPlus: ppAmount() }),
            title: `Needs ${money(roundCost(pending, ppAmount()))}: the Ante${pairPlus ? ', Pair Plus' : ''} and room for the Play bet.` }),
          btn(pairPlus ? 'Pair Plus: On' : 'Pair Plus: Off', { class: 'wide', onclick: togglePairPlus, title: 'A side bet the size of your Ante. Pays on your hand alone, even if you fold.' }),
          btn(leaveLabel(s), { class: 'wide', onclick: leave, disabled: !fp.canLeave(s), title: leaveTitle(fp, s) }),
        ];
      } else {
        buttons = [
          a(`Play (${money(bets.ante)})`, { type: 'play' }), a('Fold', { type: 'fold' }),
          peek(), charges('burn', 'Burn'),
        ];
      }

      return h('div', { class: 'abs', style: { left: '4px', top: '4px' } },
        statusPanel(
          [['Bet', money(onTable)], ['Bankroll', balance(s.bankroll, true)], ['Net Result', money(s.net)],
            ['Hand', roundLabel(s, s.phase !== 'bet')],
            ['Heat ' + fp.state.run.heat, heatBar(fp.state.run.heat)]],
          buttons.filter(Boolean)));
    }

    function draw() {
      root.replaceChildren(felt(), tableRail(fp, GAME, panel()), dialog);
      refresh();
    }

    sitDown();
    draw();
    return root;
  },
};
