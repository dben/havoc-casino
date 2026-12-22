// The Black Book (docs/09-meta-progression.md): spend Clout on Gaetano's contacts.
// The whole tree shows from the start, with costs and what each node needs.
import { h } from '../dom.js';
import { btn, modal } from '../widgets.js';
import { asset } from '../../assets/assets.js';
import { BOOK, BRANCHES, canBuy, needsFor, NODE_BY_ID, REELS_FOR_SLOTS, reelsContacts, slotsAlwaysOpen } from '../../content/blackbook.js';
import { loadProfile, buyNode } from '../../meta/profile.js';

const TIER_LABEL = { 1: 'I', 2: 'II', 3: 'III', key: 'Keystone' };

export default {
  id: 'book',
  title: 'The Black Book',
  render({ go, run, rerender }) {
    const p = loadProfile();
    const root = h('div', { class: 'screen', style: { backgroundImage: `url(${asset('bg.office')})` } });
    const midNight = run.active() && !run.state?.tutorial;

    function buy(node) {
      try {
        buyNode(node.id, node.cost, undefined, node.deed ?? 0);
        rerender();
      } catch (e) {
        root.append(modal('Not yet', h('p', {}, e.message), [['OK', () => rerender()]]));
      }
    }

    const card = (node) => {
      const bought = p.book.includes(node.id);
      const check = canBuy(node, p.book, p.clout, p.deeds);
      const needs = needsFor(node);
      return h('div', {
        class: `book-node bevel-in col${bought ? ' bought' : ''}${node.tier === 'key' ? ' keystone' : ''}`,
        title: needs.length ? `Needs ${needs.map((id) => NODE_BY_ID[id].who).join(' or ')}` : null,
      },
        h('div', { class: 'row' },
          h('span', { class: 'book-tier' }, TIER_LABEL[node.tier]),
          h('b', { class: 'grow' }, node.who)),
        h('div', { class: 'small grow' }, node.text),
        bought ? h('div', { class: 'small book-have' }, 'In your book')
          : check.ok ? btn(`Buy · ${node.cost} Clout${node.deed ? ' + Deed' : ''}`, { class: 'tiny', onclick: () => buy(node) })
            : h('div', { class: 'small book-why' }, check.why === `${node.cost} Clout` ? `${node.cost} Clout` : `${check.why} · ${node.cost} Clout`));
    };

    root.append(h('div', { class: 'dim' }), h('div', { class: 'safe' },
      h('div', { class: 'abs panel bevel-out col', style: { left: '8px', right: '8px', top: '8px', bottom: '8px', gap: '6px' } },
        h('div', { class: 'row' },
          h('h3', { class: 'grow', style: { margin: 0 } }, 'The Black Book'),
          h('span', { class: 'book-clout' }, `${p.clout} Clout`),
          h('span', { class: 'book-clout', title: 'First win at each house from the Colonial up' }, `${p.deeds} Deed${p.deeds === 1 ? '' : 's'}`),
          h('span', { class: 'small' }, `${p.cloutEarned} earned · ${p.book.length} of ${BOOK.filter((n) => n.tier !== 'key').length} contacts`)),
        midNight ? h('div', { class: 'small' }, 'Contacts you add now help from your next night.') : null,
        h('div', { class: 'row book-branches grow' },
          BRANCHES.map((b) => h('div', { class: 'col book-branch' },
            h('div', { class: 'row' },
              h('span', { class: 'label grow' }, b.name),
              b.id === 'reels' ? h('span', { class: 'small', title: `Own ${REELS_FOR_SLOTS} contacts here to open slots every night` },
                slotsAlwaysOpen(p.book) ? 'Slots every night' : `Slots every night: ${reelsContacts(p.book)}/${REELS_FOR_SLOTS}`) : null),
            h('div', { class: 'col book-list' }, BOOK.filter((n) => n.branch === b.id).map(card))))),
        h('div', { class: 'row' },
          h('span', { class: 'small grow' }, 'Clout comes from every night: stops cleared, bosses beaten, peak bankroll, new feats, a win, and skipped rewards.'),
          btn('Collection', { onclick: () => go('collection') }),
          btn('Title Screen', { onclick: () => go('title') }),
          run.active() ? btn('Back to the night', { onclick: () => go('run') }) : null))));
    return root;
  },
};
