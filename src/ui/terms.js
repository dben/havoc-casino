// Shared description renderer. Game terms in item text, drinks, offers, encounters and
// dialogue get their own look (see styles/terms.css) and a hover or focus tooltip.
//
//   describe(text)        text → an array of strings and term <span>s, for h(...) children
//   installTermTips()     once at startup: the floating tooltip for every .term on the page
//
// Strings used as `title` attributes stay plain; only rendered text goes through describe().

import { h } from './dom.js';

/**
 * Each term: what it matches, a short title and a few lines of detail.
 * Order matters: earlier patterns win where two could match the same text.
 */
export const TERMS = {
  mult: {
    match: /[+×]\d+(?:\.\d+)?\s?Mult\b|\bMult\b/,
    title: 'Mult',
    lines: [
      'Multiplies what a win pays.',
      '+Mult adds to it (it starts at 1).',
      '×Mult multiplies the whole thing.',
      'Win = (payout + any extra $) × Mult',
    ],
  },
  heat: {
    match: /[+−-]?\d+\s?Heat\b|\bHeat\s?[+−-]?\d+\b|\bHeat\b/,
    title: 'Heat',
    lines: [
      'How closely security is watching you.',
      'Up: cheats, Cheat items, big wins. Down: 2 for each stop you move, drinks, the Bar, the Booth.',
      '25 Watched: Cheat items can fizzle',
      '50 Backed Off: table max halved',
      '75 Marked: security stops you at Encounters',
      '100: off to the Back Office',
    ],
  },
  shoe: {
    match: /\bShoe Cards?\b|\b[Ss]hoe\b/,
    title: 'The shoe',
    lines: [
      'The box a blackjack dealer deals from.',
      'Shoe Cards are extra cards you add to it. They have a gold frame, and their effect works on the hand they land in.',
    ],
  },
  chip: {
    match: /\bChips?\b/,
    title: 'Chips',
    lines: [
      'Special roulette chips, a few per session.',
      'Pick one from the rack and put it on a bet. Its effect works on that bet for one spin.',
    ],
  },
  nudge: {
    match: /\bNudges?\b/,
    title: 'Nudge',
    lines: [
      'After a pull, move one reel up or down a stop before you collect.',
      'Each Nudge is one use per session.',
    ],
  },
  hold: {
    match: /\bHolds?\b/,
    title: 'Hold',
    lines: [
      'Lock reels so they stay put on your next pull.',
      'Each Hold is one use per session.',
    ],
  },
  marker: {
    match: /\b[Mm]arkers?\b/,
    title: 'Markers',
    lines: [
      'Money you owe Gaetano.',
      '+25% interest (vig) at the start of each act.',
      'Owe more than your credit line then, and Carmine comes to collect.',
      'Repay at the Booth or the Cage. All due at dawn.',
    ],
  },
  vig: {
    match: /\d+%\s?vig\b|\b[Vv]ig\b/,
    title: 'Vig',
    lines: [
      'Gaetano\'s interest on markers.',
      '+25% of what you owe, added when each new act starts.',
      'A marker taken at the Velvet Rope skips its first one.',
    ],
  },
  cheat: {
    match: /\bCheats?\b/,
    title: 'Cheat',
    lines: [
      'Anything the casino would throw you out for.',
      'Cheats add Heat. From 25 Heat, Cheat items can fizzle, and cheating can get you caught.',
      'Caught: no winnings, comps or bounty from that table, and Carmine wants a word.',
    ],
  },
  move: {
    match: /\bMoves?\b/,
    title: 'Move',
    lines: [
      'A blackjack trick, like Peek or Burn.',
      'A few uses per session. Tune-Up at the Bar adds more.',
    ],
  },
  control: {
    match: /\bControls?\b/,
    title: 'Control',
    lines: [
      'A slot machine trick, like Nudge, Hold or Parts Bin.',
      'A few uses per session. Tune-Up at the Bar adds more.',
    ],
  },
};

const KEYS = Object.keys(TERMS);
const PATTERN = new RegExp(KEYS.map((k) => `(${TERMS[k].match.source})`).join('|'), 'g');

/** The styled span for one matched term. */
export function term(key, text = TERMS[key].title) {
  return h('span', { class: `term term-${key}`, 'data-term': key, tabindex: '0' }, text);
}

/** Split a string into parts: { text } for plain runs, { text, key } for terms. */
export function splitTerms(text) {
  const out = [];
  let last = 0;
  for (const m of text.matchAll(PATTERN)) {
    const key = KEYS[m.slice(1).findIndex((g) => g !== undefined)];
    if (m.index > last) out.push({ text: text.slice(last, m.index) });
    out.push({ text: m[0], key });
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push({ text: text.slice(last) });
  return out;
}

/** Split text into plain strings and term spans. Non-strings (nodes, null) pass through. */
export function describe(text) {
  if (text == null || text === false) return [];
  if (Array.isArray(text)) return text.flatMap(describe);
  if (typeof text !== 'string') return [text];
  return splitTerms(text).map((p) => (p.key ? term(p.key, p.text) : p.text));
}

// ---------- The tooltip ----------

let tip = null;
let anchor = null;

function show(el) {
  const t = TERMS[el.dataset.term];
  if (!t) return;
  if (!tip) {
    tip = h('div', { class: 'term-tip', id: 'term-tip', role: 'tooltip' });
    document.body.append(tip);
  }
  anchor = el;
  tip.className = `term-tip term-tip-${el.dataset.term}`;
  tip.replaceChildren(h('div', { class: 'term-tip-title' }, term(el.dataset.term)), ...t.lines.map((l) => h('div', {}, l)));
  tip.firstChild.firstChild.removeAttribute('tabindex');
  tip.style.display = 'block';
  el.setAttribute('aria-describedby', 'term-tip');
  const r = el.getBoundingClientRect();
  const w = tip.offsetWidth;
  const ht = tip.offsetHeight;
  const left = Math.max(6, Math.min(window.innerWidth - w - 6, r.left + r.width / 2 - w / 2));
  const above = r.top - ht - 8;
  tip.style.left = `${left}px`;
  tip.style.top = `${above >= 6 ? above : r.bottom + 8}px`;
}

function hide() {
  if (anchor) anchor.removeAttribute('aria-describedby');
  anchor = null;
  if (tip) tip.style.display = 'none';
}

let installed = false;
/** Hover or focus a .term to see what it means. Safe to call more than once. */
export function installTermTips(root = document) {
  if (installed) return;
  installed = true;
  const termOf = (e) => (e.target instanceof Element ? e.target.closest('.term[data-term]') : null);
  root.addEventListener('pointerover', (e) => {
    const el = termOf(e);
    if (el && el !== anchor) show(el);
    else if (!el && anchor) hide();
  });
  root.addEventListener('focusin', (e) => { const el = termOf(e); if (el) show(el); });
  root.addEventListener('focusout', (e) => { if (termOf(e) === anchor) hide(); });
  root.addEventListener('pointerdown', (e) => { if (!termOf(e)) hide(); });
  root.addEventListener('keydown', (e) => { if (e.key === 'Escape') hide(); });
  // A redraw can remove the term under the pointer without a pointerout.
  root.addEventListener('click', () => { if (anchor && !anchor.isConnected) hide(); }, true);
}
