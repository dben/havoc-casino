// Item audit: what each item adds on its own, and how often a loadout a player could
// really hold turns into a runaway. Run with `npm run sim -- --game audit` (opt-in).
//
// Every number is net per table session, in $100 table minimums (slots too), against the same sessions
// played with no items (same seeds). Sessions are a regular Act 1 table: $100 minimum
// (slots $25 a pull), a $10,000 bankroll, the run's session lengths, Skilled bots. Items
// are set up and hooked as at a run table. Run-level items (comps, Heat, markers, map,
// shops) show 0 here by design: they pay off between tables.

import { createRng } from '../../src/core/rng.js';
import { ENGINES, SESSION, LIMITED, CHARM_SLOTS, ACTIVE_SLOTS } from '../../src/run/economy.js';
import { ITEMS, appliesTo, busFor, itemsFor } from '../../src/content/items/index.js';
import { policies as bjBots } from '../../src/games/blackjack/policies.js';
import { policies as rlBots } from '../../src/games/roulette/policies.js';
import { policies as slBots } from '../../src/games/slots/policies.js';
import { policies as pkBots } from '../../src/games/poker/policies.js';
import { policies as crBots, bestLoad } from '../../src/games/craps/policies.js';

const BOTS = { blackjack: bjBots, roulette: rlBots, slots: slBots, poker: pkBots, craps: crBots };
export const AUDIT_GAMES = Object.keys(BOTS);
const MIN = 100;
const BANKROLL = 10_000;
const RARITY_WEIGHT = { common: 50, uncommon: 30, rare: 15, legendary: 5 };

const minimumFor = (game) => (game === 'slots' ? MIN / 4 : MIN);

function baseConfig(game) {
  const caps = SESSION[game];
  const cfg = { bankroll: BANKROLL, minimum: minimumFor(game), maximum: MIN * 50, rounds: caps.rounds, minRounds: caps.minRounds };
  if (game === 'blackjack' || game === 'poker') Object.assign(cfg, { rules: {}, shoeCards: [], charges: {} });
  if (game === 'roulette') Object.assign(cfg, { rules: {}, chips: {} });
  if (game === 'slots') Object.assign(cfg, { machine: 'standard', extraLines: [], stripAdds: {}, middleAdds: {}, nudges: 0, holds: 0 });
  if (game === 'craps') Object.assign(cfg, { rules: {}, charges: {} });
  return cfg;
}

/** Play `sessions` sessions of `game` with these owned entries. Returns { net, action } per session. */
export function sessions(game, owned, count, seed = 'audit') {
  let net = 0;
  let action = 0;
  const bot = BOTS[game].skilled;
  for (let i = 0; i < count; i++) {
    const rng = createRng(`${seed}:${game}:${i}`);
    const stream = rng.stream('bot');
    const entries = owned.map((e) => ({ ...e, state: {} }));
    const env = { rng, hooks: busFor(entries, game), run: { act: 1, heat: 0 }, table: { game, minimum: minimumFor(game), markers: 0 } };
    const cfg = baseConfig(game);
    for (const it of itemsFor(entries, game)) it.setup?.(cfg, it);
    const engine = ENGINES[game];
    const s = engine.createSession(cfg, env);
    env.hooks.fire('session:start', { session: s, run: env.run, table: env.table, rng, note: () => {} });
    if (game === 'craps' && s.rules.load.length) engine.apply(s, { type: 'load', face: bestLoad(s) }, env);
    for (let guard = 0; !engine.isOver(s) && guard < 400; guard++) {
      const legal = engine.legalActions(s).filter((a) => a.type !== 'colorUp');
      if (!legal.length) break;
      let a = bot(s, legal, stream, { unit: s.minimum });
      if (game === 'blackjack' && a.type === 'bet') a = { type: 'bet', amount: s.minimum };
      engine.apply(s, a, env);
    }
    engine.clearTable?.(s);
    net += s.net;
    action += s.action;
  }
  // In table minimums ($100) for every game, slots included, so games compare.
  return { net: net / count / MIN, action: action / count / MIN };
}

/** Does an item act at a table (hooks or setup), rather than between tables? */
const atTable = (it) => !!it.setup || Object.keys(it.hooks ?? {}).some((k) => !k.startsWith('run:'));

