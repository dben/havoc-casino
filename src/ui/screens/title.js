import { h } from '../dom.js';
import { btn, modal, money } from '../widgets.js';
import { asset } from '../../assets/assets.js';
import { configureSound, sfx } from '../sound.js';

export default {
  id: 'title',
  title: 'Welcome',
  render({ go, run, newNight, settings, rerender }) {
    const root = h('div', { class: 'screen', style: { backgroundImage: `url(${asset('bg.exterior')})` } });
    const S = run.state;
    const inProgress = run.active();

    function confirmNew() {
      if (!inProgress) return newNight();
      root.append(modal('Start a new night?', h('p', {}, `${S.sucker.name}'s night is still in progress (${money(run.netWorth())}). Starting over abandons it.`),
        [['Keep playing', () => go('run')], ['Abandon it', () => newNight()]]));
      return undefined;
    }

    function toggle(label, key, title) {
      return h('label', { class: 'row small', title },
        h('input', { type: 'checkbox', checked: !!settings[key], onchange: (e) => {
          settings[key] = e.target.checked;
          settings.save();
          configureSound(settings);
          if (key === 'sound' && settings.sound) sfx('chip');
          rerender?.();
        } }), label);
    }

    root.append(
      h('div', { class: 'safe' },
        h('div', { class: 'abs center', style: { left: 0, right: 0, top: '30px' } },
          h('div', { class: 'neon-logo' }, 'HAVOC CASINO'),
          h('div', { class: 'neon-sub' }, 'One crazy night to win your house back')),
        h('div', { class: 'abs panel bevel-out col', style: { left: '300px', top: '350px', width: '200px' } },
          btn('Continue', { class: 'wide', disabled: !inProgress, title: inProgress ? `${S.sucker.name}, ${money(run.netWorth())}` : null, onclick: () => go('run') }),
          btn('New Night', { class: 'wide', onclick: confirmNew }),
          btn('Free Play', { class: 'wide', onclick: () => go('freeplay') }),
          h('div', { class: 'row', style: { gap: '4px' } },
            btn('Black Book', { class: 'grow', onclick: () => go('book') }),
            btn('Collection', { class: 'grow', onclick: () => go('collection') })),
          S?.ending ? btn('Last Night\'s Result', { class: 'wide', onclick: () => go('run') }) : null,
          settings ? h('div', { class: 'col title-options' },
            toggle('Replay character scenes', 'replayScenes', 'Play each character\'s introduction again the first time you meet them each night'),
            toggle('Sound effects', 'sound')) : null)),
      h('div', { class: 'abs small', style: { right: '8px', bottom: '6px', color: '#fff', textShadow: '1px 1px 0 #000' } },
        'v0.3.0 — Full night'));
    return root;
  },
};
