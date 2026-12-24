import { portraitImage } from '../portrait.js';
// The start and the end of a night: the Shrine, Gaetano's Offer, the Velvet Rope between acts,
// dawn after Gaetano's table, the tutorial's door, and the ending card.
import { h } from '../dom.js';
import { btn, plaque, money, RARITY_COLOR } from '../widgets.js';
import { itemIcon, venueBadge } from '../icons.js';
import { asset } from '../../assets/assets.js';
import { OFFER_BY_ID } from '../../content/offers.js';
import { VIG, ACT_NAMES, ACT_BG, GAME_NAMES, BOSS_BY_ID, clockLabel } from '../../run/economy.js';
import { statusBlock, tutorialTip, talk } from './common.js';
import { describe } from '../terms.js';
import { pickFrom } from '../../content/lines.js';
import { FEAT_BY_ID, FEAT_CAP } from '../../content/feats.js';
import { ITEM_BY_ID } from '../../content/items/index.js';
import { DRINK_BY_ID } from '../../content/drinks.js';
import { corruptionFor, loadProfile, stanTag } from '../../meta/profile.js';
import { TERMS } from '../../content/terms.js';

const POCKETS = [0, '00', ...Array.from({ length: 36 }, (_, i) => i + 1)];
const cap = (s) => `${s[0].toUpperCase()}${s.slice(1)}`;

export function shrine(run, ui) {
  const S = run.state;
  const sk = S.sucker;
  return h('div', { class: 'screen', style: { backgroundImage: `url(${asset('bg.shrine')})` } },
    h('div', { class: 'safe' },
      h('div', { class: 'abs panel bevel-out col', style: { left: '12px', top: '12px', width: '380px' } },
        h('h3', {}, "Tonight's Sucker"),
        h('div', { class: 'bevel-in paper' },
          h('div', { style: { font: 'bold 16px Georgia, serif' } }, sk.name),
          h('div', {}, `${cap(sk.job)}. Lost ${sk.house} to ${sk.cause}.`)),
        h('div', { class: 'label' }, 'Archetype'),
        h('div', { class: 'row', style: { justifyContent: 'space-between' } },
          run.archetypeChoices().map((a) => h('button', {
            class: 'col',
            type: 'button', disabled: !a.unlocked,
            'aria-pressed': a.chosen ? 'true' : 'false',
            'aria-disabled': a.unlocked ? null : 'true',
            title: a.unlocked ? a.twist : `Locked: ${a.unlockText}`,
            style: { background: 'transparent', border: 'none', color: 'inherit', padding: '0', font: 'inherit', alignItems: 'center', width: '110px', opacity: a.unlocked ? 1 : 0.55, cursor: a.unlocked ? 'pointer' : 'default' },
            onclick: a.unlocked && !a.chosen ? ui.do(() => run.setArchetype(a.id)) : null,
          },
          portraitImage(a.portrait, a.name, {
            width: '64px', height: '64px', border: a.chosen ? '3px solid var(--accent)' : '3px solid var(--chrome-dark)', filter: a.unlocked ? 'none' : 'grayscale(1)' }),
          h('div', { class: 'small center', style: { fontWeight: 'bold' } }, a.name),
          h('div', { class: 'small center' }, a.chosen ? 'Chosen' : a.unlocked ? 'Ready' : a.need > 1 ? `Locked · ${a.have}/${a.need} paid pulls` : 'Beat Sal in Act 1')))),
        h('div', { class: 'small' }, describe(`${run.archetype().twist} Starts with ${money(S.bankroll)}.`)),
        h('div', { class: 'label' }, 'House'),
        h('div', { class: 'col', style: { gap: '2px' } },
          run.houseChoices().map((ho, i, all) => h('label', {
            class: 'row small', style: { gap: '6px', opacity: ho.unlocked ? 1 : 0.55 },
            title: ho.unlocked ? `Stakes ×${ho.stakes}` : `Win ${all[i - 1]?.name} with ${run.archetype().name} to open`,
          },
            h('input', { type: 'radio', name: 'house', checked: ho.chosen, disabled: !ho.unlocked, onchange: ui.do(() => run.setHouse(ho.id)) }),
            h('b', {}, ho.name), money(ho.price),
            h('span', { class: 'grow' }),
            ho.unlocked ? (ho.stakes === 1 ? null : `Stakes ×${ho.stakes}`) : 'Locked'))),
        termsRow(run, ui),
        h('div', { class: 'row small' }, h('span', { class: 'tag' }, 'Seed'), S.seed, h('span', { class: 'grow' }), '7:45 PM'),
        S.buildTest ? h('div', { class: 'row small', title: testNote }, h('span', { class: 'tag' }, 'TEST MODE'), 'Every build and archetype is open tonight. Unlocks are not saved.') : null,
        btn('Light a Candle', { class: 'wide', onclick: ui.do(() => run.lightCandle()) })),
      memorial(),
      h('div', { class: 'abs col', style: { right: '16px', bottom: '16px', width: '250px', alignItems: 'flex-end' } },
        h('div', { class: 'speech' }, talk(run, 'gaetano.shrine')),
        plaque({ portrait: 'portrait.gaetano', name: 'Gaetano', sub: 'Already waiting' }))));
}

