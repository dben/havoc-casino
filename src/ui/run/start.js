// The start and the end of a night: the Shrine, Gaetano's Offer, the Velvet Rope after Sal, the ending card.
import { h } from '../dom.js';
import { btn, plaque, money } from '../widgets.js';
import { asset } from '../../assets/assets.js';
import { archetypes } from '../../content/archetypes.js';
import { OFFER_BY_ID } from '../../content/offers.js';
import { HOUSES, clockLabel } from '../../run/economy.js';
import { statusBlock } from './common.js';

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
          archetypes.map((a, i) => h('div', { class: 'col', style: { alignItems: 'center', width: '110px', opacity: i === 0 ? 1 : 0.55 } },
            h('img', { src: asset(a.portrait), width: 64, height: 64,
              style: { border: i === 0 ? '3px solid var(--accent)' : '3px solid var(--chrome-dark)', filter: i === 0 ? 'none' : 'grayscale(1)' } }),
            h('div', { class: 'small center', style: { fontWeight: 'bold' } }, a.name),
            h('div', { class: 'small center' }, i === 0 ? 'Ready' : 'Locked')))),
        h('div', { class: 'small' }, `${archetypes[0].twist} Starts with ${money(S.bankroll)}.`),
        h('div', { class: 'label' }, 'House'),
        h('div', { class: 'col', style: { gap: '2px' } },
          HOUSES.map((ho) => h('label', { class: 'row small', style: { gap: '6px' } },
            h('input', { type: 'radio', name: 'house', checked: S.house === ho.id, onchange: ui.do(() => run.setHouse(ho.id)) }),
            h('b', {}, ho.name), money(ho.price), ho.test ? h('span', { class: 'tag' }, 'for testing the Walk Out') : null))),
        h('div', { class: 'row small' }, h('span', { class: 'tag' }, 'Seed'), S.seed, h('span', { class: 'grow' }), '7:45 PM'),
        btn('Light a Candle', { class: 'wide', onclick: ui.do(() => run.lightCandle()) })),
      h('div', { class: 'abs col', style: { right: '16px', bottom: '16px', width: '250px', alignItems: 'flex-end' } },
        h('div', { class: 'speech' }, '"Lovely night for it. You look like someone who could use a friend."'),
        plaque({ portrait: 'portrait.gaetano', name: 'Gaetano', sub: 'Already waiting' }))));
}

export function offer(run, ui) {
  const S = run.state;
  const taken = S.offerResult;
  let pocket = 17;
  const card = (id) => {
    const o = OFFER_BY_ID[id];
    const mine = taken?.id === id;
    return h('div', { class: `run-card bevel-in col ${taken && !mine ? 'faded' : ''}`, style: { width: '220px', minHeight: '190px' } },
      h('div', { style: { font: 'bold 16px Georgia, serif' } }, o.name),
      h('div', {}, o.text),
      h('div', { class: 'small grow', style: { fontStyle: 'italic', color: '#444' } }, o.line),
      o.choose === 'pocket' && !taken
        ? h('label', { class: 'row small' }, 'Number:',
          h('select', { onchange: (e) => { pocket = e.target.value === '00' ? '00' : Number(e.target.value); } },
            POCKETS.map((p) => h('option', { value: String(p), selected: p === 17 }, String(p)))))
        : null,
      taken ? (mine ? h('div', { class: 'tag' }, 'Taken') : null)
        : btn('Take it', { class: 'wide', onclick: ui.do(() => run.takeOffer(id, o.choose === 'pocket' ? pocket : undefined)) }));
  };
  return h('div', { class: 'screen', style: { backgroundImage: `url(${asset('bg.shrine')})` } },
    h('div', { class: 'dim' }),
    h('div', { class: 'safe' },
      h('div', { class: 'abs col', style: { left: '16px', top: '16px', width: '230px', alignItems: 'center' } },
        plaque({ portrait: 'portrait.gaetano', name: 'Gaetano', sub: '8:00 PM' }),
        h('div', { class: 'speech', style: { marginTop: '10px' } },
          taken ? '"Good. Now go in and have some fun. I\'ll be around."'
            : '"Before you go in. A man shouldn\'t walk into the Havoc empty-handed. Choose one."')),
      h('div', { class: 'abs row', style: { left: '16px', right: '16px', top: '270px', justifyContent: 'center', alignItems: 'stretch', gap: '14px' } },
        S.offers.map(card)),
      taken ? h('div', { class: 'abs panel bevel-out row', style: { left: '120px', right: '120px', top: '490px' } },
        h('div', { class: 'grow' }, taken.text),
        btn('Walk into the Havoc', { onclick: ui.do(() => run.toFloor()) })) : null));
}

