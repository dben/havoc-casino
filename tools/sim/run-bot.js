// Whole-run bot (docs/11-tech-architecture.md, "Balance simulator"). Plays a full
// three-act night through the same run API the screens use, so it doubles as a
// smoke test of every node. No DOM, no storage.
//
// Styles:
//   random   Random table play and bets, random map and rewards, scrams half the time it can
//   casual   Casual table play, flat minimum bets, wanders the map at random, never scrams
//   skilled  Basic strategy / Skilled bots, bets ~5% of bankroll, prefers tables, scrams when it can
//   bold     Skilled play, bets ~15% of bankroll
//   expert   Expert bots (counting, best nudges), bets ~5% of bankroll, cheats at up to 12% catch risk, scrams when it can

import { handValue } from '../../src/games/blackjack/cards.js';
import { trueCount } from '../../src/games/blackjack/engine.js';
import { createRng } from '../../src/core/rng.js';
import { createRun } from '../../src/run/run.js';
import { ENGINES, CROUPIER, BANK, BOOTH } from '../../src/run/economy.js';
import { policies as bjBots } from '../../src/games/blackjack/policies.js';
import { policies as rlBots, readCroupier } from '../../src/games/roulette/policies.js';
import { policies as slBots, readBank } from '../../src/games/slots/policies.js';
import { policies as ibBots } from '../../src/games/inbetween/policies.js';
import { policies as tcBots } from '../../src/games/threecard/policies.js';
import { legalActions as tcLegal } from '../../src/games/threecard/engine.js';
import { policies as smBots } from '../../src/games/settemezzo/policies.js';
import { policies as pkBots } from '../../src/games/poker/policies.js';
import { policies as crBots, bestLoad } from '../../src/games/craps/policies.js';
import { ENCOUNTER_BY_ID } from '../../src/content/encounters.js';
import { ITEM_BY_ID } from '../../src/content/items/index.js';
import { walkChoice } from '../../src/run/walkout.js';
import { QUIRK_BY_ID } from '../../src/content/quirks.js';
import { isTierUp, rollGames } from '../../src/run/map.js';
import { buildById } from '../../src/content/builds.js';

const RARITY_SCORE = { common: 2, uncommon: 4, rare: 6, legendary: 8 };

/**
 * How much a careful player wants an item: rarity, any-game charms over single-game
 * items, games it already plays, and a dislike of Cheat items (Heat).
 */
function itemScore(run, id, st = {}) {
  const def = ITEM_BY_ID[id];
  if (!def) return 0;
  // Only a counter has a use for the Count Book.
  if (id === 'count_book') return st.bot === 'expert' ? 8 : 0;
  let v = RARITY_SCORE[def.rarity] ?? 2;
  if (def.game === 'any') v += 2;
  else v += Math.min(2, run.state.items.filter((e) => ITEM_BY_ID[e.id]?.game === def.game).length * 0.5);
  if (def.tags.includes('cheat')) v -= 2;
  return v;
}

/** Pick a reward like a careful player: the best-scoring option, replacing the weakest owned item if full. */
function carefulPick(run, options, st) {
  const S = run.state;
  let best = null;
  options.forEach((o, i) => {
    const id = typeof o === 'string' ? o : o.kind === 'item' ? o.id : null;
    let score;
    let replace;
    if (!id) score = (o.amount / Math.max(1, S.bankroll)) * 40; // cash matters more when you're short
    else {
      score = itemScore(run, id, st);
      const clash = run.slotClash(id);
      if (clash) {
        const weakest = clash.reduce((a, b) => (itemScore(run, S.items[a].id, st) <= itemScore(run, S.items[b].id, st) ? a : b));
        score -= itemScore(run, S.items[weakest].id, st) + 1;
        replace = weakest;
      }
    }
    if (!best || score > best.score) best = { i, score, replace };
  });
  if (!best || best.score <= 0) return { pick: null };
  return { pick: best.i, replace: best.replace };
}

// The Expert counts only cards it has seen: without the Count Book, the pit shoe's
// count from before it sat down (other players' hands) is unknown, so it starts from zero.
const seen = new WeakMap();
function counted(s, book) {
  let k = seen.get(s);
  if (!k) seen.set(s, (k = { base: book ? 0 : s.count.running, shuffles: s.count.shuffles }));
  if (k.shuffles !== s.count.shuffles) Object.assign(k, { base: 0, shuffles: s.count.shuffles });
  return { ...s, count: { ...s.count, running: s.count.running - k.base } };
}