/** Gaetano's Terms picker: shown once this character has won the Estate. */
function termsRow(run, ui) {
  const c = run.termsChoice();
  if (!c.open) return null;
  const level = c.level;
  const list = TERMS.filter((t) => t.level <= level);
  return h('div', { class: 'col', style: { gap: '2px' } },
    h('div', { class: 'row small' }, h('span', { class: 'label grow' }, describe(`Gaetano's Terms${c.won ? ` (won up to ${c.won})` : ''}`)),
      h('select', { onchange: (e) => ui.do(() => run.setTerms(Number(e.target.value)))() },
        Array.from({ length: c.max + 1 }, (_, i) => h('option', { value: String(i), selected: i === level }, i ? `Terms ${i}` : 'None')))),
    level ? h('div', { class: 'small', title: list.map((t) => `${t.level}. ${t.name}: ${t.text}`).join('\n') },
      describe(`${TERMS[level - 1].name}: ${TERMS[level - 1].text}${level > 1 ? ` Plus Terms ${level === 2 ? '1' : `1–${level - 1}`} (hover for the list).` : ''} Clout +${level * 10}%.`)) : null);
}

/** The memorial plaque the Restoration ending leaves on the shrine. It stays through every corruption. */
function memorial() {
  const names = loadProfile().restorations ?? [];
  if (!names.length) return null;
  return h('div', { class: 'abs memorial', style: { left: '410px', top: '12px', width: '210px' } },
    h('div', { class: 'memorial-title' }, 'The Havoc was won back by'),
    names.slice(-4).map((r) => h('div', {}, r.name)),
    names.length > 4 ? h('div', { class: 'small' }, `and ${names.length - 4} more`) : null);
}

/** Stage 5: Stan, tag unfolded, offers to stake one game against Gaetano for the Havoc. */
export function secret(run, ui) {
  const S = run.state;
  const won = S.secret?.ending === 'dawnWin' ? 'beat him at dawn' : 'walked past Sal';
  return h('div', { class: 'screen', style: { backgroundImage: `url(${asset('bg.bar')})` } },
    h('div', { class: 'safe' },
      h('div', { class: 'abs col', style: { left: '16px', top: '16px', width: '200px', alignItems: 'center' } },
        plaque({ portrait: 'portrait.stan', name: stanTag(S.stage), sub: 'San Gaetano' })),
      h('div', { class: 'abs panel bevel-out col', style: { left: '236px', width: '420px', top: '30px' } },
        h('h3', {}, 'One More Game'),
        h('p', {}, `You ${won}. The house is yours. On your way out, Stan is waiting by the door with his apron off and his name tag unfolded.`),
        h('p', { class: 'speech' }, '"I\'m the one they light the candles for. The real one. He\'s been wearing my name for a long time." He holds out a stack of chips. "My money, not yours. One game at his table, for the Havoc. Win, and it goes back to the way it was."'),
        h('p', { class: 'small' }, describe(`Sette e Mezzo against Gaetano: 8 hands on Stan's stake, no cheating. Finish ahead to restore the Havoc to Opening Night: corruption goes back to 0, and a plaque on the shrine keeps your name. Win or lose, your night's winnings are safe.`)),
        btn('Sit down at his table', { class: 'wide', onclick: ui.do(() => run.secretSit()) }),
        btn('Go home with the house', { class: 'wide', onclick: ui.do(() => run.secretDecline()) }))));
}

// Which half of Gaetano's Offer is showing, and which build is highlighted. Kept per night (per state
// object) so redraws keep the view, and a new night starts back on the regular offers.
const offerView = new WeakMap();
const viewFor = (S) => {
  if (!offerView.has(S)) offerView.set(S, { builds: false, pick: null });
  return offerView.get(S);
};
const termList = (terms) => (Array.isArray(terms) ? terms : terms ? [terms] : []).filter(Boolean);
const testNote = 'Build test: every build and archetype is open tonight. Nothing here counts toward your saved unlocks.';

