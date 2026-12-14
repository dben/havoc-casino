import { h } from '../dom.js';
import { btn, plaque, cardSVG, cardBack, chip, chipRack, statusPanel, heatBar, money } from '../widgets.js';
import { createShoe, handValue } from '../../games/blackjack/cards.js';
import { archetypes } from '../../content/archetypes.js';

export default {
  id: 'blackjack',
  title: 'Blackjack — Main Floor',
  render({ rng, sucker }) {
    const shoe = createShoe(rng.stream('shoe'), 6);
    const player = [shoe.pop(), shoe.pop()];
    const dealer = [shoe.pop(), shoe.pop()];
    const pv = handValue(player);

    const felt = h('div', { class: 'abs', style: { left: '160px', top: 0, right: 0, bottom: 0 } },
      h('div', { class: 'felt' }),
      h('div', { class: 'felt-rail' }),
      // Pit boss watching
      h('div', { class: 'abs', style: { right: '14px', top: '14px', transform: 'scale(0.75)', transformOrigin: 'top right' } },
        plaque({ portrait: 'portrait.sal', name: 'Sal', sub: 'Pit boss · watching' })),
      h('div', { class: 'abs', style: { left: '50%', width: '640px', marginLeft: '-320px', top: 0, bottom: 0 } },
      h('div', { class: 'abs', style: { inset: 0 }, html: `<svg width="640" height="600" xmlns="http://www.w3.org/2000/svg">
          <defs><path id="arc" d="M 90 150 Q 320 330 550 150"/></defs>
          <text font-family="Georgia, serif" font-weight="bold" font-size="20" style="fill:var(--felt-line)" opacity=".85">
            <textPath href="#arc" startOffset="50%" text-anchor="middle">BLACKJACK PAYS 3 TO 2 · INSURANCE PAYS 2 TO 1</textPath></text>
          <text x="320" y="270" text-anchor="middle" font-family="Georgia, serif" font-size="14" style="fill:var(--felt-line)" opacity=".7">Dealer stands on all 17s</text></svg>` }),
      // Dealer
      h('div', { class: 'abs hand', style: { left: '280px', top: '40px' } }, cardSVG(dealer[0]), cardBack()),
      // Seats: an empty seat, the player, a former player
      h('div', { class: 'abs', style: { left: '30px', top: '300px' } }, plaque({ name: 'Empty seat' })),
      h('div', { class: 'abs col', style: { left: '254px', top: '296px', alignItems: 'center' } },
        h('div', { class: 'hand' }, player.map(cardSVG)),
        h('div', { class: 'tag' }, `${pv.soft ? 'Soft ' : ''}${pv.total}`),
        h('div', { style: { width: '70px', height: '70px', borderRadius: '50%', border: '2px solid var(--felt-line)', display: 'flex', alignItems: 'center', justifyContent: 'center' } }, chip(100)),
      ),
      h('div', { class: 'abs', style: { left: '240px', top: '470px', transform: 'scale(0.9)', transformOrigin: 'top left' } },
        plaque({ portrait: archetypes[0].portrait, name: sucker.name, sub: money(9900) })),
      h('div', { class: 'abs', style: { right: '24px', top: '300px' } },
        plaque({ name: 'Ray D.', sub: 'Former player' })),
      h('div', { class: 'abs speech small', style: { right: '20px', top: '250px', width: '150px', padding: '4px 6px' } },
        '"I may live under a bridge now, but my big break is coming."'),
    ));

    return h('div', { class: 'screen', style: { background: 'var(--chrome-face)' } },
      felt,
      h('div', { class: 'abs', style: { left: '4px', top: '4px' } },
        statusPanel(
          [['Bet', money(100)], ['Bankroll', money(9900)], ['Net Result', money(0)], ['Hand', '3 of 8 (cap 12)'], ['Heat', heatBar(12)]],
          ['Deal', btn('Hit', { class: 'wide' }), btn('Stand', { class: 'wide' }), btn('Double', { class: 'wide' }), btn('Split', { class: 'wide', disabled: true }), btn('Color Up', { class: 'wide', disabled: true })],
        )),
      h('div', { class: 'abs', style: { left: '4px', bottom: '4px' } }, chipRack([25, 100, 500])),
    );
  },
};
