// Sette e Mezzo: Gaetano's table at dawn. Run only (no Free Play seat yet).
import { balance, flyChips, point, settleCash } from '../cashMotion.js';
import { sfx } from '../sound.js';
import { ITEM_BY_ID } from '../../content/items/index.js';
import { playTableMotion } from '../tableMotion.js';
import { h } from '../dom.js';
import { btn, plaque, chipRack, chipStack, chipValues, statusPanel, heatBar, money, receiptLines, tableMessage } from '../widgets.js';
import { legalActions, validBet, handValue, totalText, cardName, isWild, bustChance } from '../../games/settemezzo/engine.js';
import { archetypes, ARCHETYPE_BY_ID } from '../../content/archetypes.js';
import { tableRail, cheatLabel, cheatTitle, seat, sessionOver, roundLabel, leaveLabel, leaveTitle } from '../table.js';

const GAME = 'settemezzo';
const RESULT = { win: 'WIN', lose: 'LOSE', push: 'PUSH', natural: '7½ NATURAL', bust: 'BUST' };
const PAYS = (n) => (Number.isInteger(n) ? `${n} TO 1` : `${n * 2} TO 2`);

// ---------- Italian cards ----------

const SUIT_ART = {
  // A gold goblet.
  coppe: (s) => `<g transform="scale(${s})"><path d="M-9 -10h18c0 8-4 12-7 13v5h5v3h-14v-3h5v-5c-3-1-7-5-7-13z" fill="#d23a2a" stroke="#7a1a10" stroke-width="1"/><path d="M-6 -8h12" stroke="#f2c14b" stroke-width="2"/></g>`,
  // A gold coin with a rosette.
  denari: (s) => `<g transform="scale(${s})"><circle r="10" fill="#e9b43a" stroke="#8a5a10" stroke-width="1.4"/><circle r="6" fill="none" stroke="#8a5a10" stroke-width="1"/><circle r="2" fill="#c0392b"/></g>`,
  // A knotted green baton.
  bastoni: (s) => `<g transform="scale(${s}) rotate(-35)"><rect x="-3" y="-13" width="6" height="26" rx="3" fill="#3f7d3a" stroke="#1f3f1c" stroke-width="1"/><circle cx="0" cy="-5" r="1.6" fill="#a8742c"/><circle cx="0" cy="4" r="1.6" fill="#a8742c"/></g>`,
  // A blue sword.
  spade: (s) => `<g transform="scale(${s}) rotate(35)"><path d="M0 -14l2.5 4v14h-5v-14z" fill="#8fb4d9" stroke="#1d3c63" stroke-width="1"/><rect x="-6" y="4" width="12" height="2.6" fill="#e0a43a" stroke="#6a4a10" stroke-width=".8"/><rect x="-1.3" y="6.6" width="2.6" height="6" fill="#6a3d1a"/></g>`,
};
const FACE = { F: 'Fante', C: 'Cavallo', R: 'Re' };
const LABEL = (r) => (typeof r === 'number' ? String(r) : r);

/** Card faces for the player's Italian cards (Shoe Card twins and legendary cards), by metal. */
const METAL = {
  gold: { fill: '#fff3c4', edge: '#c89a1a' },
  silver: { fill: '#eef2f8', edge: '#8f9bb0' },
  iron: { fill: '#e2ded6', edge: '#55524c' },
  legend: { fill: '#2a1c26', edge: '#e8b43a' },
};