function buildDetail(run, ui, c) {
  const st = c.starter, pa = c.partner;
  const terms = termList(c.terms);
  return [
    h('div', { class: 'row', style: { alignItems: 'flex-start', gap: '10px' } },
      itemIcon(st.id, RARITY_COLOR[st.rarity], 44),
      h('div', { class: 'col grow', style: { gap: '1px' } },
        h('div', { style: { font: 'bold 17px Georgia, serif' } }, c.name),
        h('div', { class: 'small' }, 'Start the night holding ', h('b', {}, st.name), '.')),
      c.unlocked ? null : h('span', { class: 'tag' }, 'Locked')),
    h('div', { class: 'col', style: { gap: '6px', flex: '1 1 auto', minHeight: 0, overflowY: 'auto', paddingRight: '2px' } },
      h('div', { class: 'bevel-in paper', style: { fontSize: '13px', lineHeight: '1.3' } },
        h('b', {}, st.name), ': ', describe(st.text)),
      terms.length ? h('div', { class: 'col', style: { gap: '2px' } },
        h('div', { class: 'label' }, 'Gaetano\'s terms, up front'),
        terms.map((t) => h('div', { style: { fontSize: '12px' } }, '• ', describe(t)))) : null,
      pa ? h('div', { class: 'col', style: { gap: '3px' } },
        h('div', { class: 'label' }, 'Later: first Silver-or-better table'),
        h('div', { class: 'row', style: { alignItems: 'flex-start', gap: '8px' } },
          itemIcon(pa.id, RARITY_COLOR[pa.rarity], 28),
          h('div', { style: { fontSize: '12px', lineHeight: '1.3' } }, h('b', {}, pa.name), ': ', describe(pa.text))),
        h('div', { class: 'small', style: { fontStyle: 'italic' } }, 'Offered there instead of one of the regular rewards.')) : null,
      c.unlocked ? null : h('div', { style: { fontSize: '12px', color: '#a01818', fontWeight: 'bold' } }, `Locked. ${c.hint ?? ''}`)),
    btn(!c.unlocked ? 'Locked' : c.closed ? 'Game closed tonight' : `Take ${c.name}`, {
      class: 'wide', disabled: !c.unlocked || c.closed,
      onclick: c.unlocked && !c.closed ? ui.do(() => run.takeBuild(c.id)) : null,
    }),
  ];
}

function buildsPanel(run, ui, choices, view, S) {
  if (!choices.some((c) => c.id === view.pick)) view.pick = (choices.find((c) => c.unlocked && !c.closed) ?? choices[0]).id;
  const detail = h('div', { class: 'abs panel bevel-out col', style: { left: '336px', right: '16px', top: '272px', bottom: '14px', gap: '6px' },
    'aria-live': 'polite' });
  const show = (id) => {
    view.pick = id;
    detail.replaceChildren(...buildDetail(run, ui, choices.find((c) => c.id === id)).filter(Boolean));
  };
  show(view.pick);
  const list = h('fieldset', { class: 'abs panel bevel-out col', style: { left: '16px', width: '306px', top: '272px', bottom: '14px', gap: '3px', margin: 0, minWidth: 0, overflowY: 'auto' } },
    h('legend', { style: { position: 'absolute', width: '1px', height: '1px', overflow: 'hidden', clip: 'rect(0 0 0 0)' } }, 'Choose a build'),
    S.buildTest ? h('div', { class: 'row small', style: { gap: '4px' } }, h('span', { class: 'tag' }, 'TEST MODE'), 'All open. Unlocks not saved.') : null,
    choices.map((c) => h('label', {
      class: 'row', title: c.unlocked ? c.starter.text : `Locked: ${c.hint ?? ''}`,
      style: { gap: '6px', padding: '3px 4px', cursor: 'pointer', alignItems: 'center', opacity: c.unlocked && !c.closed ? 1 : 0.7 },
    },
    h('input', { type: 'radio', name: 'gaetano-build', value: c.id, checked: c.id === view.pick, onchange: () => show(c.id) }),
    itemIcon(c.starter.id, RARITY_COLOR[c.starter.rarity], 26),
    h('div', { class: 'col grow', style: { gap: '0', minWidth: 0 } },
      h('div', { class: 'row', style: { fontWeight: 'bold', fontSize: '13px', gap: '4px' } }, c.name,
        c.unlocked ? (c.closed ? h('span', { class: 'tag' }, 'Closed') : null) : h('span', { class: 'tag' }, 'Locked')),
      h('div', { class: 'small', style: { lineHeight: '1.2' } }, c.unlocked ? `${c.starter.name} · then ${c.partner?.name ?? '?'}` : c.hint)))));
  return [list, detail];
}

