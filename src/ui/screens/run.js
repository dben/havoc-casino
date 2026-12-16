// The run screen: shows whatever the run state says the player is looking at.
// Table nodes reuse the free play table screens with the run's controller.
import { h } from '../dom.js';
import { modal } from '../widgets.js';
import { DRINK_BY_ID } from '../../content/drinks.js';
import { asset } from '../../assets/assets.js';
import { sessionOver } from '../table.js';
import blackjack from './blackjack.js';
import roulette from './roulette.js';
import slots from './slots.js';
import settemezzo from './settemezzo.js';
import { shrine, offer, actEnd, dawn, door, ending } from '../run/start.js';
import { floor } from '../run/map.js';
import { reward, encounter, bar, shop, booth, cage } from '../run/nodes.js';
import { office, walkout } from '../run/office.js';
import { nodeName, tutorialTip } from '../run/common.js';
import { ACT_NAMES } from '../../run/economy.js';
import { markTutorialDone } from '../../meta/profile.js';

const TABLES = { blackjack, roulette, slots, settemezzo };
const VIEWS = { shrine, offer, map: floor, reward, encounter, bar, shop, booth, cage, office, walkout, actEnd, dawn, door };

const TITLES = {
  shrine: 'The Shrine of San Gaetano', offer: "Gaetano's Offer", reward: 'Comps',
  encounter: 'Encounter', bar: "Stan's Bar", shop: 'The Gift Shop', booth: "Gaetano's Booth", cage: 'The Cage',
  office: 'The Back Office', walkout: "Sal's Walk Out", actEnd: 'The Velvet Rope', dawn: 'Dawn', door: 'The Door',
  end: 'The End of the Night',
};

// A message to show over the next render (a drink's effect, or why an action failed).
let flash = null;

export function runTitle(run) {
  const S = run.state;
  if (!S) return 'The Havoc';
  if (S.screen === 'table' && S.node) return nodeName(S.map.nodes[S.node.id]);
  if (S.screen === 'map') return S.tutorial ? "Frankie's Night" : `Act ${S.run.act} — ${ACT_NAMES[S.run.act]}`;
  return TITLES[S.screen] ?? 'The Havoc';
}

export default {
  id: 'run',
  title: 'The Havoc',
  render(ctx) {
    const { run, rerender, go } = ctx;
    const S = run.state;
    if (!S) {
      return h('div', { class: 'screen', style: { backgroundImage: `url(${asset('bg.exterior')})` } },
        modal('No night in progress', h('p', {}, 'Start a new night from the title screen.'),
          [['Title Screen', () => go('title')], ['New Night', () => { run.start(); rerender(); }]]));
    }
    const ui = {
      /** Click handler: run fn, show its message if `show`, show the error if it throws, then redraw. */
      do: (fn, show = false) => () => {
        try {
          const r = fn();
          if (show && typeof r === 'string') flash = { text: r };
        } catch (e) {
          flash = { text: e.message, error: true };
        }
        rerender();
      },
    };

    let el;
    if (S.screen === 'table') {
      const game = S.session?.game ?? S.node.game;
      if (S.session) {
        el = TABLES[game].render({ ...ctx, fp: run.ctl });
        // The table redraws its own root, so Frankie's note sits beside it in a wrapper.
        const tip = tutorialTip(run, game, { left: 'auto', right: '8px', bottom: '8px', width: '300px' });
        if (tip) el = h('div', { class: 'screen' }, el, tip);
      }
      else {
        // Reloaded on the session-over dialog.
        el = h('div', { class: 'screen', style: { backgroundImage: `url(${asset('bg.lobby')})` } },
          sessionOver({ ...ctx, fp: run.ctl }, S.node.result));
      }
    } else if (S.screen === 'end') {
      if (S.tutorial) markTutorialDone();
      el = ending(run, ui, go);
    } else {
      el = VIEWS[S.screen](run, ui);
    }
    // A one-time notice from the run (a Favor coming due at the rope, say).
    if (!flash && S.notice) {
      flash = { text: S.notice };
      run.clearNotice();
    }
    if (flash) {
      const f = flash;
      el.append(modal(f.error ? 'Not now' : null, h('p', {}, f.text), [['OK', () => { flash = null; rerender(); }]]));
    }
    return el;
  },
};

/** The drinks menu for the console bar. */
export function drinkMenu(run, rerender) {
  const S = run.state;
  if (!S?.drinks.length) return [{ label: 'No drinks', run: () => {} }];
  return S.drinks.map((id, i) => ({
    label: `${DRINK_BY_ID[id].name}: ${DRINK_BY_ID[id].text}`,
    run: () => {
      try {
        flash = { text: run.drink(i) };
      } catch (e) {
        flash = { text: e.message, error: true };
      }
      rerender();
    },
  }));
}
