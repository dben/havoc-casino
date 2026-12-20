// Sette e Mezzo: Gaetano's table at dawn. Run only (no Free Play seat yet).
import { balance, flyChips, point, settleCash } from '../cashMotion.js';
import { sfx } from '../sound.js';
import { ITEM_BY_ID } from '../../content/items/index.js';
import { playTableMotion } from '../tableMotion.js';
import { h } from '../dom.js';
import { asset, getStage } from '../../assets/assets.js';
import { cardSurface, courtPortrait, devilsAceEmblem } from '../cardArt.js';
import { btn, plaque, cardBack, chipRack, chipStack, chipValues, statusPanel, heatBar, money, receiptLines, tableMessage } from '../widgets.js';
import { legalActions, validBet, handValue, totalText, cardName, isWild, bustChance } from '../../games/settemezzo/engine.js';
import { archetypes, ARCHETYPE_BY_ID } from '../../content/archetypes.js';
import { tableRail, cheatLabel, cheatTitle, seat, sessionOver, roundLabel, leaveLabel, leaveTitle } from '../table.js';

const GAME = 'settemezzo';
const RESULT = { win: 'WIN', lose: 'LOSE', push: 'PUSH', natural: '7½ NATURAL', bust: 'BUST' };
const PAYS = (n) => (Number.isInteger(n) ? `${n} TO 1` : `${n * 2} TO 2`);

// ---------- Italian cards ----------

const SUIT_ART = {
  coppe: (s, finish) => `<path transform="scale(${s})" d="M-9-11H9C9-4 6 0 2 1V7H7V10H-7V7H-2V1C-6 0-9-4-9-11Z"
    fill="${finish === 'legend' ? '#f37878' : '#b52b35'}"/>`,
  // A gold coin with a rosette.
  denari: (s) => `<g transform="scale(${s})"><circle r="10" fill="#e9b43a" stroke="#8a5a10" stroke-width="1.4"/><circle r="6" fill="none" stroke="#8a5a10" stroke-width="1"/><circle r="2" fill="#c0392b"/></g>`,
  bastoni: (s, finish) => `<g transform="scale(${s})" fill="${finish === 'legend' ? '#70c98a' : '#188943'}">
    <circle cy="-10" r="4.5"/><rect x="-1.55" y="-10" width="3.1" height="24" rx="1.55"/></g>`,
  spade: (s, finish) => `<path transform="scale(${s})" d="M-1.55-14H1.55V-7H6V-4H2.9L1.75 9L0 16L-1.75 9L-2.9-4H-6V-7H-1.55Z"
    fill="${finish === 'devil' ? '#ffad5e' : finish === 'legend' ? '#b8bec6' : '#646b73'}"/>`,
};
const FACE = { F: 'Fante', C: 'Cavallo', R: 'Re' };
const LABEL = (r) => (typeof r === 'number' ? String(r) : r);
const TWIN_ART = { lucky_seven: 'card.setteDiCoppe', stans_seven: 'card.setteDiStan' };

