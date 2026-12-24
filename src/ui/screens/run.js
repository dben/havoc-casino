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
import poker from './poker.js';
import craps from './craps.js';
import { shrine, offer, actEnd, dawn, door, ending, secret } from '../run/start.js';
import { floor } from '../run/map.js';
import { reward, encounter, bar, shop, booth, cage } from '../run/nodes.js';
import { office, walkout, stand } from '../run/office.js';
import { nodeName, tutorialTip } from '../run/common.js';
import { ACT_NAMES, ACT_BG } from '../../run/economy.js';
import { markTutorialDone, loadProfile } from '../../meta/profile.js';
import { SCENE_BY_ID, sceneFor, sceneContext } from '../../content/scenes.js';
import { sceneOverlay } from '../scene.js';

const TABLES = { blackjack, roulette, slots, poker, craps, settemezzo };
const VIEWS = { shrine, offer, map: floor, reward, encounter, bar, shop, booth, cage, office, walkout, stand, actEnd, dawn, door, secret };
const SCENE_BG = { shrine: 'bg.shrine', offer: 'bg.shrine', booth: 'bg.highlimit', bar: 'bg.bar', office: 'bg.office', walkout: 'bg.walkout' };

const TITLES = {
  shrine: 'The Shrine of San Gaetano', offer: "Gaetano's Offer", reward: 'Comps',
  encounter: 'Encounter', bar: "Stan's Bar", shop: 'The Gift Shop', booth: "Gaetano's Booth", cage: 'The Cage',
  office: 'The Back Office', walkout: "Sal's Walk Out", actEnd: 'The Velvet Rope', stand: 'The Velvet Rope', dawn: 'Dawn', door: 'The Door',
  end: 'The End of the Night', secret: 'One More Game',
};

// A message to show over the next render (a drink's effect, or why an action failed).
let flash = null;

export function runTitle(run) {
  const S = run.state;
  if (!S) return 'The Havoc';
  if (S.screen === 'table' && S.node?.type === 'secret') return "Gaetano's Table";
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
    // A scene gets the location's artwork and its dialogue, before the interactive view is built.
    const seen = new Set(ctx.settings?.replayScenes ? [] : loadProfile().scenes);
    const scene = sceneFor(S, seen, S.scenesShown ?? []);
    if (scene) {
      const background = SCENE_BG[S.screen] ?? ACT_BG[S.run.act] ?? 'bg.lobby';
      return h('div', { class: 'screen', style: { backgroundImage: `url(${asset(background)})` } },
        sceneOverlay(SCENE_BY_ID[scene.id], sceneContext(S, S.screen), () => {
          run.markScene(scene.key, scene.id);
          rerender();
        }));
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
        el = h('div', { class: 'screen', style: { backgroundImage: `url(${asset(ACT_BG[S.run.act] ?? 'bg.lobby')})` } },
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