/** The games open tonight, and bosses who play a closed one. */
function tonightsGames(run) {
  const guests = run.nightBosses().filter((b) => b.id !== 'gaetano' && !run.plays(b.game));
  return h('div', { class: 'abs panel bevel-out col', style: { left: '264px', right: '16px', top: '136px', gap: '4px' } },
    h('div', { class: 'row', style: { gap: '14px' } },
      h('span', { class: 'label' }, 'Open tonight'),
      run.games().map((g) => h('span', { class: 'row', style: { gap: '5px' } }, venueBadge({ type: 'table', game: g }), h('b', {}, GAME_NAMES[g])))),
    guests.length ? h('div', { class: 'small' },
      `Bosses keep their own games: ${guests.map((b) => `${b.name.replace('Countess ', '')} plays ${GAME_NAMES[b.game]}`).join(', ')}.`) : null);
}

export function offer(run, ui) {
  const S = run.state;
  const taken = S.offerResult;
  const choices = S.tutorial ? [] : (run.buildChoices?.() ?? []);
  const view = viewFor(S);
  let pocket = 17;
  const card = (id) => {
    const o = OFFER_BY_ID[id];
    const mine = taken?.id === id;
    return h('div', { class: `run-card bevel-in col ${taken && !mine ? 'faded' : ''}`, style: { width: '220px', minHeight: '190px' } },
      h('div', { style: { font: 'bold 16px Georgia, serif' } }, o.name),
      h('div', {}, describe(o.text)),
      h('div', { class: 'small grow', style: { fontStyle: 'italic', color: '#444' } }, pickFrom(o.lines, `${S.seed}|${o.id}`)),
      o.choose === 'pocket' && !taken
        ? h('label', { class: 'row small' }, 'Number:',
          h('select', { onchange: (e) => { pocket = e.target.value === '00' ? '00' : Number(e.target.value); } },
            POCKETS.map((p) => h('option', { value: String(p), selected: p === 17 }, String(p)))))
        : null,
      taken ? (mine ? h('div', { class: 'tag' }, 'Taken') : null)
        : btn('Take it', { class: 'wide', onclick: ui.do(() => run.takeOffer(id, o.choose === 'pocket' ? pocket : undefined)) }));
  };
  const walkIn = () => btn(S.tutorial ? 'Back to the floor' : 'Walk into the Havoc', { onclick: ui.do(() => run.toFloor()) });
  const tookBuild = typeof taken?.id === 'string' && taken.id.startsWith('build:');
  const builds = !taken && choices.length > 0 && view.builds;
  const gaetano = h('div', { class: 'abs col', style: { left: '16px', top: '16px', width: '230px', alignItems: 'center' } },
    plaque({ portrait: 'portrait.gaetano', name: 'Gaetano', sub: clockLabel(Math.max(0, S.clock)) }),
    h('div', { class: 'speech', style: { marginTop: '10px' } },
      talk(run, tookBuild ? 'gaetano.buildTaken' : taken ? 'gaetano.offerTaken' : builds ? 'gaetano.builds' : 'gaetano.offer')));

  // The switch between the regular offers and Gaetano's builds. Gone once anything is taken.
  const tab = (label, on, value) => btn(label, {
    type: 'button', 'aria-pressed': on ? 'true' : 'false',
    style: on ? { fontWeight: 'bold', boxShadow: 'inset 0 -3px 0 var(--accent)' } : null,
    onclick: on ? null : ui.do(() => { view.builds = value; }),
  });
  const switcher = !taken && choices.length ? h('div', { class: 'abs panel bevel-out col', style: { left: '264px', right: '16px', top: '16px', gap: '6px' } },
    h('div', { class: 'row', role: 'group', 'aria-label': 'What Gaetano is offering' },
      tab('Tonight\'s three offers', !view.builds, false),
      tab('Gaetano’s builds', view.builds, true),
      S.buildTest ? h('span', { class: 'tag', title: testNote }, 'TEST MODE') : null),
    h('div', { style: { fontSize: '12px', lineHeight: '1.3' } }, view.builds
      ? 'Take a starter now. Earn Silver or Gold for a shot at its partner. Gift Shops also carry an item from another unlocked build.'
      : 'Take one of tonight\'s offers, or look at Gaetano\'s builds instead. You get one or the other.'),
    S.buildTest ? h('div', { class: 'small' }, testNote) : null) : null;

  let body;
  if (tookBuild) {
    const c = choices.find((x) => x.id === S.build);
    body = h('div', { class: 'abs panel bevel-out col', style: { left: '150px', right: '150px', top: '272px', gap: '8px' } },
      h('h3', {}, c ? `${c.name} build` : 'Build taken'),
      c ? h('div', { class: 'row', style: { gap: '10px' } },
        itemIcon(c.starter.id, RARITY_COLOR[c.starter.rarity], 36), h('b', {}, c.starter.name),
        h('span', { class: 'small' }, 'now · then'),
        c.partner ? [itemIcon(c.partner.id, RARITY_COLOR[c.partner.rarity], 28), h('b', {}, c.partner.name)] : null) : null,
      h('div', { class: 'bevel-in paper', style: { fontSize: '13px', lineHeight: '1.3' } }, describe(taken.text)),
      S.buildTest ? h('div', { class: 'small' }, h('span', { class: 'tag' }, 'TEST MODE'), ' ', testNote) : null,
      h('div', { class: 'row' }, h('span', { class: 'grow' }), walkIn()));
  } else if (builds) {
    body = buildsPanel(run, ui, choices, view, S);
  } else {
    body = [
      h('div', { class: 'abs row', style: { left: '16px', right: '16px', top: '270px', justifyContent: 'center', alignItems: 'stretch', gap: '14px' } },
        S.offers.map(card)),
      taken ? h('div', { class: 'abs panel bevel-out row', style: { left: '120px', right: '120px', top: '490px' } },
        h('div', { class: 'grow' }, describe(taken.text)), walkIn()) : null,
    ];
  }
  return h('div', { class: 'screen', style: { backgroundImage: `url(${asset('bg.shrine')})` } },
    h('div', { class: 'dim' }),
    h('div', { class: 'safe' },
      gaetano, switcher, body, S.tutorial ? null : tonightsGames(run),
      tutorialTip(run, 'offer', { left: 'auto', right: '8px', top: '8px', bottom: 'auto' })));
}

