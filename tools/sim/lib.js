// Balance simulator runners (docs/11-tech-architecture.md, "Balance simulator").
// Each runner uses the real engines and the bot policies, and returns plain numbers.

import { createRng } from '../../src/core/rng.js';
import * as bj from '../../src/games/blackjack/engine.js';
import * as rl from '../../src/games/roulette/engine.js';
import * as sl from '../../src/games/slots/engine.js';
import * as ib from '../../src/games/inbetween/engine.js';
import * as sm from '../../src/games/settemezzo/engine.js';
import { policies as bjBots, wantsToSit } from '../../src/games/blackjack/policies.js';
import { policies as rlBots } from '../../src/games/roulette/policies.js';
import { policies as slBots } from '../../src/games/slots/policies.js';
import { policies as ibBots, solve as solveInBetween } from '../../src/games/inbetween/policies.js';
import { policies as smBots } from '../../src/games/settemezzo/policies.js';
import { createWheel, MAGNET_WEIGHT } from '../../src/games/roulette/wheel.js';
import { buildStrip, createReels } from '../../src/games/slots/reels.js';
import { busFor } from '../../src/content/items/index.js';
import { MOODS, walkOutChance, createWalkOut, record, judgeRound, ROUND_RULES, STRICT_RULES } from '../../src/run/walkout.js';

export const BOTS = ['random', 'casual', 'skilled', 'expert'];
const BIG = 1e12;
const MIN = 100;

/** Play one engine round (until the session is back at its betting phase). */
function playRound(engine, bot, s, env, stream) {
  do {
    engine.apply(s, bot(s, engine.legalActions(s), stream), env);
  } while (s.phase !== 'bet' && s.phase !== 'decide' && !engine.isOver(s));
}

const stats = (xs) => {
  const n = xs.length;
  const mean = xs.reduce((a, b) => a + b, 0) / n;
  const sd = Math.sqrt(xs.reduce((a, b) => a + (b - mean) ** 2, 0) / Math.max(1, n - 1));
  return { mean, sd, se: sd / Math.sqrt(n) };
};

// ---------- Blackjack ----------

/** House edge per bot over an endless 6-deck shoe. */
export function blackjackEdge(bot, rounds, seed = 'sim') {
  const rng = createRng(`${seed}:bj:${bot}`);
  const env = { rng };
  const s = bj.createSession({ bankroll: BIG, minimum: MIN, rounds: Infinity, minRounds: Infinity }, env);
  const stream = rng.stream('bot');
  let sumSq = 0;
  for (let i = 0; i < rounds; i++) {
    const before = s.net;
    playRound(bj, bjBots[bot], s, env, stream);
    sumSq += ((s.net - before) / MIN) ** 2;
  }
  const perHand = s.net / rounds / MIN;
  const sd = Math.sqrt(sumSq / rounds - perHand ** 2);
  return { rounds, edgePerHand: -perHand, edgePerAction: -s.net / s.action, betSize: s.action / rounds / MIN, se: sd / Math.sqrt(rounds) };
}

/** Real sessions: 8 hands at a $100 table with $10,000. */
export function blackjackSessions(bot, sessions, seed = 'sim') {
  const rng = createRng(`${seed}:bjs:${bot}`);
  const env = { rng };
  const stream = rng.stream('bot');
  const nets = [];
  for (let i = 0; i < sessions; i++) {
    const s = bj.createSession({ bankroll: 10000, minimum: MIN, minRounds: Infinity }, env);
    while (!bj.isOver(s)) playRound(bj, bjBots[bot], s, env, stream);
    nets.push(s.net);
  }
  return { sessions, ...stats(nets), profitable: nets.filter((n) => n > 0).length / sessions };
}

/**
 * The pit shoe across a night: each table visit is an 8-hand session; between
 * visits other players are dealt `burn` cards. `route`: the bot may skip a visit
 * when the count is bad (the table is still there; the shoe keeps moving).
 * Measures money per opportunity, so skipping counts as a $0 visit.
 */
