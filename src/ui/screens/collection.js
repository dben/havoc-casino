// The Collection (docs/09-meta-progression.md): the casino's player file on you.
// Items show as locked (with the feat that opens them), unseen ("?") or discovered.
import { h } from '../dom.js';
import { btn, RARITY_COLOR } from '../widgets.js';
import { itemIcon } from '../icons.js';
import { asset } from '../../assets/assets.js';
import { ITEMS, FAMILY_LABEL } from '../../content/items/index.js';
import { drinks } from '../../content/drinks.js';
import { feats, FEAT_BY_ID } from '../../content/feats.js';
import { archetypes, unlockProgress } from '../../content/archetypes.js';
import { builds, buildReady } from '../../content/builds.js';
import { loadProfile, corruptionStage, CORRUPTION_STAGES } from '../../meta/profile.js';
import { describe } from '../terms.js';
import { money } from '../widgets.js';

const TABS = [
  { id: 'charms', label: 'Charms', items: () => ITEMS.filter((it) => it.family === 'charm' && it.game === 'any') },
  { id: 'blackjack', label: 'Blackjack', items: () => ITEMS.filter((it) => it.game === 'blackjack') },
  { id: 'roulette', label: 'Roulette', items: () => ITEMS.filter((it) => it.game === 'roulette') },
  { id: 'slots', label: 'Slots', items: () => ITEMS.filter((it) => it.game === 'slots') },
  { id: 'poker', label: 'Poker', items: () => ITEMS.filter((it) => it.game === 'poker') },
  { id: 'craps', label: 'Craps', items: () => ITEMS.filter((it) => it.game === 'craps') },
  { id: 'drinks', label: 'Drinks', items: () => drinks },
  { id: 'feats', label: 'Feats' },
  { id: 'suckers', label: 'Suckers' },
  { id: 'record', label: 'Record' },
];

const ENDING_NAME = {
  scrammed: 'Scrammed', dawnWin: 'Home Again', dawnShort: 'Short at dawn', collected: 'Collected',
  cutOff: 'Cut Off', busted: 'Busted', rope: 'Rope refused', short: 'Home short', restoration: 'Restoration',
};

let tab = 'charms';

/** How a locked or unseen item gets into the pool. */
function source(def) {
  const u = def.unlock ?? 'start';
  if (u.startsWith('feat:')) return `Feat: ${FEAT_BY_ID[u.slice(5)]?.hint ?? u}`;
  if (u === 'start' && def.tags?.includes('stan')) return 'Stan keeps it behind the Bar.';
  if (u === 'boss:sal') return 'Beat Sal to choose it.';
  if (u === 'boss:valentina') return 'Beat Countess Valentina to choose it.';
  if (u === 'boss:sal:clean') return 'Beat Sal without a Move to choose it.';
  if (u === 'introductions') return 'Gaetano\'s Introductions: the first High Roller table\'s legendary pick.';
  if (u.startsWith('build:')) return 'One of Gaetano\'s builds.';
  if (u === 'stage:2' && def.rarity === 'made') return 'From Gaetano\'s own collection, at his Booth once the Havoc is Under New Management.';
  if (u.startsWith('stage:')) return `Joins the pool once the Havoc reaches corruption stage ${u.slice(6)}.`;
  return 'In the pool. Not seen yet.';
}

function entry(def, p) {
  const u = def.unlock ?? 'start';
  const locked = u.startsWith('feat:') && !p.feats[u.slice(5)];
  const seen = p.seen.includes(def.id);
  const drink = !def.family;
  const color = drink ? undefined : RARITY_COLOR[def.rarity];
  if (locked) {
    return h('div', { class: 'coll-entry locked bevel-in col', title: source(def) },
      h('div', { class: 'row' }, itemIcon(def.id, '#8a8070', 24), h('b', {}, 'Locked')),
      h('div', { class: 'small' }, source(def).replace(/^Feat: /, '')));
  }
  if (!seen) {
    const how = u.startsWith('feat:') ? 'Opened by a feat. Not seen yet.' : source(def);
    return h('div', { class: 'coll-entry unseen bevel-in col', title: how },
      h('b', { style: { font: 'bold 18px Georgia' } }, '?'),
      h('div', { class: 'small' }, how));
  }
  return h('div', { class: 'coll-entry bevel-in col', style: color ? { borderTop: `4px solid ${color}` } : null },
    h('div', { class: 'row' }, itemIcon(def.id, color, 24),
      h('div', {}, h('b', {}, def.name), h('div', { class: 'small' }, drink ? 'Drink' : `${FAMILY_LABEL[def.family] ?? def.family} · ${def.rarity}`))),
    h('div', { class: 'small' }, describe(def.text)));
}

function itemsTab(t, p) {
  const list = t.items();
  const found = list.filter((d) => p.seen.includes(d.id)).length;
  return [
    h('div', { class: 'small' }, `${found} of ${list.length} discovered`),
    h('div', { class: 'coll-grid grow' }, list.map((d) => entry(d, p))),
  ];
}