/** After an act's boss: the Velvet Rope into the next room. */
export function actEnd(run, ui) {
  const S = run.state;
  const next = S.run.act + 1;
  const need = run.ropeNeeded();
  const have = run.ropeHave();
  const short = need - have;
  const room = S.credit - S.markers;
  const beat = S.bosses[run.boss().id]?.beaten;
  // Gaetano's once-a-night deal (docs/deals.md): shown beside the rope, inside 800×600.
  const deal = run.dealOffer();
  // Sal's game for the gap (docs/02-run-structure.md, "Last Stand").
  const stand = run.standOffer();
  const debt = S.markers + (deal?.credit ?? 0) + Math.round(S.markers * VIG);
  const dealPanel = deal && h('div', { class: 'abs panel bevel-out col', style: { left: '424px', width: '360px', top: '40px', gap: '4px' } },
    h('h3', {}, 'Gaetano has a deal'),
    h('p', { class: 'small' }, talk(run, 'gaetano.ropeDeal', '', money(deal.waived))),
    h('p', { class: 'small' }, describe(`Borrow ${money(deal.credit)} and enter with ${money(S.bankroll + deal.credit)} in cash. After vig you'll owe ${money(debt)}.`)),
    debt > S.credit ? h('b', { class: 'small' }, 'Over your credit limit. Collection starts immediately.') : null,
    deal.options.map((o) => btn(`${o.name}: ${o.cost}`, { class: 'wide', onclick: ui.do(() => run.takeDeal(o.id)) })),
    h('p', { class: 'small' }, 'Or call it a night.'));
  return h('div', { class: 'screen', style: { backgroundImage: `url(${asset(ACT_BG[next] ?? 'bg.highlimit')})` } },
    h('div', { class: 'safe' },
      dealPanel,
      h('div', { class: 'abs panel bevel-out col', style: { left: deal ? '16px' : '200px', width: '400px', top: deal ? '40px' : '60px' } },
        h('h3', {}, `${clockLabel(S.clock)} · The Velvet Rope`),
        h('p', {}, `${beat ? `You beat ${run.boss().name}.` : `${run.boss().name} got the better of you.`} Past the rope is ${ACT_NAMES[next]}. The bouncer wants to see a bankroll before he unhooks it.`),
        h('div', { class: 'row' }, h('span', { class: 'label grow' }, 'The rope'), h('b', {}, money(need))),
        S.safe.amount ? h('div', { class: 'small' }, `Your safe deposit box (${money(S.safe.amount)}) counts.`) : null,
        statusBlock(run),
        S.markers ? h('p', { class: 'small' }, describe(`Gaetano adds ${VIG * 100}% vig to your markers when the next act starts.`)) : null,
        short > 0
          ? h('p', { class: 'small' }, describe(`You're ${money(short)} short. ${room >= short ? 'Gaetano will cover the gap with a marker.' : 'Your credit with Gaetano won\'t cover it.'}`))
          : null,
        h('div', { class: 'col', style: { gap: '4px' } },
          run.canScram() ? btn('Scram (Sal\'s Walk Out)', { class: 'wide', onclick: ui.do(() => run.scram()) }) : null,
          run.scramLocked() && run.netWorth() >= run.house().price ? h('p', { class: 'small' }, 'You just turned back on Sal. Finish another stop before you try to Scram again.') : null,
          short <= 0 ? btn('Step past the rope', { class: 'wide', onclick: ui.do(() => run.rope()) }) : null,
          short > 0 && room >= short ? btn(`Take a ${money(short)} marker and go in`, { class: 'wide', onclick: ui.do(() => run.rope({ borrowGap: true })) }) : null,
          stand?.charms.length ? btn('Last Stand: play Sal for it', { class: 'wide', onclick: ui.do(() => run.standOpen()) }) : null,
          short > 0 ? btn('Call it a night', { class: 'wide', onclick: ui.do(() => run.rope()) }) : null),
        stand && !stand.charms.length ? h('p', { class: 'small' }, 'Sal would play you for it, but he wants a charm first and you have none.') : null)));
}