export function italianCard(card, props = {}) {
  const wild = isWild(card);
  const item = card.sc ? ITEM_BY_ID[card.sc] : null;
  const metal = item ? METAL[card.metal ?? item.twin?.metal] ?? METAL.gold : null;
  const ink = metal === METAL.legend ? '#ffd45a' : '#2a2a2a';
  const art = SUIT_ART[card.suit];
  const face = typeof card.rank !== 'number';
  const figure = metal === METAL.legend ? '#ffd45a' : '#3a2a5a';
  const centre = face
    ? `<text x="32" y="44" text-anchor="middle" font-family="Georgia, serif" font-size="24" font-weight="bold" fill="${figure}">${card.rank === 'R' ? '♛' : card.rank === 'C' ? '♞' : '♟'}</text>
       <text x="32" y="58" text-anchor="middle" font-family="Georgia, serif" font-size="9" fill="${figure}">${FACE[card.rank]}</text>
       <g transform="translate(32 72)">${art(0.7)}</g>`
    : `<g transform="translate(32 47)">${art(card.rank === 1 ? 1.7 : 1.25)}</g>`;
  const svg = `<svg viewBox="0 0 64 90" width="64" height="90" xmlns="http://www.w3.org/2000/svg">
    <rect x="0.5" y="0.5" width="63" height="89" rx="5" fill="${metal?.fill ?? '#fbf3df'}" stroke="${metal?.edge ?? (wild ? '#b8860b' : '#333')}" stroke-width="${metal || wild ? 3 : 1}"/>
    <rect x="4" y="4" width="56" height="82" rx="3" fill="${metal === METAL.legend ? '#fbf3df' : 'none'}" stroke="#c9b48a" stroke-width=".8" ${metal === METAL.legend ? 'opacity=".12"' : ''}/>
    <text x="7" y="17" font-family="Georgia, serif" font-weight="bold" font-size="14" fill="${ink}">${LABEL(card.rank)}</text>
    <text x="57" y="84" text-anchor="end" font-family="Georgia, serif" font-weight="bold" font-size="14" fill="${ink}">${LABEL(card.rank)}</text>
    ${centre}
    ${wild ? '<text x="57" y="17" text-anchor="end" font-size="12" fill="#e8b43a">★</text>' : item ? `<text x="32" y="86" text-anchor="middle" font-size="8" fill="${metal.edge}">✦</text>` : ''}
  </svg>`;
  const title = item ? `${item.twin?.name ?? item.name} (${item.name})${item.twin?.wild ? ': wild' : ''}`
    : wild ? 'Il Re di Denari: wild, counts as the best value' : cardName(card);
  return h('div', { class: `card ${metal === METAL.legend ? 'card-legend ' : ''}${props.class ?? ''}`, html: svg, title });
}

function italianBack() {
  const svg = `<svg viewBox="0 0 64 90" width="64" height="90" xmlns="http://www.w3.org/2000/svg">
    <rect x="0.5" y="0.5" width="63" height="89" rx="5" fill="#fbf3df" stroke="#333"/>
    <rect x="5" y="5" width="54" height="80" rx="3" fill="#7a1a22"/>
    <path d="M32 14 L52 45 L32 76 L12 45 Z" fill="none" stroke="#e9b43a" stroke-width="1.5"/>
    <text x="32" y="51" text-anchor="middle" font-family="Georgia, serif" font-size="16" fill="#e9b43a">7½</text></svg>`;
  return h('div', { class: 'card', html: svg });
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

export default {
  id: 'settemezzo',
  title: 'Sette e Mezzo',
  render(ctx) {
    const { fp, refresh, go } = ctx;
    const root = h('div', { class: 'screen', style: { background: 'var(--chrome-face)' } });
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
        const el = i === 0 && hideFirst ? italianBack() : italianCard(c);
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
        h('div', { class: 'felt' }),
        h('div', { class: 'felt-rail' }),
        h('div', { class: 'abs', style: { right: '14px', top: '14px', transform: 'scale(0.75)', transformOrigin: 'top right' } },
          plaque(fp.dealer() ?? { portrait: 'portrait.gaetano', name: 'Gaetano', sub: 'Banker' })),
        h('div', { class: 'abs', style: { left: '50%', width: '640px', marginLeft: '-320px', top: 0, bottom: 0 } },
          h('div', { class: 'sm-print' },
            h('div', { class: 'sm-title' }, 'SETTE E MEZZO'),
            h('div', { class: 'sm-pays' }, rules ? `7½ IN TWO CARDS PAYS ${PAYS(rules.naturalPays)}` : ''),
            h('div', { class: 'sm-rules' }, ruleLine)),
          h('div', { class: 'abs row', style: { left: 0, right: 0, top: '22px', justifyContent: 'center' } },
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