export function blackjackPit(bot, visits, { shoe = 'pit', burn = 40, route = false, penetration = 0.75, decks = 6, seed = 'sim' } = {}) {
  const rng = createRng(`${seed}:pit:${bot}:${shoe}:${route}:${burn}:${penetration}${decks === 6 ? '' : `:${decks}`}`);
  const env = { rng };
  const stream = rng.stream('bot');
  const rules = { ...bj.DEFAULT_RULES, penetration, decks };
  let pit = bj.createPitShoe(env, rules);
  let net = 0;
  let action = 0;
  let played = 0;
  let hands = 0;
  for (let i = 0; i < visits; i++) {
    if (shoe === 'pit') bj.burnCards(pit, burn, env);
    if (route && !wantsToSit(bot, pit)) continue;
    const s = bj.createSession({ bankroll: 10000, minimum: MIN, rules, shoe: shoe === 'pit' ? pit : null }, env);
    while (!bj.isOver(s)) playRound(bj, bjBots[bot], s, env, stream);
    if (shoe === 'pit') pit = bj.takeShoe(s);
    net += s.net;
    action += s.action;
    hands += s.roundsPlayed;
    played++;
  }
  return { visits, played: played / visits, netPerVisit: net / visits, edgePerAction: -net / action, handsPerSession: hands / Math.max(1, played) };
}

// ---------- Roulette ----------

/** Edge per bot. `magnets`: { pocket: level } rigs the wheel. */
export function rouletteEdge(bot, spins, { magnets = {}, laPartage = false, seed = 'sim' } = {}) {
  const rng = createRng(`${seed}:rl:${bot}:${JSON.stringify(magnets)}`);
  const env = { rng };
  const wheel = createWheel();
  for (const [pocket, level] of Object.entries(magnets)) {
    const key = pocket === '00' ? '00' : Number(pocket);
    wheel.find((p) => p.pocket === key).weight += MAGNET_WEIGHT * level;
  }
  const s = rl.createSession({ bankroll: BIG, minimum: MIN, maximum: MIN * 50, rounds: Infinity, minRounds: Infinity, wheel, rules: { laPartage } });
  const stream = rng.stream('bot');
  for (let i = 0; i < spins; i++) rl.apply(s, rlBots[bot](s, rl.legalActions(s), stream), env);
  return { spins, edgePerAction: -s.net / s.action, betSize: s.action / spins / MIN };
}

// ---------- Slots ----------

/** Exact RTP for a grid and machine (enumerates every stop for up to 5 reels). */
export function slotsExact(reels, rows, machine = 'standard', seed = 'sim') {
  const m = sl.MACHINES[machine];
  const strips = createReels(createRng(`${seed}:machine`).stream('machine'), reels, buildStrip(m.counts));
  return sl.exactRtp(strips, rows, sl.defaultLines(reels, rows), sl.machinePaytable(m));
}

/** Played RTP per bot. `nudges`/`holds` give the rig's per-session charges. */
export function slotsPlay(bot, sessions, { reels = 3, rows = 3, nudges = 0, holds = 0, seed = 'sim' } = {}) {
  const rng = createRng(`${seed}:sl:${bot}:${reels}x${rows}:${nudges}:${holds}`);
  const env = { rng };
  const stream = rng.stream('bot');
  let action = 0;
  let net = 0;
  // One machine for the whole run, like a bank of identical cabinets (RTP doesn't depend on strip order).
  const strips = createReels(rng.stream('machine'), reels, buildStrip(sl.MACHINES.standard.counts));
  for (let i = 0; i < sessions; i++) {
    const s = sl.createSession({ bankroll: BIG, minimum: 25, reels, rows, nudges, holds, minRounds: Infinity, strips }, env);
    while (!sl.isOver(s)) sl.apply(s, slBots[bot](s, sl.legalActions(s), stream), env);
    action += s.action;
    net += s.net;
  }
  return { sessions, rtp: 1 + net / action };
}

// ---------- In-Between ----------

