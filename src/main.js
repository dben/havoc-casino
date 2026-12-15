// Entry point: the scaled game frame, bottom console bar, screen router and corruption switch.
// The three tables play for real in free play (M1). The other screens are layout previews
// until the run arrives in M2 (docs/12-roadmap.md).
import './themes/stage-0.css';
import './themes/stage-1.css';
import './themes/stage-5.css';
import './ui/styles/base.css';
import './ui/styles/slots.css';

import { h } from './ui/dom.js';
import { createRng } from './core/rng.js';
import { setStage, getStage } from './assets/assets.js';
import { generateSucker } from './content/suckers.js';
import { formatMoney } from './core/money.js';
import { createFreePlay } from './play/freeplay.js';
import { loadSettings } from './ui/settings.js';

import title from './ui/screens/title.js';
import shrine from './ui/screens/shrine.js';
import floor from './ui/screens/floor.js';
import blackjack from './ui/screens/blackjack.js';
import roulette from './ui/screens/roulette.js';
import slots from './ui/screens/slots.js';
import bar from './ui/screens/bar.js';
import office from './ui/screens/office.js';
import freeplay from './ui/screens/freeplay.js';

const SCREENS = Object.fromEntries([title, shrine, floor, blackjack, roulette, slots, bar, office, freeplay].map((s) => [s.id, s]));
// Screens that use the free play bankroll in the console bar.
const FREE_PLAY = new Set(['freeplay', 'blackjack', 'roulette', 'slots']);

// Logical frame: an 800×600 safe area that widens up to MAX_W on wide windows,
// plus the console bar. The whole frame scales to fit the browser.
const MIN_W = 800;
const MAX_W = 1120;
const SCREEN_H = 600;
const BAR_H = 32;
const FRAME_H = SCREEN_H + BAR_H;

const app = document.getElementById('app');
const seed = 'PREVIEW-1998';
const sucker = generateSucker(createRng(seed).stream('sucker'));
const fp = createFreePlay();
const settings = loadSettings();

function currentId() {
  const id = location.hash.slice(1);
  return SCREENS[id] ? id : 'title';
}

const go = (id) => {
  location.hash = id;
};

function menu(label, items) {
  const el = h('div', { class: 'menu' },
    h('button', { class: 'menu-label btn bevel-out' }, label),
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

function consoleBar(screen, stage) {
  return h('div', { class: 'console bevel-out' },
    menu('Night', [
      { label: 'Free Play', run: () => go('freeplay') },
      { label: 'New Night (preview)', run: () => go('shrine') },
      { label: 'Title Screen', run: () => go('title') }]),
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
      { label: 'Blunder warnings', checked: settings.blunders, run: () => { settings.blunders = !settings.blunders; settings.save(); refreshConsole(); } },
      '-',
      { label: 'Corruption: Opening Night (0)', checked: stage === 0, run: () => setCorruption(0) },
      { label: 'Corruption: Renovations (1)', checked: stage === 1, run: () => setCorruption(1) },
      { label: 'Corruption: Hell Itself (5, preview)', checked: stage === 5, run: () => setCorruption(5) }]),
    menu('Help', [{ label: 'About Havoc Casino', run: () => alert('Havoc Casino — layout preview. See docs/ for the design.') }]),
    FREE_PLAY.has(screen.id)
      ? h('div', { class: 'console-plate bevel-in', title: 'Free play bankroll' },
        h('b', {}, 'Free Play'),
        h('span', {}, formatMoney(fp.bankroll())),
        fp.state.run.heat ? h('span', { class: 'small' }, `Heat ${fp.state.run.heat}`) : null)
      : h('div', { class: 'console-plate bevel-in' },
        h('b', {}, sucker.name),
        h('span', {}, formatMoney(10000))),
    h('div', { class: 'grow' }),
    h('div', { class: 'console-where' }, screen.title),
    h('div', { class: 'console-clock bevel-in' }, '8:18 PM'),
  );
}

let frame;
let consoleEl;
let current;

function refreshConsole() {
  if (!frame || !current) return;
  const next = consoleBar(current, getStage());
  consoleEl.replaceWith(next);
  consoleEl = next;
}

function render() {
  const screen = SCREENS[currentId()];
  current = screen;
  // Preview screens reseed each render, so they always show the same sample deal.
  const rng = createRng(`${seed}:${screen.id}`);
  const stage = getStage();

  consoleEl = consoleBar(screen, stage);
  frame = h('div', { class: 'frame' },
    screen.render({ rng, sucker, go, stage, fp, settings, refresh: refreshConsole }),
    consoleEl);
  app.replaceChildren(frame);
  fit();
}

function fit() {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const scale = Math.min(vh / FRAME_H, vw / MIN_W);
  const width = Math.max(MIN_W, Math.min(MAX_W, Math.floor(vw / scale)));
  frame.style.width = `${width}px`;
  frame.style.height = `${FRAME_H}px`;
  frame.style.transform = `scale(${scale})`;
}

window.addEventListener('resize', fit);
window.addEventListener('hashchange', render);

const params = new URLSearchParams(location.search);
setCorruption(Number(params.get('stage') ?? 0));