export function italianCard(card, props = {}) {
  const wild = isWild(card);
  const item = card.sc ? ITEM_BY_ID[card.sc] : null;
  const { frame, ink, accent, finish } = cardSurface(item, {
    paper: '#fbf3df', metal: card.metal ?? item?.twin?.metal,
  });
  const art = SUIT_ART[card.suit];
  const cornerPip = card.suit === 'denari' ? '' : art(0.34, finish);
  const illustration = TWIN_ART[item?.id];
  const face = typeof card.rank !== 'number';
  const foil = finish === 'gold' || finish === 'silver';
  const centre = finish === 'devil' ? devilsAceEmblem('sword')
    : illustration
    ? `<image x="11" y="15" width="43" height="60" href="${asset(illustration)}"/>`
    : face
    ? `${courtPortrait(card.rank, finish, { y: 20, height: 43 })}
       <text x="32" y="72" text-anchor="middle" font-family="Georgia, serif" font-size="8" fill="${ink}">${FACE[card.rank]}</text>
       ${cornerPip ? '' : `<g transform="translate(32 81)">${art(0.45)}</g>`}`
    : `${foil ? `<ellipse cx="32" cy="46" rx="19" ry="23" fill="none" stroke="${accent}" stroke-width="2"/>
         <ellipse cx="32" cy="46" rx="16.5" ry="20.5" fill="none" stroke="${accent}" stroke-width=".6"/>` : ''}
       <g transform="translate(32 46)">${art(card.rank === 1 ? 1.5 : 1.25, finish)}</g>`;
  const svg = `<svg viewBox="0 0 64 90" width="64" height="90" xmlns="http://www.w3.org/2000/svg">
    ${frame}
    ${centre}
    <text x="7" y="18" font-family="Georgia, serif" font-weight="bold" font-size="14" fill="${ink}">${LABEL(card.rank)}</text>
    <text x="57" y="83" text-anchor="end" font-family="Georgia, serif" font-weight="bold" font-size="14" fill="${ink}">${LABEL(card.rank)}</text>
    ${cornerPip ? `<g class="italian-suit-pip" transform="translate(10.5 26)">${cornerPip}</g>
      <g class="italian-suit-pip" transform="rotate(180 32 45) translate(10.5 26)">${cornerPip}</g>` : ''}
    ${wild ? '<text x="57" y="18" text-anchor="end" font-size="12" fill="#e8b43a">★</text>' : ''}
  </svg>`;
  const title = item ? `${item.twin?.name ?? item.name} (${item.name})${item.twin?.wild ? ': wild' : ''}`
    : wild ? 'Il Re di Denari: wild, counts as the best value' : cardName(card);
  return h('div', { class: `card ${finish ? 'card-' + finish : ''} ${props.class ?? ''}`, html: svg, title });
}

// ---------- Messages ----------

const tot = (cards) => totalText(cards);

function describe(s, events) {
  const parts = [];
  let tone = '';
  for (const e of events) {
    if (e.type === 'peek') parts.push(`Peek: Gaetano's card is the ${cardName(e.card)}.`);
    if (e.type === 'card' && e.card.sc) parts.push(`${ITEM_BY_ID[e.card.sc]?.twin?.name ?? 'Your card'}${isWild(e.card) ? ': wild' : ''}.`);
    else if (e.type === 'card' && isWild(e.card)) parts.push('Il Re di Denari: wild.');
    if (e.type === 'settle') {
      const b = handValue(e.banker);
      if (e.result === 'bust') parts.push(`Bust at ${tot(e.player)}.`);
      else parts.push(b.bust ? `Gaetano busts at ${tot(e.banker)}.` : `Gaetano has ${tot(e.banker)}.`);
      if (e.result === 'natural') parts.push('Sette e mezzo in two cards!');
      if (e.net > 0) { parts.push(`You win ${money(e.net)}.`); tone = 'win'; }
      else if (e.net < 0) { parts.push(`You lose ${money(-e.net)}.`); tone = 'lose'; }
      else parts.push('Push.');
    }
  }
  if (s.phase === 'play') parts.push(`You have ${tot(s.hand)}. ${Math.round(bustChance(s) * 100)}% to bust on a hit.`);
  if (s.phase === 'bet' && !events.some((e) => e.type === 'settle')) parts.push('Place your bet.');
  return { text: parts.join(' '), tone };
}

/**
 * Stage 4, The Lower Floors (docs/10-gaetano-and-story.md): Gaetano's true form flickers at his
 * table. His stage-5 portrait shows through for a moment every few seconds.
 */
function trueForm(plate) {
  const img = plate.querySelector('.portrait img');
  if (getStage() !== 4 || !img?.src.includes('gaetano')) return plate;
  img.parentElement.append(h('img', { class: 'true-form', src: asset('portrait.gaetano', 5), alt: '' }));
  return plate;
}

