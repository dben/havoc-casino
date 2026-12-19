// Balance simulator runners (docs/11-tech-architecture.md, "Balance simulator").
// Each runner uses the real engines and the bot policies, and returns plain numbers.

import { createRng } from '../../src/core/rng.js';
import * as bj from '../../src/games/blackjack/engine.js';
import * as rl from '../../src/games/roulette/engine.js';
import * as sl from '../../src/games/slots/engine.js';
import * as ib from '../../src/games/inbetween/engine.js';
import * as sm from '../../src/games/settemezzo/engine.js';
import * as tc from '../../src/games/threecard/engine.js';
import * as pk from '../../src/games/poker/engine.js';
import * as cr from '../../src/games/craps/engine.js';
import { policies as bjBots, wantsToSit } from '../../src/games/blackjack/policies.js';
import { policies as rlBots } from '../../src/games/roulette/policies.js';
import { policies as slBots, readBank } from '../../src/games/slots/policies.js';
import { policies as ibBots, solve as solveInBetween } from '../../src/games/inbetween/policies.js';
import { policies as smBots } from '../../src/games/settemezzo/policies.js';
import { policies as tcBots, startChance as tcStart } from '../../src/games/threecard/policies.js';
import { policies as pkBots } from '../../src/games/poker/policies.js';
import { policies as crBots, bestLoad } from '../../src/games/craps/policies.js';
import { createWheel, MAGNET_WEIGHT } from '../../src/games/roulette/wheel.js';
import { buildStrip, createReels } from '../../src/games/slots/reels.js';
import { busFor, itemsFor } from '../../src/content/items/index.js';
import { MOODS, walkOutChance, walkRules, walkChance, walkChoice, pairOdds } from '../../src/run/walkout.js';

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

/**
 * Slot banks (docs/18-slot-banks.md): played return of each setting with its meter, and of a
 * whole bank sat at by cabinet 0 against the meter read. Skilled pulls, minimum bets.
 * `pulls` per session; every session starts a fresh meter in its setting's range.
 */