// Use only visible cards and symbols. Leave the regular policies alone for other kits.
function buildMove(s, legal) {
  if (s.game === 'blackjack' && s.marked && legal.some(a => a.type === 'hit')) {
    const card = ENGINES.blackjack.markedNext(s);
    if (!card) return null;
    const cards = s.hands[s.active].cards;
    const next = handValue([...cards, card]).total;
    if (next > 21 || (next <= handValue(cards).total && next >= 17)) return { type: 'stand' };
    if (next >= 19 && legal.some(a => a.type === 'double')) return { type: 'double' };
    return { type: 'hit' };
  }
  if (s.game !== 'slots' || !s.charges.swap) return null;
  if (!s.bin) return legal.find(a => a.type === 'stash');
  if (s.phase !== 'adjust') return null;
  const pays = grid => ENGINES.slots.evaluateGrid(grid, s.lines, s.paytable).pays;
  let best = pays(s.grid), pick = null;
  for (const option of legal) {
    if (option.type !== 'swap') continue;
    const grid = s.grid.map(row => row.slice());
    grid[option.row][s.bin.reel] = s.bin.sym;
    const score = pays(grid);
    if (score > best) {
      best = score;
      pick = option;
    }
  }
  return pick;
}

// Decide from public table information only. Save some Heat for later tables.
function tableAction(run, s, legal, stream, st) {
  const expert = st.bot === 'expert';
  if (s.game === 'blackjack') {
    if (expert) s = counted(s, run.owns('count_book'));
    // Past the session's hands: only the Expert stays, and only on a hot shoe.
    if (ENGINES.blackjack.extraHand(s)) {
      const stay = expert && trueCount(s) >= (st.stayAt ?? 2) && run.state.run.heat < (st.heatBudget ?? 60);
      if (!stay) return { type: 'colorUp' };
    }
  }
  // Careful styles read the catch chance on the button and pass on risky cheats.
  const can = (type) => run.ctl.canCheat(type) && (!st.careful || run.ctl.catchChance(type) <= (st.maxCatch ?? 0.05));
  // Heat each style is willing to carry before it stops cheating (the cheater style spends it all).
  const budget = st.heatBudget ?? (expert ? 74 : st.careful ? 48 : 25);
  const risk = run.state.run.heat < budget;
  // At a croupier's table the Expert reads the board for the croupier's habit.
  if (expert && st.reads !== false && s.game === 'roulette' && s.board?.length && s.phase === 'bet') s = { ...s, read: readCroupier(s, CROUPIER) };
  if (s.phase === 'review') {
    const { pocket } = s.pendingSpin;
    const covers = (p) => s.lastBets.some((b) => ENGINES.roulette.BET_BY_ID[b.id].numbers.includes(p));
    const outs = ENGINES.roulette.wheelNeighbors(s, pocket, 2).filter(covers);
    return { type: risk && can('bump') && !covers(pocket) && outs.length ? 'bump' : 'keep' };
  }
  // Free Peek charges are always allowed; paid cheats need room under the Heat ceiling.
  const allowed = (a) => !['kick', 'sleight', 'peek'].includes(a.type) || (a.type === 'peek' && s.charges.peek > 0) || can(a.type);
  const choices = legal.filter(allowed);
  // While a bump can rescue a losing even-money spin, the expert raises the stake.
  const protectedSpin = expert && risk && s.game === 'roulette' && !s.bumped && can('bump');
  // Craps bots bet in units: a line bet sized so line plus full Odds is the style's share.
  const opts = s.game === 'craps' ? { unit: crapsUnit(s, st.share) } : undefined;
  if (s.game === 'craps' && st.bot !== 'random' && choices.some((a) => a.type === 'load')) {
    const face = bestLoad(s);
    if (face && face !== s.rules.load[0].face) return { type: 'load', face };
  }
  const action = sized(s.game, s, BOTS[s.game][st.bot](s, choices, stream, opts), protectedSpin ? 0.20 : st.share, st);
  if (risk && action.type === 'spin' && !s.bumped && can('bump')) action.review = true;
  if (risk && expert && run.state.run.heat < (st.heatBudget ?? 32)) {
    if (s.game === 'blackjack' && choices.some((a) => a.type === 'sleight')) {
      const v = handValue(s.hands[s.active].cards);
      if (!v.soft && v.total >= 14 && v.total <= 16) return { type: 'sleight' };
    }
    if (action.type === 'pull' && s.minimum >= 1000 && can('kick')) action.review = true;
    if (action.type === 'collect') {
      const e = ENGINES.slots.evaluateGrid(s.grid, s.lines, s.paytable);
      if (!e.pays && e.scatters < 3 && can('kick')) return { type: 'kick' };
    }
  }
  return action;
}

