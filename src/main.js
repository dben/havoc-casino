// Entry point: the scaled game frame, bottom console bar, screen router and corruption switch.
// Two modes: free play (any table, any items) and a night (the run, src/run/run.js), which
// lives on the 'run' screen and saves after every action.
import './themes/stage-0.css';
import './themes/stage-1.css';
import './themes/stage-2.css';
import './themes/stage-3.css';
import './themes/stage-4.css';
import './themes/stage-5.css';
import './ui/styles/base.css';
import './ui/styles/blackjack.css';
import './ui/styles/slots.css';
import './ui/styles/craps.css';
import './ui/styles/run.css';
import './ui/styles/terms.css';

import { h } from './ui/dom.js';
import { setStage, getStage } from './assets/assets.js';
import { balance } from './ui/cashMotion.js';
import { formatMoney } from './core/money.js';
import { createFreePlay } from './play/freeplay.js';
import { createRun } from './run/run.js';
import { clockLabel, heatState } from './run/economy.js';
import { loadProfile, corruptionStage, CORRUPTION_STAGES } from './meta/profile.js';
import { loadSettings } from './ui/settings.js';
import { installTermTips } from './ui/terms.js';
import { configureSound } from './ui/sound.js';

import title from './ui/screens/title.js';
import blackjack from './ui/screens/blackjack.js';
import poker from './ui/screens/poker.js';
import craps from './ui/screens/craps.js';
import roulette from './ui/screens/roulette.js';
import slots from './ui/screens/slots.js';
import freeplay from './ui/screens/freeplay.js';
import runScreen, { runTitle, drinkMenu } from './ui/screens/run.js';
import book from './ui/screens/book.js';
import collection from './ui/screens/collection.js';

const SCREENS = Object.fromEntries([title, blackjack, roulette, slots, poker, craps, freeplay, runScreen, book, collection].map((s) => [s.id, s]));
// Screens that use the free play bankroll in the console bar.
const FREE_PLAY = new Set(['freeplay', 'blackjack', 'roulette', 'slots', 'poker', 'craps']);

// Logical frame: an 800×600 safe area that widens up to MAX_W on wide windows,
// plus the console bar. The whole frame scales to fit the browser.
const MIN_W = 800;
const MAX_W = 1120;
const SCREEN_H = 600;
const BAR_H = 32;
const FRAME_H = SCREEN_H + BAR_H;

const app = document.getElementById('app');
const fp = createFreePlay();
const run = createRun();
const settings = loadSettings();
configureSound(settings);
installTermTips();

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

// The casino's look follows the profile's corruption (docs/10-gaetano-and-story.md), unless
// Options or ?stage= picked a stage to preview.
let previewStage = null;

function applyStage(stage) {
  if (stage === getStage() && document.documentElement.dataset.stage === String(stage)) return;
  setStage(stage);
  document.documentElement.dataset.stage = String(stage);
}

function setCorruption(stage) {
  previewStage = stage;
  render();
}

/** Start a fresh night (Frankie's tutorial the first time). The title screen asks first if one is in progress. */
function newNight({ tutorial = !loadProfile().tutorialDone } = {}) {
  if (tutorial) run.startTutorial();
  else run.start();
  if (location.hash === '#run') render();
  else go('run');
}

function plate(screen) {
  if (screen.id === 'run' && run.state) {
    const S = run.state;
    return h('div', { class: 'console-plate bevel-in', title: `${S.sucker.name}, ${S.sucker.job}` },
      h('b', {}, S.sucker.name),
      h('span', {}, balance(run.cash()), S.markers ? ` (owes ${formatMoney(S.markers)})` : '',
        ` · Heat ${S.run.heat}${S.run.heat >= 25 ? ` (${heatState(S.run.heat).name})` : ''}`));
  }
  if (FREE_PLAY.has(screen.id)) {
    return h('div', { class: 'console-plate bevel-in', title: 'Free play bankroll' },
      h('b', {}, 'Free Play'),
      h('span', {}, balance(fp.bankroll()), fp.state.run.heat ? ` · Heat ${fp.state.run.heat}` : ''));
  }
  return h('div', { class: 'console-plate bevel-in' }, h('b', {}, 'Havoc Casino'));
}

function consoleBar(screen, stage) {
  const inRun = screen.id === 'run' && run.state;
  return h('div', { class: 'console bevel-out' },
    menu('Night', [
      { label: 'New Night', run: () => (run.active() ? go('title') : newNight()) },
      { label: 'Continue Night', run: () => go('run') },
      { label: 'Tutorial (Frankie\'s Night)', run: () => newNight({ tutorial: true }) },
      { label: 'Free Play', run: () => go('freeplay') },
      '-',
      { label: 'The Black Book', run: () => go('book') },
      { label: 'Collection', run: () => go('collection') },
      '-',
      { label: 'Title Screen', run: () => go('title') }]),
    inRun ? menu('Drinks', drinkMenu(run, render)) : menu('Tables', [
      { label: 'Blackjack', run: () => go('blackjack') },
      { label: 'Roulette', run: () => go('roulette') },
      { label: 'Slots', run: () => go('slots') },
      { label: 'Three Card Poker', run: () => go('poker') },
      { label: 'Craps', run: () => go('craps') }]),
    menu('Options', [
      { label: 'Blunder warnings', checked: settings.blunders, run: () => { settings.blunders = !settings.blunders; settings.save(); refreshConsole(); } },
      { label: 'Sound effects', checked: settings.sound, run: () => { settings.sound = !settings.sound; settings.save(); configureSound(settings); refreshConsole(); } },
      { label: 'Replay character scenes', checked: settings.replayScenes, run: () => { settings.replayScenes = !settings.replayScenes; settings.save(); refreshConsole(); } },
      '-',
      { label: 'Corruption: follow your nights', checked: previewStage === null, run: () => setCorruption(null) },
      ...CORRUPTION_STAGES.map(({ stage, name }) => ({
        label: `Corruption: ${name} (${stage})`,
        checked: previewStage === stage,
        run: () => setCorruption(stage),
      }))]),
    menu('Help', [{ label: 'About Havoc Casino', run: () => alert('Havoc Casino — full night build. See docs/ for the design.') }]),
    plate(screen),
    h('div', { class: 'grow' }),
    h('div', { class: 'console-where' }, screen.id === 'run' ? runTitle(run) : screen.title),
    inRun ? h('div', { class: 'console-clock bevel-in' }, clockLabel(Math.max(-15, run.state.clock))) : null,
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
  applyStage(previewStage ?? corruptionStage(loadProfile().corruption).stage);
  const stage = getStage();

  consoleEl = consoleBar(screen, stage);
  frame = h('div', { class: 'frame' },
    screen.render({ go, stage, fp, run, settings, refresh: refreshConsole, rerender: render, newNight }),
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
const queryStage = params.has('stage') && params.get('stage').trim() !== '' ? Number(params.get('stage')) : null;
setCorruption(CORRUPTION_STAGES.some(({ stage }) => stage === queryStage) ? queryStage : null);