/** 5 AM: Gaetano's table is done. Markers come due, and Sal may be at the door. */
export function dawn(run, ui) {
  const S = run.state;
  const d = S.dawn;
  const price = run.house().price;
  const lines = [];
  if (d.beaten) lines.push(`You beat Gaetano's table, ${money(d.net)} up. He smiles like he expected it.`);
  else lines.push(`Gaetano's table took ${money(Math.max(0, -d.net))}. He gathers the cards himself.`);
  return h('div', { class: 'screen', style: { backgroundImage: `url(${asset(ACT_BG[S.run.act] ?? 'bg.backroom')})` } },
    h('div', { class: 'dim' }),
    h('div', { class: 'safe' },
      h('div', { class: 'abs col', style: { left: '16px', top: '16px', width: '220px', alignItems: 'center' } },
        plaque({ portrait: 'portrait.gaetano', name: 'Gaetano', sub: 'Dawn' }),
        h('div', { class: 'speech', style: { marginTop: '10px' } },
          talk(run, d.mustWalk ? 'gaetano.dawnWalk' : 'gaetano.dawnSettle'))),
      h('div', { class: 'abs panel bevel-out col', style: { left: '256px', right: '120px', top: '40px' } },
        h('h3', {}, `${clockLabel(S.clock)} · Dawn`),
        lines.map((l) => h('p', {}, l)),
        d.settled
          ? h('p', {}, `Markers repaid: ${money(d.repaid)}. You have ${money(run.netWorth())} for a ${money(price)} house.`)
          : h('p', {}, describe(`Markers due: ${money(S.markers)}. They come out of your cash first, then the safe deposit box.`)),
        statusBlock(run),
        d.mustWalk
          ? [h('p', { class: 'small' }, 'You didn\'t beat Gaetano, so Sal stops you at the door. This Walk Out has no Turn Back.'),
            btn('Face Sal', { class: 'wide', onclick: ui.do(() => run.scram()) })]
          : btn('Settle up', { class: 'wide', onclick: ui.do(() => run.settleDawn()) }))));
}

/** The tutorial's last stop: Sal at the door. */
export function door(run, ui) {
  const S = run.state;
  const price = run.house().price;
  const cash = run.cash();
  const gap = price - cash;
  return h('div', { class: 'screen', style: { backgroundImage: `url(${asset('bg.walkout')})` } },
    h('div', { class: 'safe' },
      h('div', { class: 'abs col', style: { left: '16px', top: '16px', width: '200px', alignItems: 'center' } },
        plaque({ portrait: 'portrait.sal', name: 'Sal', sub: 'Pit boss' }),
        h('div', { class: 'speech', style: { marginTop: '10px' } }, talk(run, 'sal.door'))),
      h('div', { class: 'abs panel bevel-out col', style: { left: '236px', width: '380px', top: '40px' } },
        h('h3', {}, 'The Door · last stop'),
        h('p', {}, `The trailer is ${money(price)}. You have ${money(cash)}${S.markers ? `, and you owe Gaetano ${money(S.markers)}` : ''}.`),
        gap > 0
          ? [h('p', { class: 'small' }, `You're ${money(gap)} short. Gaetano leans in: ${talk(run, 'gaetano.coverGap')}`),
            btn(`Take a ${money(gap)} marker`, { class: 'wide', onclick: ui.do(() => run.coverGap()) }),
            btn('Go home without the trailer', { class: 'wide', onclick: ui.do(() => run.end('short')) })]
          : btn('Walk Out past Sal', { class: 'wide', onclick: ui.do(() => run.scram()) })),
      tutorialTip(run, 'door')));
}

