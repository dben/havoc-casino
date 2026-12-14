// Balance simulator runners (docs/11-tech-architecture.md, "Balance simulator").
// Each runner uses the real engines and the bot policies, and returns plain numbers.

import { createRng } from '../../src/core/rng.js';
import * as bj from '../../src/games/blackjack/engine.js';
import * as rl from '../../src/games/roulette/engine.js';
import * as sl from '../../src/games/slots/engine.js';
import * as ib from '../../src/games/inbetween/engine.js';
import { policies as bjBots } from '../../src/games/blackjack/policies.js';
import { policies as rlBots } from '../../src/games/roulette/policies.js';
import { policies as slBots } from '../../src/games/slots/policies.js';
import { policies as ibBots, solve as solveInBetween } from '../../src/games/inbetween/policies.js';
import { createWheel, MAGNET_WEIGHT } from '../../src/games/roulette/wheel.js';
import { buildStrip, createReels } from '../../src/games/slots/reels.js';
import { MOODS, walkOutChance, createWalkOut, record } from '../../src/run/walkout.js';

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
 * One Walk Out round per game, as the docs define it: one blackjack hand (pushes replay),
 * one roulette spin on a single bet (won if it pays), one slot pull (won if it returns the bet).
 */
function walkOutGames(bot, seed) {
  const rng = createRng(`${seed}:wo:${bot}`);
  const env = { rng };
  const stream = rng.stream('bot');
  const bjs = bj.createSession({ bankroll: BIG, minimum: MIN, rounds: Infinity, minRounds: Infinity }, env);
  const rls = rl.createSession({ bankroll: BIG, minimum: MIN, rounds: Infinity, minRounds: Infinity });
  const sls = sl.createSession({ bankroll: BIG, minimum: 25, minRounds: Infinity, rounds: Infinity }, env);
  return {
    blackjack() {
      for (;;) {
        const before = bjs.net;
        // Walk Out hands are always the table minimum; the bot only plays the hand.
        bj.apply(bjs, { type: 'bet', amount: MIN }, env);
        while (bjs.phase !== 'bet') bj.apply(bjs, bjBots[bot](bjs, bj.legalActions(bjs), stream), env);
        const d = bjs.net - before;
        if (d !== 0) return d > 0;
      }
    },
    roulette() {
      const a = rlBots[bot](rls, rl.legalActions(rls), stream);
      const bets = a.type === 'spin' ? [a.bets[0]] : [{ id: 'red', amount: MIN }];
      const before = rls.net;
      rl.apply(rls, { type: 'spin', bets }, env);
      return rls.net - before > 0;
    },
    slots() {
      const before = sls.net;
      do sl.apply(sls, slBots[bot](sls, sl.legalActions(sls), stream), env);
      while (sls.phase === 'adjust');
      // Free spins awarded on a Walk Out pull don't extend the round.
      sls.freeSpins = 0;
      return sls.net - before >= 0;
    },
  };
}

/** Per-round win chance of each game for a bot. */
export function walkOutRoundOdds(bot, rounds, seed = 'sim') {
  const games = walkOutGames(bot, seed);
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
export function walkOut(bot, attempts, odds, seed = 'sim') {
  const games = walkOutGames(bot, `${seed}:play`);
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

export { MOODS, walkOutChance };