const BOTS = { blackjack: bjBots, roulette: rlBots, slots: slBots, poker: pkBots, craps: crBots, settemezzo: smBots };
export const RUN_STYLES = {
  random: { bot: 'random', share: 0, scram: 0.5, randomPicks: true },
  casual: { bot: 'casual', share: 0, scram: 0 },
  skilled: { bot: 'skilled', share: 0.05, scram: 1, careful: true },
  bold: { bot: 'skilled', share: 0.15, scram: 1, careful: true },
  // The Expert takes more risk with cheats than Skilled: up to a 12% catch chance.
  // It spreads blackjack bets with the count (1–8 units of 2% of bankroll) and reads croupiers.
  expert: { bot: 'expert', share: 0.05, scram: 1, careful: true, maxCatch: 0.12, spreadUnit: 0.02, maxUnits: 8 },
  // Expert play that cheats right up to the Back Office line. Not a balance target: it
  // measures what heavy cheating buys and how often it ends in the Back Office.
  cheater: { bot: 'expert', share: 0.05, scram: 1, careful: true, heatBudget: 99, maxCatch: 1, spreadUnit: 0.02, maxUnits: 8 },
};

/**
 * Favors the careful bots take at a Booth, best first. `opts.favors` overrides the list,
 * so a run with [] measures what they're worth.
 */
export const FAVOR_PICKS = ['the_fix', 'pit_boss', 'friendly_dealer', 'lucky_table'];

/** The Favor to take here, or null. The Pit Boss is only worth his errand with Heat to clear. */
function favorPick(s, wanted) {
  if (s.favor || s.node.favorTaken) return null;
  return wanted.find((id) => s.node.favors?.includes(id) && (id !== 'pit_boss' || s.run.heat >= 30)) ?? null;
}

/** With The Fix in hand: enough on one number to reach the limit. A straight-up pays 35 to 1, so the minimum does it. */
function fixSpin(s) {
  if (s.bankroll < s.minimum) return null;
  return { type: 'spin', fix: 17, bets: [{ id: 'straight:17', amount: s.minimum }] };
}

/** A craps bot's base bet: line plus full Odds near `share` of the bankroll, in table minimums. */
function crapsUnit(s, share) {
  if (!share) return s.minimum;
  const worth = s.bankroll + ENGINES.craps.felt(s);
  const per = Math.floor((worth * share) / (1 + s.rules.odds) / s.minimum) * s.minimum;
  return Math.max(s.minimum, Math.min(s.maximum, per));
}

/** Resize a bot's chosen bet toward a share of the bankroll. */
function sized(game, s, action, share, st = {}) {
  if (!share) return action;
  const target = Math.max(s.minimum, Math.floor(s.bankroll * share));
  // The counter keeps its spread: the policy's units (1 at a neutral count, up to 8) times a base unit.
  if (game === 'blackjack' && action.type === 'bet' && st.bot === 'expert' && st.spreadUnit) {
    const units = Math.max(1, Math.round(action.amount / s.minimum));
    const unit = Math.max(s.minimum, Math.floor((s.bankroll * st.spreadUnit) / s.minimum) * s.minimum);
    return { type: 'bet', amount: Math.max(s.minimum, Math.min(s.maximum, s.bankroll, Math.min(units, st.maxUnits ?? 8) * unit)) };
  }
  if ((game === 'blackjack' || game === 'settemezzo') && action.type === 'bet') {
    const amount = Math.min(s.maximum, s.bankroll, Math.floor(target / s.minimum) * s.minimum);
    return { type: 'bet', amount: Math.max(s.minimum, amount) };
  }
  if (game === 'poker' && action.type === 'bet') {
    // A hand risks the Ante twice (Play), so the Ante is half the target.
    const per = action.pairPlus ? 3 : 2;
    const ante = Math.max(s.minimum, Math.min(s.maximum, Math.floor(Math.min(target / 2, s.bankroll / per) / s.minimum) * s.minimum));
    return { type: 'bet', amount: ante, pairPlus: action.pairPlus ? ante : 0 };
  }
  if (game === 'roulette' && action.type === 'spin' && action.bets.length === 1 && ['red', 'black', 'odd', 'even', 'low', 'high'].includes(action.bets[0].id)) {
    return { type: 'spin', bets: [{ id: action.bets[0].id, amount: Math.max(s.minimum, Math.min(s.maximum, s.bankroll, target)) }] };
  }
  return action;
}