// Each ending's `line` is a pool in src/content/lines.js.
const ENDINGS = {
  scrammed: { title: 'Scrammed', bg: 'bg.exterior', who: 'Gaetano', portrait: 'portrait.gaetano',
    story: (S, e) => (e.markers
      ? `${S.sucker.name} walks past Sal with ${money(e.bankroll)}. The house is theirs again, and Gaetano holds a marker for ${money(e.markers)} on it.`
      : `${S.sucker.name} walks past Sal and out into the parking lot with ${money(e.bankroll)}. The house is theirs again.`),
    line: 'gaetano.scrammed' },
  dawnWin: { title: 'Dawn', bg: 'bg.exterior', who: 'Gaetano', portrait: 'portrait.gaetano',
    story: (S, e) => `${S.sucker.name} beat Gaetano at his own table and walked out at sunrise with ${money(e.bankroll)}. Nobody stopped them.`,
    line: 'gaetano.dawnWin' },
  dawnShort: { title: 'Sunrise', bg: 'bg.exterior', who: 'Stan', portrait: 'portrait.stan',
    story: (S, e) => `The sun comes up on ${S.sucker.name} with ${money(e.netWorth)}, short of the ${money(e.house)} house.`,
    line: 'stan.dawnShort' },
  collected: { title: 'Collected', bg: 'bg.office', who: 'Carmine', portrait: 'portrait.carmine',
    story: (S, e) => `At dawn ${S.sucker.name} owes Gaetano ${money(e.markers)} and can't cover it. Carmine walks them to a car with no plates.`,
    line: 'carmine.collected' },
  cutOff: { title: 'Cut Off', bg: 'bg.lobby', who: 'Sal', portrait: 'portrait.sal',
    story: (S) => `Sal stops ${S.sucker.name} ten feet from the door. Security counts out the chips. The night is over.`,
    line: 'sal.cutOff' },
  busted: { title: 'Busted', bg: 'bg.lobby', who: 'Gaetano', portrait: 'portrait.gaetano',
    story: (S) => `${S.sucker.name} is out of chips and out of credit at ${clockLabel(S.clock)}.`,
    line: 'gaetano.busted' },
  rope: { title: 'Rope Refused', bg: 'bg.highlimit', who: 'Gaetano', portrait: 'portrait.gaetano',
    story: (S, e) => `The bouncer at the rope into ${ACT_NAMES[e.act + 1] ?? 'the next room'} doesn't look at ${S.sucker.name} twice. ${money(e.bankroll)} doesn't get you past.${S.stand?.won === false && S.stand.act === e.act ? ` Sal keeps the ${ITEM_BY_ID[S.stand.charm].name}.` : ''}`,
    line: 'gaetano.rope' },
  restoration: { title: 'Restoration', bg: 'bg.exterior', who: 'San Gaetano', portrait: 'portrait.stan',
    story: (S, e) => `${S.sucker.name} beat the impostor at his own table on Stan's money. By sunrise the red is gone from the carpet, the candles are just candles, and the Havoc is Opening Night again. There's a new brass plaque at the shrine with ${S.sucker.name}'s name on it. Gaetano will start over. He always does.`,
    line: 'stan.restoration' },
  short: { title: 'Home Short', bg: 'bg.exterior', who: 'Stan', portrait: 'portrait.stan',
    story: (S, e) => `${S.sucker.name} goes home with ${money(e.bankroll)} and no trailer. At least there's no marker.`,
    line: 'stan.short' },
};

/** A feat's line on the ending card: what you did, and what it opened. */
function featLine(id) {
  const f = FEAT_BY_ID[id];
  if (!f) return null;
  const opens = f.unlocks.map((x) => ITEM_BY_ID[x]?.name ?? DRINK_BY_ID[x]?.name ?? x);
  return h('div', { class: 'small' }, h('b', {}, f.name), `: ${f.hint.replace(/\.$/, '')}.`, opens.length ? ` Opens ${opens.join(', ')}.` : '');
}