export function inBetween(bot, games, { rules = {}, seed = 'sim' } = {}) {
  const rng = createRng(`${seed}:ib:${bot}:${JSON.stringify(rules)}`);
  const env = { rng };
  const stream = rng.stream('bot');
  let won = 0;
  let lost = 0;
  for (let i = 0; i < games; i++) {
    const s = ib.createSession({ bankroll: 100000, rules }, env);
    while (!ib.isOver(s)) ib.apply(s, ibBots[bot](s, ib.legalActions(s), stream), env);
    if (s.won) won++;
    lost += s.lost / 100000;
  }
  return { games, winRate: won / games, cashLost: lost / games };
}

export const inBetweenOptimal = (rules = {}) => {
  const r = { ...ib.DEFAULT_RULES, ...rules };
  return solveInBetween(r).V(0, 0, r.passes);
};

// ---------- Walk Out ----------

/**
 * One Walk Out round per game, judged by the round rules in src/run/walkout.js:
 * one blackjack hand, one roulette spin on a single bet, one slot pull. Replays loop.
 */
function walkOutGames(bot, seed, rules, sample = 'odds') {
  const rng = createRng(`${seed}:wo:${sample}:${bot}`);
  const env = { rng };
  const stream = rng.stream('bot');
  const bjs = bj.createSession({ bankroll: BIG, minimum: MIN, rounds: Infinity, minRounds: Infinity }, env);
  const rls = rl.createSession({ bankroll: BIG, minimum: MIN, rounds: Infinity, minRounds: Infinity });
  // Every bot plays the same machine: a machine's hit rate depends on its symbol order.
  const strips = createReels(createRng(`${seed}:wo-machine`).stream('machine'), 3, buildStrip(sl.MACHINES.standard.counts));
  const sls = sl.createSession({ bankroll: BIG, minimum: 25, minRounds: Infinity, rounds: Infinity, strips }, env);
  const until = (fn) => {
    for (;;) {
      const r = fn();
      if (r !== 'replay') return r === 'win';
    }
  };
  return {
    blackjack: () => until(() => {
      // Walk Out hands are always the table minimum; the bot only plays the hand.
      const events = bj.apply(bjs, { type: 'bet', amount: MIN }, env);
      while (bjs.phase !== 'bet') events.push(...bj.apply(bjs, bjBots[bot](bjs, bj.legalActions(bjs), stream), env));
      return judgeRound('blackjack', events, rules);
    }),
    roulette: () => until(() => {
      const a = rlBots[bot](rls, rl.legalActions(rls), stream);
      const bets = a.type === 'spin' ? [a.bets[0]] : [{ id: 'red', amount: MIN }];
      return judgeRound('roulette', rl.apply(rls, { type: 'spin', bets }, env), rules);
    }),
    slots: () => until(() => {
      const events = [];
      do events.push(...sl.apply(sls, slBots[bot](sls, sl.legalActions(sls), stream), env));
      while (sls.phase === 'adjust');
      // Free spins awarded on a Walk Out pull don't extend the round.
      sls.freeSpins = 0;
      return judgeRound('slots', events, rules);
    }),
  };
}

/** Per-round win chance of each game for a bot. */
export function walkOutRoundOdds(bot, rounds, { seed = 'sim', rules = ROUND_RULES } = {}) {
  const games = walkOutGames(bot, seed, rules);
  const out = {};
  for (const [name, play] of Object.entries(games)) {
    let w = 0;
    for (let i = 0; i < rounds; i++) if (play()) w++;
    out[name] = w / rounds;
  }
  return out;
}

/**
 * Walk Out success per mood. Random picks a game at random each round, Casual always
 * plays roulette, Skilled and Expert play the game with the best odds for them.
 */
export function walkOut(bot, attempts, odds, { seed = 'sim', rules = ROUND_RULES } = {}) {
  const games = walkOutGames(bot, seed, rules, 'play');
  const pick = createRng(`${seed}:wo-pick:${bot}`).stream('pick');
  const names = Object.keys(games);
  const best = names.reduce((a, b) => (odds[b] > odds[a] ? b : a));
  const choose = () => (bot === 'random' ? pick.pick(names) : bot === 'casual' ? 'roulette' : best);
  return MOODS.map((mood) => {
    let out = 0;
    for (let i = 0; i < attempts; i++) {
      const w = createWalkOut(mood);
      while (w.phase === 'play') record(w, games[choose()]() ? 'win' : 'loss');
      if (w.result === 'out') out++;
    }
    const p = bot === 'random' ? names.reduce((a, n) => a + odds[n], 0) / names.length : odds[choose()];
    return { mood: mood.name, wins: mood.wins, losses: mood.losses, success: out / attempts, formula: walkOutChance(p, mood.wins, mood.losses) };
  });
}