/**
 * Play one night. Returns { ending, netWorth, rows, rounds, offices, steps, trace? }.
 * @param {string} seed
 * @param {object} opts { style, house, trace }
 */
export function playRun(seed, { style = 'skilled', house = 'starter', trace = false, build = null, skipRewards = false, tutorial = false, unlockAll = false, favors = FAVOR_PICKS, give = [], games = null, stand = true, twists = null } = {}) {
  const st = RUN_STYLES[style];
  // No storage: a first-boot profile, so only 'start' content is in the pools unless unlockAll.
  const run = createRun(null, { buildTest: !!build, unlockAll });
  const stream = createRng(`${seed}:bot`).stream('bot');
  const log = [];
  const S = () => run.state;
  const opening = () => {
    const offer = skipRewards ? S().offers.find((o) => o === 'introductions') ?? S().offers[0] : S().offers[0];
    if (build && !tutorial) run.takeBuild(build);
    else run.takeOffer(offer, 17);
    run.toFloor();
  };
  if (tutorial) run.startTutorial(seed);
  else {
    // `games` fixes the open games; a build's own game is always open, as a player would only take it then.
    const buildGame = build && ITEM_BY_ID[buildById(build).starter].game;
    const open = games ?? (buildGame && buildGame !== 'any' ? rollGames(createRng(seed).stream('floor'), [buildGame]) : null);
    run.start(seed, { house, games: open, twists });
    run.lightCandle();
    opening();
  }

  for (const id of give) if (!run.slotClash(id)) S().items.push({ id, state: {}, up: 0 });
  let steps = 0;
  // Decisions per game: settled rounds, plus table clicks that aren't rounds (cheats, keep, collect).
  const byGame = {};
  const decisions = {};
  const read = { node: null };
  for (; steps < 20000 && S().screen !== 'end'; steps++) {
    const s = S();
    if (trace && log.at(-1) !== s.screen) log.push(s.screen);
    switch (s.screen) {
      case 'map': {
        const stuck = run.stuck();
        if (stuck?.lend) { run.borrow(stuck.lend); break; }
        if (stuck?.busted) { run.end('busted'); break; }
        if (st.scram && run.canScram() && stream.next() < st.scram) { run.scram(); break; }
        const ok = run.choices().filter((c) => c.ok);
        const tables = ok.filter((c) => c.node.type === 'table' || c.node.type === 'boss');
        let pick;
        if (st.careful) {
          // Friendly tables first, harsh quirks last; the Bar when Heat is high.
          const score = (c) => {
            const n = c.node;
            if (n.type === 'bar') return s.run.heat >= 40 ? 5 : 1;
            if (n.type === 'boss') return 3;
            if (n.type === 'table' || n.type === 'highroller') {
              const harsh = QUIRK_BY_ID[n.quirk?.id]?.harsh;
              const deep = s.bankroll >= (c.minimum ?? 0) * 30;
              // With the Count Book the Expert sits down at blackjack on a hot pit shoe and skips a cold one.
              const pit = st.bot === 'expert' && n.game === 'blackjack' ? run.pitCount() : null;
              const shoe = pit == null ? 0 : pit >= 1 ? 1 : pit <= -1 ? -2 : 0;
              // A tiered table (harsh quirk, picks a tier up) is worth it with a deep bankroll.
              const tiered = isTierUp(n) && deep;
              // The Fix needs a roulette table, and pays by its minimum.
              const fixed = s.favor?.id === 'the_fix' && s.favor.stage === 'held' && n.game === 'roulette' ? 3 : 0;
              return (harsh && !tiered ? 1 : 4) + shoe + fixed + (n.type === 'highroller' ? (deep ? 1 : -3) : 0);
            }
            return 2;
          };
          const top = Math.max(...ok.map(score));
          pick = stream.pick(ok.filter((c) => score(c) === top));
        } else pick = stream.pick(ok);
        run.enter(pick.id);
        break;
      }
      case 'table': {
        const ses = s.session;
        if (!ses) { run.collect(); break; }
        // The Expert walks the slot bank once and sits at the cabinet its meter read favors.
        if (st.bot === 'expert' && st.reads !== false && ses.game === 'slots' && run.ctl.canSwitch() && read.node !== s.node.id) {
          read.node = s.node.id;
          const tight = QUIRK_BY_ID[s.map.nodes[s.node.id]?.quirk?.id]?.bank === 'tight';
          const best = readBank(run.ctl.bank(), s.node.minimum, tight ? BANK.mix.tight : BANK.mix.table, BANK.settings);
          if (best !== run.ctl.cabinet()) run.ctl.switchMachine(best);
          break;
        }
        const engine = ENGINES[ses.game];
        const legal = engine.legalActions(ses);
        const action = (run.ctl.fixReady() && fixSpin(ses)) || (build && st.careful && buildMove(ses, legal)) || tableAction(run, ses, legal, stream, st);
        const r = run.ctl.act(ses.game, action);
        decisions[ses.game] = (decisions[ses.game] ?? 0) + 1;
        for (const e of r.events) if (e.type === 'settle' || e.type === 'spin') byGame[ses.game] = (byGame[ses.game] ?? 0) + 1;
        if (r.over) run.collect();
        break;
      }
      case 'reward': {
        const n = s.node;
        const options = n.stage === 'boss' ? n.bossCharms : n.rewards;
        if (build && !skipRewards && options.some(o => o.partner)) {
          const i = options.findIndex(o => o.partner);
          run.takeReward(i, { replace: run.slotClash(options[i].id)?.[0] });
          break;
        }
        if (skipRewards || !options.length) { run.takeReward(null); break; }
        if (st.careful) {
          const c = carefulPick(run, options, st);
          run.takeReward(c.pick, c.replace !== undefined ? { replace: c.replace } : {});
          break;
        }
        const ids = options.map((o) => (typeof o === 'string' ? o : o.kind === 'item' ? o.id : null));
        const fits = ids.map((id, k) => k).filter((k) => !ids[k] || !run.slotClash(ids[k]));
        const i = st.randomPicks ? stream.int(options.length + 1) : fits.length ? fits[0] : options.length;
        const pick = i < options.length ? i : null;
        const clash = pick !== null && ids[pick] ? run.slotClash(ids[pick]) : null;
        run.takeReward(pick, clash ? { replace: stream.pick(clash) } : {});
        break;
      }
      case 'encounter': {
        if (s.node.result) { run.leaveNode(); break; }
        const ev = ENCOUNTER_BY_ID[s.node.event];
        const api = run.encounterApi();
        const ok = ev.choices.map((c, i) => ({ c, i })).filter(({ c }) => (c.cost ?? c.costFn?.(api) ?? 0) <= s.bankroll && (!c.when || c.when(api)));
        run.choose(stream.pick(ok).i);
        break;
      }
      case 'bar': {
        if (s.run.heat >= 30 && s.bankroll > 2000) run.coolOff();
        run.leaveNode();
        break;
      }
      case 'shop': {
        const i = s.node.stock.items.findIndex((it) => !it.sold && !run.slotClash(it.id) && s.bankroll > 8000);
        if (i >= 0 && (st.bot === 'skilled' || st.bot === 'expert')) {
          try { run.buyItem(i); } catch { /* too dear */ }
        }
        run.leaveNode();
        break;
      }
      case 'offer': opening(); break;
      case 'door': {
        const gap = run.house().price - run.cash();
        if (gap > 0 && st.careful) run.end('short');
        else if (gap > 0) run.coverGap();
        else run.scram();
        break;
      }
      case 'cage': {
        if (s.markers && s.bankroll > s.markers * 3) run.repay(s.markers);
        run.leaveNode();
        break;
      }
      case 'dawn': {
        if (!s.dawn.settled) run.settleDawn();
        else if (s.dawn.mustWalk) run.scram();
        break;
      }
      case 'booth': {
        if (s.markers && s.bankroll > s.markers * 3) run.repay(s.markers);
        if (s.run.heat >= 60 && s.bankroll > Math.max(5000, BOOTH.clearHeat(s.run.act, run.stakes()))) run.clearHeat();
        const favor = st.careful && favorPick(s, favors);
        if (favor) run.takeFavor(favor);
        run.leaveNode();
        break;
      }
      case 'office': {
        const o = s.office.session;
        if (o.phase === 'over') {
          const pen = s.office.penalty;
          if (pen && !pen.paid) {
            // Careful bots keep their rig if Gaetano will carry the marker; the rest hand over the first Cheat item.
            const item = s.items.findIndex((e) => ITEM_BY_ID[e.id]?.tags.includes('cheat'));
            if (st.careful && s.markers + pen.marker <= s.credit) run.officePay({ marker: true });
            else run.officePay({ item });
            break;
          }
          run.leaveOffice();
          break;
        }
        // Careful bots fold like the solver; the rest play every hand.
        run.officeAct((st.careful ? tcBots.skilled : tcBots.casual)(o, tcLegal(o)));
        break;
      }
      case 'walkout': {
        const w = s.walkout;
        if (w.phase === 'choose') {
          // Careful bots only care about getting out, so they carry the least; casual takes it all.
          const opts = w.options;
          const pick = st.randomPicks ? stream.pick(opts) : st.careful ? opts[0] : opts.at(-1);
          run.walkChoose(pick.amount);
        } else if (st.careful) {
          // Careful bots play Sal's table like the solver, with the odds the player can see.
          const ses = w.session;
          const odds = run.walkOdds();
          run.walkAct({ type: walkChoice(w.need - w.wins, w.limit - w.losses, ses.passesLeft, ses.peeksLeft, odds.between, odds.outside, !ses.peeked).type });
        } else run.walkAct(ibBots.casual(w.session, []));
        break;
      }
      case 'stand': {
        const w = s.stand;
        if (w.phase === 'choose') {
          // Careful bots give up the charm with the best odds, the weakest of them on a tie; casual gives its first.
          const { charms } = run.standOffer();
          const top = Math.max(...charms.map((c) => c.odds));
          const tied = charms.filter((c) => c.odds === top);
          const weakest = tied.reduce((a, b) => (itemScore(run, a.id, st) <= itemScore(run, b.id, st) ? a : b));
          run.standPlay(st.careful ? weakest.id : charms[0].id);
        } else if (w.phase === 'over') run.standLeave();
        else if (st.careful) {
          const ses = w.session;
          const odds = run.standOdds();
          run.standAct({ type: walkChoice(w.need - w.wins, w.limit - w.losses, ses.passesLeft, ses.peeksLeft, odds.between, odds.outside, !ses.peeked).type });
        } else run.standAct(ibBots.casual(w.session, []));
        break;
      }
      case 'actEnd': {
        if (st.scram && run.canScram() && stream.next() < st.scram) run.scram();
        else {
          const gap = run.ropeNeeded() - run.ropeHave();
          // Out of credit: play Sal for the gap if there's a charm to give him.
          if (stand && !st.randomPicks && run.standOffer()?.charms.length) { run.standOpen(); break; }
          run.rope({ borrowGap: gap > 0 && s.markers + gap <= s.credit });
        }
        break;
      }
      default:
        throw new Error(`Bot doesn't know screen ${s.screen}`);
    }
  }
  const s = S();
  return {
    ending: s.ending?.id ?? 'unfinished',
    won: !!s.ending?.won,
    act: s.ending?.act ?? s.run.act,
    milestones: s.ending?.milestones?.length ?? 0,
    clout: s.ending?.clout?.total ?? 0,
    respect: s.ending?.respect ?? 0,
    feats: s.ending?.feats ?? [],
    featsAll: s.feats ?? [],
    netWorth: s.ending?.netWorth ?? run.netWorth(),
    rows: s.ending?.rows ?? 0,
    rounds: s.stats.rounds,
    stats: s.stats,
    offices: s.stats.offices,
    heat: s.run.heat,
    games: s.games,
    twists: s.twists,
    bosses: s.bosses,
    stand: s.stand ? { act: s.stand.act, won: s.stand.won, need: s.stand.need, beat: !!Object.values(s.bosses)[s.stand.act - 1]?.beaten } : null,
    items: s.items.length,
    steps,
    byGame,
    decisions,
    trace: trace ? log : undefined,
  };
}
