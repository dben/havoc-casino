// The character scene overlay: a dialogue box along the bottom of the screen with the
// speaker's portrait, one page at a time. Click, Enter or Space for the next page; Skip
// ends it early. Content lives in src/content/scenes.js.
import { h } from './dom.js';
import { portraitImage } from './portrait.js';
import { SPEAKERS, pageView } from '../content/scenes.js';
import { sfx } from './sound.js';

/**
 * @param scene   a scene from src/content/scenes.js
 * @param ctx     sceneContext(S, where)
 * @param onDone  called once, when the last page is dismissed or Skip is pressed
 */
export function sceneOverlay(scene, ctx, onDone) {
  let page = 0;
  let finished = false;
  const cast = SPEAKERS[scene.cast];
  const portraitBox = h('div', { class: 'scene-portrait' });
  const name = h('div', { class: 'scene-name' });
  const text = h('div', { class: 'scene-text' });
  const count = h('span', { class: 'scene-count small' });
  const next = h('button', { class: 'btn bevel-out scene-next' }, 'Next ▸');
  const skip = h('button', { class: 'btn bevel-out tiny scene-skip' }, 'Skip');
  const box = h('div', { class: 'scene-box panel bevel-out', role: 'dialog', 'aria-modal': 'true', 'aria-label': scene.title, tabindex: '-1' },
    portraitBox,
    h('div', { class: 'col grow scene-body' },
      name, text,
      h('div', { class: 'row scene-controls' }, count, h('span', { class: 'grow' }), skip, next)));
  const root = h('div', { class: 'scene-back' }, box);

  function finish() {
    if (finished) return;
    finished = true;
    document.removeEventListener('keydown', onKey, true);
    onDone();
  }

  function show() {
    const view = pageView(scene.pages[page], ctx);
    const who = view.speaker;
    // Narration keeps the scene's cast member in view, dimmed.
    const face = who ?? cast;
    portraitBox.replaceChildren(face ? portraitImage(face.portrait, face.name, { width: '120px', height: '120px' }) : '');
    portraitBox.classList.toggle('narration', !who);
    name.textContent = who ? who.name : '';
    name.hidden = !who;
    text.textContent = view.text;
    text.classList.toggle('narration', !who);
    text.classList.remove('scene-in');
    void text.offsetWidth; // restart the fade
    text.classList.add('scene-in');
    count.textContent = `${page + 1} / ${scene.pages.length}`;
    next.textContent = page === scene.pages.length - 1 ? 'Continue' : 'Next ▸';
  }

  function advance() {
    if (finished) return;
    sfx('page');
    if (page >= scene.pages.length - 1) return finish();
    page++;
    show();
    return undefined;
  }

  function onKey(e) {
    if (!root.isConnected) return document.removeEventListener('keydown', onKey, true);
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); if (e.target === skip) finish(); else advance(); }
    if (e.key === 'Escape') { e.preventDefault(); finish(); }
    return undefined;
  }

  root.addEventListener('click', (e) => {
    e.stopPropagation();
    if (e.target === skip) return finish();
    advance();
    return undefined;
  });
  document.addEventListener('keydown', onKey, true);
  show();
  requestAnimationFrame(() => box.focus?.());
  return root;
}