function featsTab(p) {
  const done = feats.filter((f) => p.feats[f.id]).length;
  return [
    h('div', { class: 'small' }, `${done} of ${feats.length} feats. Each new one pays 10 Clout at the end of the night.`),
    h('div', { class: 'coll-grid grow' }, feats.map((f) => {
      const got = p.feats[f.id];
      const opens = f.unlocks.map((id) => ITEMS.find((x) => x.id === id)?.name ?? drinks.find((x) => x.id === id)?.name ?? id);
      return h('div', { class: `coll-entry bevel-in col${got ? '' : ' unseen'}` },
        h('b', {}, got ? f.name : '?'),
        h('div', { class: 'small' }, f.hint),
        opens.length ? h('div', { class: 'small' }, `Opens ${got ? opens.join(', ') : `${opens.length} item${opens.length === 1 ? '' : 's'}`}`) : null,
        got ? h('div', { class: 'small', style: { color: '#2f7d4a' } }, got.sucker ? `${got.sucker}, ${got.at}` : got.at) : null);
    })),
  ];
}

function suckersTab(p) {
  return [
    h('div', { class: 'label' }, 'Archetypes'),
    h('div', { class: 'coll-grid' }, archetypes.map((a) => {
      const u = unlockProgress(a, p);
      return h('div', { class: `coll-entry bevel-in col${u.unlocked ? '' : ' unseen'}` },
        h('b', {}, a.name),
        h('div', { class: 'small' }, a.twist),
        u.unlocked ? null : h('div', { class: 'small' }, `${a.unlockText} (${u.have} of ${u.need})`));
    })),
    h('div', { class: 'label' }, 'Gaetano\'s builds'),
    h('div', { class: 'coll-grid grow' }, builds.map((b) => {
      const open = buildReady(b, p);
      return h('div', { class: `coll-entry bevel-in col${open ? '' : ' unseen'}` },
        h('b', {}, b.name),
        h('div', { class: 'small' }, open ? 'Open at the shrine' : b.hint));
    })),
  ];
}

function recordTab(p) {
  const stage = corruptionStage(p.corruption);
  const next = CORRUPTION_STAGES.find((s) => s.at > p.corruption);
  const stat = (label, value) => h('div', { class: 'row' }, h('span', { class: 'label grow' }, label), h('b', {}, value));
  return [
    h('div', { class: 'col', style: { gap: '2px', maxWidth: '420px' } },
      stat('Nights played', String(p.nights)),
      stat('Houses won back', String(p.wins)),
      stat('Clout earned', String(p.cloutEarned)),
      stat('Gaetano\'s Respect', String(p.respect)),
      stat('Corruption', `${p.corruption} · ${stage.name}${next ? ` (next at ${next.at})` : ''}`)),
    h('div', { class: 'label' }, 'Past suckers'),
    p.history.length ? h('div', { class: 'col coll-list grow' }, p.history.map((x) => h('div', { class: 'row bevel-in paper', style: { padding: '2px 6px' } },
      h('b', { style: { flex: '0 0 170px' } }, x.name),
      h('span', { class: 'small grow' }, x.job ?? ''),
      h('span', { class: 'small', style: { flex: '0 0 110px' } }, ENDING_NAME[x.ending] ?? x.ending),
      h('b', { class: 'small' }, money(x.netWorth ?? 0)))))
      : h('div', { class: 'small' }, 'No nights yet.'),
  ];
}

export default {
  id: 'collection',
  title: 'Collection',
  render({ go, run, rerender }) {
    const p = loadProfile();
    const t = TABS.find((x) => x.id === tab) ?? TABS[0];
    const body = t.items ? itemsTab(t, p) : t.id === 'feats' ? featsTab(p) : t.id === 'suckers' ? suckersTab(p) : recordTab(p);
    return h('div', { class: 'screen', style: { backgroundImage: `url(${asset('bg.lobby')})` } },
      h('div', { class: 'dim' }),
      h('div', { class: 'safe' },
        h('div', { class: 'abs panel bevel-out col', style: { left: '8px', right: '8px', top: '8px', bottom: '8px', gap: '6px' } },
          h('div', { class: 'row' },
            h('h3', { class: 'grow', style: { margin: 0 } }, 'Your Player File'),
            h('div', { class: 'row coll-tabs' }, TABS.map((x) => btn(x.label, { class: `tiny${x.id === tab ? ' on' : ''}`, onclick: () => { tab = x.id; rerender(); } })))),
          ...body,
          h('div', { class: 'row' }, h('span', { class: 'grow' }),
            btn('Black Book', { onclick: () => go('book') }),
            btn('Title Screen', { onclick: () => go('title') }),
            run.active() ? btn('Back to the night', { onclick: () => go('run') }) : null))));
  },
};