export default {
  id: 'settemezzo',
  title: 'Sette e Mezzo',
  render(ctx) {
    const { fp, refresh, go } = ctx;
    const background = fp.mode === 'run' && fp.state.run.act === 4 ? 'bg.penthouseSettemezzo' : 'bg.settemezzo';
    const root = h('div', { class: 'screen', style: { backgroundColor: '#490e17', backgroundImage: `url("${asset(background)}")` } });
    let s = null;
    let pending = 0;
    let msg = null;
    let dialog = null;
    let seen = { hand: 0, banker: 0, shown: false }; // cards already on the felt, for the deal motion

    const resetBet = () => { pending = Math.min(s.lastBet || s.minimum, s.maximum, s.bankroll); };

    function sitDown() {
      const r = seat(fp, GAME, go);
      if (r.block) {
        dialog = r.block;
        return;
      }
      s = r.session;
      resetBet();
      msg = s.phase === 'play' ? describe(s, []) : { text: s.roundsPlayed ? 'Welcome back. Place your bet.' : 'Gaetano shuffles. Place your bet.' };
      seen = { hand: s.hand.length, banker: s.banker.length, shown: s.phase !== 'play' };
    }

    function finished(summary) {
      dialog = sessionOver(ctx, summary, () => { dialog = null; sitDown(); draw(); });
    }

    const bankerShown = () => s.phase !== 'play' || s.peeked;

    async function act(action) {
      const bankroll = s.bankroll;
      if (action.type === 'bet') seen = { hand: 0, banker: 0, shown: false };
      const r = fp.act(GAME, action);
      msg = { ...describe(s, r.events), receipt: receiptLines(r.log) };
      if (r.over) finished(r.summary);
      else if (s.phase === 'bet') resetBet();
      draw();
      // Slide in the cards that weren't on the felt before this action.
      await playTableMotion(root, () => [...root.querySelectorAll('.sm-new')].map((el, i) => (sfx('card', { delay: i * 170 }), el).animate([
        { transform: 'translate(260px, -160px) rotate(12deg)', opacity: 0 },
        { transform: 'none', opacity: 1 },
      ], { duration: 260, delay: i * 170, easing: 'ease-out', fill: 'backwards' })));
      if (!root.isConnected) return;
      settleCash(root, bankroll, s.bankroll, r.events.find((e) => e.type === 'settle')?.net);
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

    function cards(list, from, { hideFirst = false } = {}) {
      return list.map((c, i) => {
        const el = i === 0 && hideFirst ? cardBack('gaetano') : italianCard(c);
        if (i >= from) el.classList.add('sm-new');
        return el;
      });
    }

    function felt() {
      const inRound = s?.phase === 'play';
      const shown = s && bankerShown();
      const banker = s?.banker.length ? cards(s.banker, seen.shown || !shown ? seen.banker : 0, { hideFirst: !shown }) : [];
      const hand = s?.hand.length ? cards(s.hand, seen.hand) : [];
      if (s) seen = { hand: s.hand.length, banker: s.banker.length, shown };
      const rules = s?.rules;
      const turn = inRound ? 'YOUR TURN' : banker.length ? `GAETANO · ${tot(s.banker)}` : 'BETS OPEN';
      const betting = s && s.phase === 'bet';
      const values = s ? chipValues(s.minimum, s.maximum) : [];
      const ruleLine = rules ? `Face cards ½ · King of Coins wild · Gaetano draws below ${tot([{ rank: rules.bankerStands, suit: 'coppe' }])} · Ties ${rules.tiesTo === 'push' ? 'push' : 'go to Gaetano'}` : '';

      return h('div', { class: 'abs bj-table sm-table', style: { left: '160px', top: 0, right: 0, bottom: 0 } },
        h('div', { class: 'abs', style: { right: '14px', top: '14px', transform: 'scale(0.75)', transformOrigin: 'top right' } },
          trueForm(plaque(fp.dealer() ?? { portrait: 'portrait.gaetano', name: 'Gaetano', sub: 'Banker' }))),
        h('div', { class: 'abs', style: { left: '50%', width: '640px', marginLeft: '-320px', top: 0, bottom: 0 } },
          h('div', { class: 'sm-print' },
            h('div', { class: 'sm-title' }, 'SETTE E MEZZO'),
            h('div', { class: 'sm-pays' }, rules ? `7½ IN TWO CARDS PAYS ${PAYS(rules.naturalPays)}` : ''),
            h('div', { class: 'sm-rules' }, ruleLine)),
          h('div', { class: 'abs row sm-dealer-row' },
            h('div', { class: 'hand bj-dealer' }, banker)),
          h('div', { class: `bj-light ${inRound ? 'player' : ''}` }, turn),
          tableMessage(msg, { style: { left: '90px', width: '460px', top: '276px' } }),
          h('div', { class: 'abs row', style: { left: 0, right: 0, top: '326px', justifyContent: 'center' } },
            hand.length ? h('div', { class: `hand-box ${inRound ? 'active' : ''}` },
              h('div', { class: 'hand' }, hand),
              h('div', { class: 'row', style: { gap: '4px' } },
                h('div', { class: 'tag' }, tot(s.hand)),
                !inRound && s.result ? h('div', { class: `result-tag ${s.result}` }, RESULT[s.result]) : null),
              inRound ? h('div', { class: 'bj-wager' }, chipStack(s.bet)) : null) : null),
          betting ? h('div', { class: 'abs bet-circle', style: { left: '278px', top: '450px' } }, chipStack(pending, values)) : null,
          betting ? h('div', { class: 'abs row', style: { left: 0, right: 0, top: '540px', justifyContent: 'center' } },
            chipRack(values, { onpick: (v, el) => changeBet(Math.min(pending + v, s.maximum, s.bankroll), el) }),
            btn('Clear', { onclick: () => changeBet(0, root.querySelector('.chip-rack')) })) : null,
          betting ? h('div', { class: 'abs bet-presets' }, presets().map(([label, amount]) => btn(label, {
            onclick: () => changeBet(amount, root.querySelector('.chip-rack')), disabled: amount < s.minimum, title: money(amount),
          }))) : null,
          h('div', { class: 'abs', style: { left: '0', top: '340px', transform: 'scale(0.8)', transformOrigin: 'top left' } },
            plaque({ portrait: (ARCHETYPE_BY_ID[fp.state.archetype] ?? archetypes[0]).portrait, name: 'You', sub: s ? balance(s.bankroll) : '' })),
        ));
    }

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
      const a = (label, action, extra = {}) => btn(label, { class: 'wide', disabled: !can(action.type), onclick: () => act(action), ...extra });
      let buttons;
      if (s.phase === 'bet') {
        buttons = [
          btn('Deal', { class: 'wide', disabled: !validBet(s, pending), onclick: () => act({ type: 'bet', amount: pending }) }),
          btn(leaveLabel(s), { class: 'wide', onclick: leave, disabled: !fp.canLeave(s), title: leaveTitle(fp, s) }),
        ];
      } else {
        buttons = [
          a('Hit', { type: 'hit' }), a('Stand', { type: 'stand' }),
          can('peek') && fp.canCheat?.('peek') ? a(cheatLabel(fp, 'peek', 'Peek'), { type: 'peek' },
            { title: cheatTitle(fp, 'peek', 'See Gaetano\'s face-down card.') }) : null,
        ];
      }
      return h('div', { class: 'abs', style: { left: '4px', top: '4px' } },
        statusPanel(
          [['Bet', money(s.phase === 'bet' ? pending : s.bet)], ['Bankroll', balance(s.bankroll, true)], ['Net Result', money(s.net)],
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