export { MOODS, walkOutChance, ROUND_RULES, STRICT_RULES };

// ---------- Items ----------

const ITEM_TABLES = { blackjack: 100, roulette: 100, slots: 25 };

/**
 * What owning some items adds, in points of return per $ wagered. Plays the same
 * rounds (same seed) with and without the items at a fixed bet of `units` × the
 * table minimum: Skilled decisions at blackjack, Red at roulette, plain pulls at slots.
 * `items` are owned entries ({ id, params? }), or a list of hook-bearing defs via `defs`.
 */
export function itemValue(game, items, { units = 1, rounds = 20000, seed = 'sim', act = 1 } = {}) {
  const minimum = ITEM_TABLES[game];
  const play = (owned) => {
    const rng = createRng(`${seed}:item:${game}:${units}`);
    const env = { rng, hooks: owned ? busFor(owned.map((it) => ({ ...it, state: {} })), game) : null, run: { act, heat: 0 }, table: { game, minimum } };
    const stream = rng.stream('bot');
    if (game === 'blackjack') {
      const s = bj.createSession({ bankroll: BIG, minimum, maximum: minimum * 50, rounds: Infinity, minRounds: Infinity }, env);
      for (let i = 0; i < rounds; i++) {
        bj.apply(s, { type: 'bet', amount: minimum * units }, env);
        while (s.phase !== 'bet') bj.apply(s, bjBots.skilled(s, bj.legalActions(s), stream), env);
      }
      return { net: s.net, action: s.action };
    }
    if (game === 'roulette') {
      const s = rl.createSession({ bankroll: BIG, minimum, maximum: minimum * 50, rounds: Infinity, minRounds: Infinity });
      for (let i = 0; i < rounds; i++) rl.apply(s, { type: 'spin', bets: [{ id: 'red', amount: minimum * units }] }, env);
      return { net: s.net, action: s.action };
    }
    const strips = createReels(rng.stream('machine'), 3, buildStrip(sl.MACHINES.standard.counts));
    const s = sl.createSession({ bankroll: BIG, minimum, rounds: Infinity, minRounds: Infinity, strips }, env);
    for (let i = 0; i < rounds; i++) sl.apply(s, { type: 'pull', lineBet: s.unit * units }, env);
    return { net: s.net, action: s.action };
  };
  const base = play(null);
  const rigged = play(items);
  return { base: 1 + base.net / base.action, rigged: 1 + rigged.net / rigged.action, added: (rigged.net - base.net) / rigged.action };
}

// ---------- Sette e Mezzo ----------

/**
 * Gaetano's table: return per $ wagered (bots bet the minimum; Random bets at random), and the chance to finish
 * an 8-hand boss session ahead (what beats him). `peek`: cheats on, for the Expert.
 */
export function setteEMezzo(bot, sessions, { rules = {}, peek = false, hands = 8, seed = 'sim' } = {}) {
  const rng = createRng(`${seed}:settemezzo:${bot}:${JSON.stringify(rules)}:${peek}`);
  const stream = rng.stream('bot');
  let net = 0; let action = 0; let ahead = 0; let even = 0;
  for (let i = 0; i < sessions; i++) {
    const s = sm.createSession({ bankroll: BIG, minimum: MIN, maximum: BIG, rounds: hands, minRounds: hands, rules });
    s.cheats = peek;
    while (!sm.isOver(s)) playRound(sm, smBots[bot], s, { rng }, stream);
    net += s.net;
    action += s.action;
    if (s.net > 0) ahead++; else if (s.net === 0) even++;
  }
  return { edge: net / action, ahead: ahead / sessions, even: even / sessions };
}