/** 11 PM: Sal is beaten (or not). The Velvet Rope to the High Limit Salon. */
export function actEnd(run, ui) {
  const S = run.state;
  const need = run.ropeNeeded();
  const short = need - S.bankroll;
  const room = S.credit - S.markers;
  return h('div', { class: 'screen', style: { backgroundImage: `url(${asset('bg.highlimit')})` } },
    h('div', { class: 'safe' },
      h('div', { class: 'abs panel bevel-out col', style: { left: '200px', width: '400px', top: '60px' } },
        h('h3', {}, `${clockLabel(S.clock)} · The Velvet Rope`),
        h('p', {}, 'Past the rope is the High Limit Salon. The bouncer wants to see a bankroll before he unhooks it.'),
        h('div', { class: 'row' }, h('span', { class: 'label grow' }, 'The rope'), h('b', {}, money(need))),
        statusBlock(run),
        short > 0
          ? h('p', { class: 'small' }, `You're ${money(short)} short. ${room >= short ? 'Gaetano will cover the gap with a marker.' : 'Your credit with Gaetano won\'t cover it.'}`)
          : null,
        h('div', { class: 'col', style: { gap: '4px' } },
          run.canScram() ? btn('Scram (Sal\'s Walk Out)', { class: 'wide', onclick: ui.do(() => run.scram()) }) : null,
          short <= 0 ? btn('Step past the rope', { class: 'wide', onclick: ui.do(() => run.rope()) }) : null,
          short > 0 && room >= short ? btn(`Take a ${money(short)} marker and go in`, { class: 'wide', onclick: ui.do(() => run.rope({ borrowGap: true })) }) : null,
          short > 0 ? btn('Call it a night', { class: 'wide', onclick: ui.do(() => run.rope()) }) : null))));
}

const ENDINGS = {
  scrammed: { title: 'Scrammed', bg: 'bg.exterior', who: 'Gaetano', portrait: 'portrait.gaetano',
    story: (S, e) => `${S.sucker.name} walks past Sal and out into the parking lot with ${money(e.bankroll)}. The house is theirs again.`,
    line: '"Leaving already? Come back soon. Everyone does."' },
  cutOff: { title: 'Cut Off', bg: 'bg.lobby', who: 'Sal', portrait: 'portrait.sal',
    story: (S) => `Sal stops ${S.sucker.name} ten feet from the door. Security counts out the chips. The night is over.`,
    line: '"House rules. Nothing personal."' },
  busted: { title: 'Busted', bg: 'bg.lobby', who: 'Gaetano', portrait: 'portrait.gaetano',
    story: (S) => `${S.sucker.name} is out of chips and out of credit at ${clockLabel(S.clock)}.`,
    line: '"Nobody\'s luck lasts all night. Mine does."' },
  rope: { title: 'Rope Refused', bg: 'bg.highlimit', who: 'Gaetano', portrait: 'portrait.gaetano',
    story: (S, e) => `The bouncer at the High Limit Salon doesn't look at ${S.sucker.name} twice. ${money(e.bankroll)} doesn't get you past the rope.`,
    line: '"Next time, ask me first. I always have something for a friend."' },
  act1: { title: 'End of Act 1', bg: 'bg.highlimit', who: 'Stan', portrait: 'portrait.stan',
    story: (S, e) => `${S.sucker.name} steps into the High Limit Salon at 11 PM with ${money(e.bankroll)}. Act 2 isn't open yet in this build.`,
    line: '"Still time to go home, friend. Think about it."' },
};

export function ending(run, ui, go) {
  const S = run.state;
  const e = S.ending;
  const end = ENDINGS[e.id];
  const won = e.id === 'scrammed';
  const stat = (label, value) => h('div', { class: 'row' }, h('span', { class: 'label grow' }, label), h('b', {}, value));
  return h('div', { class: 'screen', style: { backgroundImage: `url(${asset(end.bg)})` } },
    h('div', { class: 'dim' }),
    h('div', { class: 'safe' },
      h('div', { class: 'abs panel bevel-out col', style: { left: '170px', width: '460px', top: '40px' } },
        h('div', { class: `ending-title ${won ? 'won' : ''}` }, end.title),
        h('div', { class: 'bevel-in paper' }, end.story(S, e)),
        h('div', { class: 'row', style: { alignItems: 'flex-start' } },
          h('div', { style: { transform: 'scale(0.7)', transformOrigin: 'top left', width: '100px', height: '100px' } }, plaque({ portrait: end.portrait, name: end.who })),
          h('div', { class: 'speech grow' }, end.line)),
        h('div', { class: 'col', style: { gap: '2px' } },
          stat('Bankroll', money(e.bankroll)),
          e.markers ? stat('Markers', `−${money(e.markers)}`) : null,
          stat('Net worth', `${money(e.netWorth)} of ${money(e.house)}`),
          stat('Got as far as', e.rows > 10 ? 'Sal, the Pit Boss' : `Row ${e.rows} of 10`),
          stat('Rounds played', String(S.stats.rounds)),
          stat('Total wagered', money(S.stats.wagered)),
          stat('Biggest win', money(S.stats.biggestWin)),
          stat('Peak net worth', money(S.stats.peak)),
          stat('Back Office visits', String(S.stats.offices)),
          stat('Seed', S.seed)),
        h('div', { class: 'row' }, h('span', { class: 'grow' }),
          btn('Title Screen', { onclick: () => go('title') }),
          btn('New Night', { onclick: ui.do(() => run.start()) })))));
}