export function slotsBank(sessions, { bank, pulls = 20, seed = 'sim' } = {}) {
  const rng = createRng(`${seed}:bank`);
  const env = { rng };
  const stream = rng.stream('bot');
  const minimum = 25;
  const play = (machine, setting) => {
    const set = bank.settings[setting];
    const [lo, hi] = set.meter;
    const meter = (lo + stream.int(hi - lo + 1)) * minimum;
    const s = sl.createSession({ bankroll: BIG, minimum, machine, rounds: pulls, minRounds: Infinity, payScale: set.pays, meter, meterReset: lo * minimum }, env);
    let jackpots = 0;
    while (!sl.isOver(s)) for (const e of sl.apply(s, slBots.skilled(s, sl.legalActions(s), stream), env)) if (e.type === 'jackpot') jackpots += e.amount;
    return { action: s.action, net: s.net, jackpots, meter };
  };
  const bySetting = {};
  for (const setting of Object.keys(bank.settings)) {
    let action = 0; let net = 0; let jp = 0;
    for (let i = 0; i < sessions; i++) {
      const r = play(stream.pick(['standard', 'luckySevens', 'fruitStand']), setting);
      action += r.action; net += r.net; jp += r.jackpots;
    }
    bySetting[setting] = { rtp: 1 + net / action, meterShare: jp / action };
  }
  // Whole banks: cabinet 0 (a blind pick) against the read.
  const byMix = {};
  for (const [name, mix] of Object.entries(bank.mix)) {
    const keys = Object.keys(bank.settings);
    const tally = { blind: [0, 0], read: [0, 0], readHard: 0 };
    for (let i = 0; i < sessions; i++) {
      const order = stream.shuffle(['luckySevens', 'fruitStand', 'standard']);
      const cabs = Array.from({ length: bank.size }, (_, k) => {
        const setting = keys[stream.weighted(keys.map((x) => mix[x]))];
        const [lo, hi] = bank.settings[setting].meter;
        return { machine: order[k % 3], setting, meter: (lo + stream.int(hi - lo + 1)) * minimum };
      });
      const pick = readBank(cabs, minimum, mix, bank.settings);
      for (const [key, c] of [['blind', cabs[0]], ['read', cabs[pick]]]) {
        const set = bank.settings[c.setting];
        const s = sl.createSession({ bankroll: BIG, minimum, machine: c.machine, rounds: pulls, minRounds: Infinity, payScale: set.pays, meter: c.meter, meterReset: set.meter[0] * minimum }, env);
        while (!sl.isOver(s)) sl.apply(s, slBots.skilled(s, sl.legalActions(s), stream), env);
        tally[key][0] += s.action; tally[key][1] += s.net;
      }
      if (cabs[pick].setting === 'hard') tally.readHard++;
    }
    byMix[name] = { blind: 1 + tally.blind[1] / tally.blind[0], read: 1 + tally.read[1] / tally.read[0], readHard: tally.readHard / sessions };
  }
  return { bySetting, byMix };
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

// ---------- Three Card Poker (Carmine) ----------

export function threeCard(bot, games, { rules = {}, seed = 'sim' } = {}) {
  const rng = createRng(`${seed}:tc:${bot}:${JSON.stringify(rules)}`);
  const env = { rng };
  const stream = rng.stream('bot');
  let won = 0;
  let lost = 0;
  for (let i = 0; i < games; i++) {
    const s = tc.createSession({ bankroll: 100000, rules }, env);
    while (!tc.isOver(s)) tc.apply(s, tcBots[bot](s, tc.legalActions(s), stream), env);
    if (s.won) won++;
    lost += s.lost / 100000;
  }
  return { games, winRate: won / games, cashLost: lost / games };
}

export const threeCardSolver = (rules = {}) => tcStart({ ...tc.DEFAULT_RULES, ...rules });

// ---------- Walk Out ----------

/**
 * Sal's Walk Out per mood: In-Between at the door, no money on it. Random and Casual play their
 * In-Between policies; Skilled plays the Walk Out solver on fresh-deck odds, Expert on the
 * cards left in Sal's deck (the Count Book). `peeks` gives each attempt that many Peeks.
 */
export function walkOut(bot, attempts, { seed = 'sim', peeks = 0 } = {}) {
  const env = { rng: createRng(`${seed}:walkout:${bot}:${peeks}`) };
  const stream = env.rng.stream('policy');
  return MOODS.map((mood) => {
    let out = 0;
    for (let i = 0; i < attempts; i++) {
      const s = ib.createSession({ bankroll: 0, rules: walkRules(mood), peeks }, env);
      while (!ib.isOver(s)) {
        let a;
        if (bot === 'skilled' || bot === 'expert') {
          const counted = bot === 'expert' || s.peeked;
          const o = counted ? { between: ib.callChance(s), outside: ib.callChance(s, true) } : pairOdds(s.pair);
          a = { type: walkChoice(mood.wins - s.wins, mood.losses - s.losses, s.passesLeft, s.peeksLeft, o.between, o.outside, !s.peeked).type };
        } else a = ibBots[bot](s, ib.legalActions(s).filter((x) => x.type !== 'peek'), stream);
        ib.apply(s, a, env);
      }
      if (s.won) out++;
    }
    return { mood: mood.name, wins: mood.wins, losses: mood.losses, passes: mood.passes, success: out / attempts, solver: walkChance({ ...mood, peeks }) };
  });
}

export { MOODS, walkOutChance };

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

// ---------- Three Card Poker (floor) ----------

/**
 * Floor poker: return per Ante over `sessions` ten-hand sessions at a $100 minimum, flat
 * minimum Antes. `items`: owned entries ({ id }), set up and hooked as at a run table.
 * Returns { perAnte, perWagered, pairPlus (share of hands with Pair Plus on), folds }.
 */
export function pokerEdge(bot, sessions, { items = [], seed = 'sim' } = {}) {
  const rng = createRng(`${seed}:poker:${bot}:${items.map((e) => e.id).join(',')}`);
  const stream = rng.stream('bot');
  const hooks = busFor(items, 'poker');
  const table = { game: 'poker', minimum: MIN, maximum: MIN * 50, markers: 0 };
  const env = { rng, hooks, run: { act: 1, heat: 0 }, table };
  let net = 0; let action = 0; let hands = 0; let pp = 0; let folds = 0;
  for (let i = 0; i < sessions; i++) {
    const cfg = { bankroll: BIG, minimum: MIN, maximum: MIN * 50, rounds: 10, minRounds: 10, rules: {}, shoeCards: [], charges: {} };
    for (const it of itemsFor(items, 'poker')) it.setup?.(cfg, it);
    const s = pk.createSession(cfg);
    hooks.fire('session:start', { session: s, run: env.run, table, rng, note: () => {} });
    while (!pk.isOver(s)) {
      const before = s.roundsPlayed;
      do {
        const legal = pk.legalActions(s);
        let a = pkBots[bot](s, legal, stream);
        if (a.type === 'bet') a = { ...a, amount: MIN, pairPlus: a.pairPlus ? MIN : 0 };
        const ev = pk.apply(s, a, env);
        for (const e of ev) if (e.type === 'settle') { if (e.pairPlus) pp++; if (e.result === 'fold') folds++; }
      } while (s.roundsPlayed === before && !pk.isOver(s));
      hands++;
    }
    net += s.net;
    action += s.action;
  }
  return { perAnte: net / hands / MIN, perWagered: net / action, pairPlus: pp / hands, folds: folds / hands };
}

// ---------- Craps ----------

/**
 * Craps: `sessions` shooter turns at a $100 minimum, minimum line bets (Odds on top for
 * Skilled and Expert). `items`: owned entries ({ id, params? }), set up and hooked as at a run
 * table. Bots pick a Shaved Die's face with bestLoad.
 * Returns { perSession, perRoll (net in minimums), perWagered, rolls (per session), heat (per session), ahead }.
 */
export function crapsEdge(bot, sessions, { items = [], seed = 'sim' } = {}) {
  const rng = createRng(`${seed}:craps:${bot}:${items.map((e) => e.id).join(',')}`);
  const stream = rng.stream('bot');
  const hooks = busFor(items, 'craps');
  const table = { game: 'craps', minimum: MIN, maximum: MIN * 50, markers: 0 };
  const run = { act: 1, heat: 0 };
  const env = { rng, hooks, run, table };
  let net = 0; let action = 0; let rolls = 0; let ahead = 0;
  for (let i = 0; i < sessions; i++) {
    const cfg = { bankroll: BIG, minimum: MIN, maximum: MIN * 50, rules: {}, charges: {} };
    for (const it of itemsFor(items, 'craps')) it.setup?.(cfg, it);
    const s = cr.createSession(cfg);
    hooks.fire('session:start', { session: s, run, table, rng, note: () => {} });
    if (bot !== 'random' && s.rules.load.length) cr.apply(s, { type: 'load', face: bestLoad(s) }, env);
    while (!cr.isOver(s)) cr.apply(s, crBots[bot](s, cr.legalActions(s), stream), env);
    net += s.net;
    action += s.action;
    rolls += s.roundsPlayed;
    if (s.net > 0) ahead++;
  }
  return { perSession: net / sessions / MIN, perRoll: net / rolls / MIN, perWagered: net / action, rolls: rolls / sessions, heat: run.heat / sessions, ahead: ahead / sessions };
}