export function ending(run, ui, go) {
  const S = run.state;
  const e = S.ending;
  const end = ENDINGS[e.id] ?? ENDINGS.busted;
  const won = e.won;
  const stat = (label, value) => h('div', { class: 'row' }, h('span', { class: 'label grow' }, describe(label)), h('b', {}, value));
  const where = e.id === 'dawnWin' || e.id === 'dawnShort' || e.id === 'collected' ? 'Dawn, Gaetano\'s table'
    : e.rows > (S.map?.rows ?? 10) ? `Act ${e.act} boss` : e.rows ? `Act ${e.act}, row ${e.rows}` : `The start of Act ${e.act}`;
  return h('div', { class: 'screen', style: { backgroundImage: `url(${asset(end.bg)})` } },
    h('div', { class: 'dim' }),
    h('div', { class: 'safe' },
      h('div', { class: 'abs panel bevel-out col', style: { left: '150px', width: '500px', top: '16px', bottom: '16px' } },
        h('div', { class: `ending-title ${won ? 'won' : ''}` }, end.title),
        h('div', { class: 'bevel-in paper' }, end.story(S, e)),
        h('div', { class: 'row', style: { alignItems: 'flex-start' } },
          h('div', { style: { transform: 'scale(0.7)', transformOrigin: 'top left', width: '100px', height: '100px' } }, plaque({ portrait: end.portrait, name: end.who })),
          h('div', { class: 'speech grow' }, talk(run, end.line, e.id))),
        h('div', { class: 'col', style: { gap: '2px', flex: '1 1 auto', minHeight: 0, overflowY: 'auto' } },
          stat('Bankroll', money(e.bankroll)),
          e.markers ? stat('Markers', `−${money(e.markers)}`) : null,
          stat('Net worth', `${money(e.netWorth)} of ${money(e.house)}`),
          e.leftBehind ? stat('Left with the casino', money(e.leftBehind)) : null,
          e.secret?.phase === 'done' && !e.secret.won ? stat('Stan\'s game', `Short against Gaetano (${money(e.secret.net)}). The Havoc stays his.`) : null,
          e.id === 'restoration' ? stat('Corruption', 'Back to 0: Opening Night') : null,
          e.terms ? stat('Gaetano\'s Terms', String(e.terms)) : null,
          S.dawn?.cut ? stat('Gaetano\'s cut at dawn (Terms 15)', `−${money(S.dawn.cut)}`) : null,
          stat('Got as far as', S.tutorial ? (['scrammed', 'short', 'cutOff'].includes(e.id) ? 'The door' : `Row ${e.rows} of ${S.map?.rows ?? 6}`) : where),
          stat('Rounds played', String(S.stats.rounds)),
          stat('Total wagered', money(S.stats.wagered)),
          stat('Biggest win', money(S.stats.biggestWin)),
          stat('Peak net worth', money(S.stats.peak)),
          S.stats.vig ? stat('Vig paid to Gaetano', money(S.stats.vig)) : null,
          stat('Back Office visits', String(S.stats.offices)),
          e.milestones?.length ? h('h3', {}, 'High Water') : null,
          (e.milestones ?? []).map((m) => stat(m.label, m.awarded ? 'Kept' : 'Lost with the night')),
          e.feats?.length ? h('h3', {}, 'New feats') : null,
          (e.feats ?? []).map(featLine),
          e.featsOver?.length ? h('div', { class: 'small' },
            `Past tonight's limit of ${FEAT_CAP}, not kept: ${e.featsOver.map((id) => FEAT_BY_ID[id]?.name ?? id).join(', ')}`) : null,
          e.opens ? stat('Opens', `${e.opens} for ${run.archetype().name}`) : null,
          e.deed ? stat('Deed', 'First win here: +1 Deed for a Black Book keystone') : null,
          e.clout ? h('h3', {}, `Clout +${e.clout.total}`) : null,
          (e.clout?.lines ?? []).map((l) => stat(l.label, `+${l.amount}`)),
          e.respect ? stat('Gaetano\'s Respect', `${e.respect > 0 ? '+' : ''}${e.respect}`) : null,
          S.tutorial || e.id === 'restoration' || !corruptionFor(won, run.house().tier) ? null : stat('Corruption', `+${corruptionFor(won, run.house().tier)}`),
          stat('Seed', S.seed)),
        h('div', { class: 'row' }, h('span', { class: 'grow' }),
          btn('Title Screen', { onclick: () => go('title') }),
          btn('Black Book', { onclick: () => go('book') }),
          btn('New Night', { onclick: ui.do(() => run.start()) })))));
}