/** Items that can be owned for a game, split into the game's own and any-game charms. */
export function poolFor(game) {
  const open = ITEMS.filter((it) => !it.tags.includes('stan') && appliesTo(it, game) && game !== 'settemezzo');
  return {
    own: open.filter((it) => it.game !== 'any'),
    any: open.filter((it) => it.game === 'any' && it.family === 'charm' && atTable(it)),
    runLevel: open.filter((it) => it.game === 'any' && !atTable(it)),
  };
}

const entryFor = (it, stream) => ({ id: it.id, params: it.params ? { ...it.params, ...(it.params.pocket !== undefined ? { pocket: stream.pick([0, '00', ...Array.from({ length: 36 }, (_, k) => k + 1)]) } : {}) } : undefined });

function weightedPick(stream, list, taken) {
  const left = list.filter((it) => !taken.has(it.id));
  if (!left.length) return null;
  return left[stream.weighted(left.map((it) => RARITY_WEIGHT[it.rarity] ?? 10))];
}

/** A loadout a player could hold: 2–5 of the game's items (at most ACTIVE_SLOTS active ones) and 1–CHARM_SLOTS charms. */
function randomLoadout(game, pool, stream) {
  const taken = new Set();
  const out = [];
  const nOwn = 2 + stream.int(4);
  let active = 0;
  for (let k = 0; k < nOwn * 3 && out.length < nOwn; k++) {
    const it = weightedPick(stream, pool.own, taken);
    if (!it) break;
    taken.add(it.id);
    if (LIMITED.has(it.family) && active >= ACTIVE_SLOTS) continue;
    if (LIMITED.has(it.family)) active++;
    out.push(entryFor(it, stream));
  }
  const nAny = 1 + stream.int(CHARM_SLOTS);
  for (let k = 0; k < nAny; k++) {
    const it = weightedPick(stream, pool.any, taken);
    if (!it) break;
    taken.add(it.id);
    out.push(entryFor(it, stream));
  }
  return out;
}

const quantile = (xs, q) => {
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(q * s.length))];
};

/**
 * The audit for one game. Returns { base, singles, loadouts, lift }.
 *   singles   [{ id, name, rarity, added, perDollar }] per session, sorted
 *   loadouts  { n, quantiles, over: { 1, 2, 4 }, top: [{ added, ids }] }
 *   lift      items over-represented in the top 5% of loadouts: [{ id, share, base }]
 */
export function auditGame(game, { singleSessions = 3000, loadouts = 150, loadoutSessions = 1200, seed = 'audit' } = {}) {
  const pool = poolFor(game);
  const base = sessions(game, [], singleSessions, seed);
  const singles = [];
  const stream = createRng(`${seed}:loadouts:${game}`).stream('pick');
  for (const it of [...pool.own, ...pool.any]) {
    const r = sessions(game, [entryFor(it, stream)], singleSessions, seed);
    singles.push({ id: it.id, name: it.name, rarity: it.rarity, mine: it.game !== 'any', added: r.net - base.net, perDollar: (r.net - base.net) / r.action });
  }
  singles.sort((a, b) => b.added - a.added);

  const baseL = sessions(game, [], loadoutSessions, seed);
  const runs = [];
  for (let i = 0; i < loadouts; i++) {
    const owned = randomLoadout(game, pool, stream);
    const r = sessions(game, owned, loadoutSessions, seed);
    runs.push({ added: r.net - baseL.net, ids: owned.map((e) => e.id) });
  }
  const adds = runs.map((r) => r.added);
  runs.sort((a, b) => b.added - a.added);
  const top = runs.slice(0, Math.max(1, Math.round(runs.length * 0.05)));
  const freq = (list) => {
    const m = new Map();
    for (const r of list) for (const id of r.ids) m.set(id, (m.get(id) ?? 0) + 1);
    return m;
  };
  const all = freq(runs);
  const best = freq(top);
  const lift = [...best].map(([id, n]) => ({ id, share: n / top.length, base: all.get(id) / runs.length }))
    .filter((x) => x.share >= 0.4 && x.share > 2 * x.base).sort((a, b) => b.share / b.base - a.share / a.base);
  return {
    base: base.net,
    singles,
    loadouts: {
      n: runs.length,
      quantiles: [0.1, 0.5, 0.9, 0.99].map((q) => quantile(adds, q)),
      over: Object.fromEntries([1, 2, 4].map((t) => [t, adds.filter((x) => x >= t).length / adds.length])),
      top: runs.slice(0, 5),
    },
    lift,
  };
}
