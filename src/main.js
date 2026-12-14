// Entry point: window chrome, menu bar, screen router, corruption stage switch.
// Screens are layout previews for now; game logic arrives in M0–M2 (docs/12-roadmap.md).
import './themes/stage-0.css';
import './themes/stage-1.css';
import './themes/stage-5.css';
import './ui/styles/base.css';

import { h } from './ui/dom.js';
import { createRng } from './core/rng.js';
import { setStage, getStage } from './assets/assets.js';
import { generateSucker } from './content/suckers.js';

import title from './ui/screens/title.js';
import shrine from './ui/screens/shrine.js';
import floor from './ui/screens/floor.js';
import blackjack from './ui/screens/blackjack.js';
import roulette from './ui/screens/roulette.js';
import slots from './ui/screens/slots.js';
import bar from './ui/screens/bar.js';
import office from './ui/screens/office.js';

const SCREENS = Object.fromEntries([title, shrine, floor, blackjack, roulette, slots, bar, office].map((s) => [s.id, s]));
const W = 806;
const H = 650;

const app = document.getElementById('app');
const seed = 'PREVIEW-1998';
const sucker = generateSucker(createRng(seed).stream('sucker'));

function currentId() {
  const id = location.hash.slice(1);
  return SCREENS[id] ? id : 'title';
}

const go = (id) => {
  location.hash = id;
};

function menu(label, items) {
  const el = h('div', { class: 'menu' },
    h('div', { class: 'menu-label' }, label),
    h('div', { class: 'menu-items bevel-out' },
      items.map((it) => (it === '-' ? h('div', { class: 'menu-sep' })
        : h('div', { class: `menu-item ${it.checked ? 'checked' : ''}`, onclick: () => { closeMenus(); it.run(); } }, it.label)))),
  );
  el.firstChild.addEventListener('click', (e) => {
    e.stopPropagation();
    const open = el.classList.contains('open');
    closeMenus();
    if (!open) el.classList.add('open');
  });
  return el;
}

function closeMenus() {
  document.querySelectorAll('.menu.open').forEach((m) => m.classList.remove('open'));
}
document.addEventListener('click', closeMenus);

function setCorruption(stage) {
  setStage(stage);
  document.documentElement.dataset.stage = String(stage);
  render();
}

function render() {
  const screen = SCREENS[currentId()];
  // Each render reseeds, so a screen always shows the same sample deal.
  const rng = createRng(`${seed}:${screen.id}`);
  const stage = getStage();

  const win = h('div', { class: 'window bevel-out' },
    h('div', { class: 'titlebar' },
      h('div', { class: 'icon' }),
      h('div', { class: 'title' }, `Havoc Casino — ${screen.title}`),
      h('button', { class: 'tb-btn bevel-out' }, '_'),
      h('button', { class: 'tb-btn bevel-out' }, '□'),
      h('button', { class: 'tb-btn bevel-out' }, '×')),
    h('div', { class: 'menubar' },
      menu('Night', [{ label: 'New Night', run: () => go('shrine') }, { label: 'Title Screen', run: () => go('title') }]),
      menu('Tables', [
        { label: 'Blackjack', run: () => go('blackjack') },
        { label: 'Roulette', run: () => go('roulette') },
        { label: 'Slots', run: () => go('slots') }]),
      menu('Places', [
        { label: 'The Shrine', run: () => go('shrine') },
        { label: 'The Main Floor', run: () => go('floor') },
        { label: "Stan's Bar", run: () => go('bar') },
        { label: 'The Back Office', run: () => go('office') }]),
      menu('Options', [
        { label: 'Corruption: Opening Night (0)', checked: stage === 0, run: () => setCorruption(0) },
        { label: 'Corruption: Renovations (1)', checked: stage === 1, run: () => setCorruption(1) },
        { label: 'Corruption: Hell Itself (5, preview)', checked: stage === 5, run: () => setCorruption(5) }]),
      menu('Help', [{ label: 'About Havoc Casino', run: () => alert('Havoc Casino — layout preview. See docs/ for the design.') }])),
    screen.render({ rng, sucker, go, stage }),
  );

  app.replaceChildren(win);
  fit(win);
}

function fit(win) {
  const scale = Math.min(window.innerWidth / W, window.innerHeight / H) * 0.98;
  win.style.transform = `scale(${Math.max(0.3, scale)})`;
}

window.addEventListener('resize', () => fit(document.querySelector('.window')));
window.addEventListener('hashchange', render);

const params = new URLSearchParams(location.search);
setCorruption(Number(params.get('stage') ?? 0));
