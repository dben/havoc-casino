#!/usr/bin/env node
// Balance simulator CLI. Prints markdown tables.
//
//   npm run sim                         every report, default sample sizes
//   npm run sim -- --game blackjack     one game (blackjack, roulette, slots, poker, inbetween, threecard, settemezzo, walkout, items, run)
//   npm run sim -- --scale 0.1          quicker, noisier
//   npm run sim -- --report docs/15-balance-report.md   also write the results into that doc

import { writeFileSync, readFileSync, existsSync } from 'node:fs';
import * as sim from './lib.js';
import { auditGame, AUDIT_GAMES } from './audit.js';
import { playRun, RUN_STYLES } from './run-bot.js';
import { TUTORIAL_SEED } from '../../src/run/run.js';
import { builds } from '../../src/content/builds.js';
import { ROPES, BANK, HOUSES, startBankroll, ropeFor, actsOf } from '../../src/run/economy.js';
import { FEAT_BY_ID, FEAT_CAP } from '../../src/content/feats.js';

const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : fallback;
};
const only = opt('game', 'all');
const scale = Number(opt('scale', 1));
const seed = opt('seed', 'havoc');
const reportPath = opt('report', null);
const n = (x) => Math.max(100, Math.round(x * scale));

const pct = (x, d = 2) => `${(x * 100).toFixed(d)}%`;
const money = (x) => `${x < 0 ? '−' : ''}$${Math.abs(Math.round(x)).toLocaleString('en-US')}`;
const table = (head, rows) => [`| ${head.join(' | ')} |`, `|${head.map(() => '---').join('|')}|`, ...rows.map((r) => `| ${r.join(' | ')} |`)].join('\n');

const out = [];
const section = (title, body) => {
  const text = `### ${title}\n\n${body}\n`;
  out.push(text);
  console.log(text);
};
const timed = (fn) => {
  const t = Date.now();
  const r = fn();
  process.stderr.write(`  (${((Date.now() - t) / 1000).toFixed(1)}s)\n`);
  return r;
};

if (only === 'all' || only === 'blackjack') {
  const N = n(2_000_000);
  section(`Blackjack: house edge (${N.toLocaleString()} hands, endless 6-deck shoe)`, timed(() => table(
    ['Bot', 'Edge per hand', '± (95%)', 'Edge per $ wagered', 'Avg bet (units)'],
    sim.BOTS.map((b) => {
      const r = sim.blackjackEdge(b, b === 'random' ? Math.round(N / 4) : N, seed);
      return [b, pct(r.edgePerHand), pct(1.96 * r.se), pct(r.edgePerAction), r.betSize.toFixed(2)];
    }),
  )) + '\n\nTarget: about 0.6% with basic strategy (Skilled). Negative edge means the bot wins.');

  const S = n(40_000);
  section(`Blackjack: 8-hand sessions at a $100 table, $10,000 bankroll (${S.toLocaleString()} sessions)`, timed(() => table(
    ['Bot', 'Mean net', 'Std dev', 'Sessions in profit'],
    sim.BOTS.map((b) => {
      const r = sim.blackjackSessions(b, S, seed);
      return [b, money(r.mean), money(r.sd), pct(r.profitable, 1)];
    }),
  )));
}

if (only === 'all' || only === 'blackjack') {
  const V = n(150_000);
  const rows = [];
  for (const [label, o] of [
    ['Fresh shoe every visit (old)', { shoe: 'fresh' }],
    ['Pit shoe', {}],
    ['Pit shoe, sits down only at +1', { route: true }],
    ['Pit shoe, 90% penetration (Lazy Dealer)', { penetration: 0.9 }],
    ['Pit shoe, 90%, sits down only at +1', { route: true, penetration: 0.9 }],
    ['Run pit shoe: 4 decks, 85%', { decks: 4, penetration: 0.85 }],
    ['Run pit shoe, sits down only at +1 (Count Book)', { decks: 4, penetration: 0.85, route: true }],
  ]) {
    for (const b of ['casual', 'skilled', 'expert']) {
      const r = sim.blackjackPit(b, V, { ...o, seed });
      rows.push([label, b, pct(-r.edgePerAction), money(r.netPerVisit), pct(r.played, 0), r.handsPerSession.toFixed(1)]);
    }
  }
  section(`Blackjack: the pit shoe across a night (${V.toLocaleString()} table visits)`, timed(() => table(
    ['Shoe', 'Bot', 'Player edge per $', 'Net per visit', 'Visits played', 'Hands per session'], rows,
  )) + '\n\nOne shoe per act, shared by every blackjack table: 6 decks cut at 75% unless noted (runs now use 4 decks cut at 85%). Other players are dealt 40 cards between visits. Expert counts (Hi-Lo), spreads 1–8 units, leaves at a true count of −1 after hand 4 and, where noted, only sits down at +1 or better. Skipped visits count as $0.');
}

if (only === 'all' || only === 'roulette') {
  const N = n(1_000_000);
  const rows = [];
  for (const [label, o] of [['Base wheel', {}], ['Magnet L1 on 17', { magnets: { 17: 1 } }], ['Magnets L3 on 17 and 20', { magnets: { 17: 3, 20: 3 } }], ['La Partage', { laPartage: true }]]) {
    for (const b of sim.BOTS) {
      const r = sim.rouletteEdge(b, b === 'random' ? Math.round(N / 4) : N, { ...o, seed });
      rows.push([label, b, pct(r.edgePerAction), r.betSize.toFixed(2)]);
    }
  }
  section(`Roulette: edge per $ wagered (${N.toLocaleString()} spins)`, table(['Wheel', 'Bot', 'Edge', 'Avg stake (units)'], rows)
    + '\n\nTarget: 5.26% on the base American wheel. Skilled and Expert read the wheel and play every bet with a positive expected value.');
}

if (only === 'all' || only === 'slots') {
  const grids = [[3, 3], [4, 3], [5, 3], [3, 4]];
  section('Slots: exact RTP by grid (every stop combination)', timed(() => table(
    ['Grid', 'Lines', 'RTP', 'Lines only', 'Hit rate', 'Free spins chance'],
    grids.map(([r, w]) => {
      const e = sim.slotsExact(r, w, 'standard', seed);
      return [`${r}×${w}`, w + 2, pct(e.rtp), pct(e.lineRtp), pct(e.hitRate, 1), pct(e.triggerChance, 3)];
    }),
  )) + '\n\nTarget: 88–90% on 3×3. RTP does not depend on the order of symbols on a strip, only on the counts.');

  section('Slots: exact RTP by machine (3×3)', table(['Machine', 'RTP', 'Hit rate'],
    ['standard', 'luckySevens', 'fruitStand'].map((m) => {
      const e = sim.slotsExact(3, 3, m, seed);
      return [m, pct(e.rtp), pct(e.hitRate, 1)];
    })));

  const S = n(20_000);
  const rows = [];
  for (const [label, o] of [['No controls', {}], ['Nudge 1', { nudges: 1 }], ['Nudge 3 (old docs)', { nudges: 3 }], ['Hold 2', { holds: 2 }], ['Nudge 1 + Hold 2', { nudges: 1, holds: 2 }]]) {
    for (const b of sim.BOTS) rows.push([label, b, pct(sim.slotsPlay(b, S, { ...o, seed }).rtp)]);
  }
  section(`Slots: played RTP on 3×3, 20-pull sessions (${S.toLocaleString()} sessions)`, table(['Controls', 'Bot', 'RTP'], rows)
    + '\n\nCharges are per session. Skilled takes any nudge that helps; Expert saves nudges for big gains and holds only when the exact expected value beats a fresh pull.');

  const B = n(20_000);
  const bank = sim.slotsBank(B, { bank: BANK, seed });
  section(`Slot banks: return by setting, meter included (${B.toLocaleString()} 20-pull sessions each, 3×3, minimum bets)`, table(
    ['Setting', 'Pays', 'Meter starts (minimums)', 'Return', 'From the meter'],
    Object.entries(BANK.settings).map(([k, set]) => [k, `×${set.pays}`, `${set.meter[0]}–${set.meter[1]}`, pct(bank.bySetting[k].rtp, 1), pct(bank.bySetting[k].meterShare, 1)]),
  ) + '\n\n' + table(['Bank', 'Mix (E/M/H)', 'Blind pick', 'Meter read', 'Read lands on Hard'],
    Object.entries(BANK.mix).map(([k, mix]) => [k, `${mix.easy}/${mix.medium}/${mix.hard}`, pct(bank.byMix[k].blind, 1), pct(bank.byMix[k].read, 1), pct(bank.byMix[k].readHard, 0)]))
    + '\n\nA meter pays on the jackpot symbol across the middle row (about 1 in 1,000 pulls). The read weighs each setting by how likely the meter is under it, plus the meter\'s own value; a blind pick sits at the first cabinet.');
}

if (only === 'all' || only === 'inbetween') {
  const G = n(100_000);
  const formats = [
    ['Docs format, Call Between only (W5 L2, 3 passes)', { outside: false }],
    ['With Call Outside (default)', {}],
    ['Call Outside, W4 L2', { wins: 4 }],
    ['Call Outside, W5 L3', { losses: 3 }],
  ];
  const rows = [];
  for (const [label, rules] of formats) {
    const r = sim.BOTS.map((b) => sim.inBetween(b, G, { rules, seed }));
    rows.push([label, ...r.map((x) => pct(x.winRate, 1)), pct(sim.inBetweenOptimal(rules), 1), pct(r[2].cashLost, 1)]);
  }
  section(`In-Between in Carmine's old Back Office format (${G.toLocaleString()} games)`, timed(() => table(
    ['Format', 'Random', 'Casual', 'Skilled', 'Expert', 'Optimal (exact)', 'Bankroll lost (Skilled)'], rows,
  )) + '\n\nCarmine dealt this until doc 17; Sal now deals In-Between at the Walk Out (below). Target: about 30% careless, 50%+ careful. Casual never passes and makes whichever call covers more ranks.');
}

if (only === 'all' || only === 'threecard') {
  const G = n(50_000);
  const GS = n(10_000); // the solver bot reads exact odds every hand, so it plays fewer games
  const formats = [
    ['W3 L2, 3 Folds (default)', {}],
    ['Carmine not qualifying replays', { noQualifyWins: false }],
    ['W3 L2, 2 Folds', { folds: 2 }],
    ['W4 L2, 3 Folds', { wins: 4 }],
  ];
  const rows = [];
  for (const [label, rules] of formats) {
    const r = ['random', 'casual'].map((b) => sim.threeCard(b, G, { rules, seed }));
    const sk = sim.threeCard('skilled', GS, { rules, seed });
    rows.push([label, ...r.map((x) => pct(x.winRate, 1)), pct(sk.winRate, 1), rules.noQualifyWins === false ? '—' : pct(sim.threeCardSolver(rules), 1), pct(sk.cashLost, 1)]);
  }
  section(`Three Card Poker: chance to beat Carmine (${G.toLocaleString()} games; Skilled ${GS.toLocaleString()})`, timed(() => table(
    ['Format', 'Random', 'Casual (plays every hand)', 'Skilled (solver folds)', 'Solver from the start', 'Bankroll lost (Skilled)'], rows,
  )) + "\n\nTarget: about 30% careless, 50%+ careful. Skilled folds by a solver over (wins needed, losses left, Folds) on each hand's exact odds; the solver's table assumes Carmine not qualifying is a win, so the replay row is approximate.");
}

if (only === 'all' || only === 'poker') {
  const S = n(20_000);
  const rows = [];
  for (const b of ['random', 'casual', 'skilled']) {
    const r = sim.pokerEdge(b, S, { seed });
    rows.push([b[0].toUpperCase() + b.slice(1), 'none', pct(r.perAnte, 1), pct(r.perWagered, 1), pct(r.pairPlus, 0), pct(r.folds, 0)]);
  }
  const kits = [
    ['Peek', ['peek']], ['Peek + Card Mechanic', ['peek', 'card_mechanic']], ['Burn', ['burn']],
    ['Fat Pairs', ['fat_pairs']], ['Stripped Deck', ['stripped_deck']], ['The Low Bar', ['low_bar']], ['Triple Crown', ['triple_crown']],
    ['Flush Pin', ['flush_pin']], ['Gilded Ace + Golden King', ['gilded_ace', 'golden_king']], ['La Matta Nera', ['la_matta_nera']],
  ];
  for (const [label, ids] of kits) {
    const r = sim.pokerEdge('skilled', S, { seed, items: ids.map((id) => ({ id })) });
    rows.push(['Skilled', label, pct(r.perAnte, 1), pct(r.perWagered, 1), pct(r.pairPlus, 0), pct(r.folds, 0)]);
  }
  section(`Three Card Poker on the floor (${S.toLocaleString()} ten-hand sessions, $100 Ante)`, timed(() => table(
    ['Bot', 'Items', 'Return per Ante', 'Per $ wagered', 'Pair Plus on', 'Folds'], rows,
  )) + '\n\nCasual plays Queen-high or better with Pair Plus on every hand. Skilled plays Queen-6-4, bets Pair Plus only when its paytable pays, and spends free Peeks and Burns (on hands below the line). Textbook edges: Ante and Play −3.37% of the Ante, Pair Plus −7.3%.');
}

if (only === 'all' || only === 'craps') {
  const S = n(20_000);
  const rows = [];
  for (const b of ['random', 'casual', 'skilled', 'expert']) {
    const r = sim.crapsEdge(b, S, { seed });
    rows.push([b[0].toUpperCase() + b.slice(1), 'none', pct(r.perWagered, 2), r.perSession.toFixed(2), r.rolls.toFixed(1), pct(r.ahead, 0), r.heat.toFixed(2)]);
  }
  const kits = [
    ['Shaved Die', ['shaved_die']], ['Shaved Die level 3', [{ id: 'shaved_die', params: { level: 3 } }]], ['Shaved Die + Matched Pair', ['shaved_die', 'matched_pair']],
    ['Golden Pip', ['golden_pip']], ['Shaved Die + Golden Pip', ['shaved_die', 'golden_pip']],
    ['Boxcars', ['boxcars']], ['Snake Charmer', ['snake_charmer']], ['Shaved + Matched + Snake Charmer', ['shaved_die', 'matched_pair', 'snake_charmer']],
    ['Yo-Leven', ['yo_eleven']], ['Big Six, Big Eight', ['big_six_eight']], ['Hard Times', ['hard_times']], ['Shaved Die + Hard Times', ['shaved_die', 'hard_times']],
    ['Full Odds', ['full_odds']], ['Hot Shooter', ['hot_shooter']], ['Hot Shooter + Full Odds', ['hot_shooter', 'full_odds']],
    ["Shooter's Cut", ['shooters_cut']], ['The Wrong Way', ['wrong_way']], ['Cold Dice', ['cold_dice']], ['Wrong Way + Cold Dice', ['wrong_way', 'cold_dice']],
    ['Dice Control', ['dice_control']], ['Sticky Die', ['sticky_die']],
  ];
  for (const [label, ids] of kits) {
    const items = ids.map((x) => (typeof x === 'string' ? { id: x } : x));
    for (const b of ['skilled', 'expert']) {
      const r = sim.crapsEdge(b, S, { seed, items });
      rows.push([b[0].toUpperCase() + b.slice(1), label, pct(r.perWagered, 2), r.perSession.toFixed(2), r.rolls.toFixed(1), pct(r.ahead, 0), r.heat.toFixed(2)]);
    }
  }
  section(`Craps (${S.toLocaleString()} shooter turns, $100 minimum)`, timed(() => table(
    ['Bot', 'Items', 'Return per $ wagered', 'Net per session (minimums)', 'Rolls', 'Ahead', 'Heat'], rows,
  )) + "\n\nCasual bets the Pass Line and the Field. Skilled bets the Pass Line with full Odds plus any spot items make positive; Expert also throws Dice Control. Textbook edges: Pass 1.41%, Don't Pass 1.36%, Field 5.56%, Place 6/8 1.52%, Hard 6/8 9.09%, Hard 4/10 11.1%, Any 7 16.7%; Odds 0.");
}

if (only === 'all' || only === 'settemezzo') {
  const G = n(50_000);
  const formats = [
    ['Default: ties push, naturals 3 to 1', {}],
    ['Naturals 2 to 1', { naturalPays: 2 }],
    ['Traditional: ties to Gaetano, naturals 2 to 1', { naturalPays: 2, tiesTo: 'banker' }],
  ];
  const rows = [];
  for (const [label, rules] of formats) {
    const r = ['random', 'casual', 'skilled'].map((b) => sim.setteEMezzo(b, G, { rules, seed }));
    const peek = sim.setteEMezzo('expert', G, { rules, peek: true, seed });
    rows.push([label, ...[...r, peek].map((x) => `${pct(x.edge, 1)} · ${pct(x.ahead, 0)}`)]);
  }
  section(`Sette e Mezzo at Gaetano's table (${G.toLocaleString()} eight-hand sessions, no items)`, timed(() => table(
    ['Rules', 'Random', 'Casual (stands on 6)', 'Skilled (stands on 5)', 'Expert (Peeks every hand)'], rows,
  )) + '\n\nEach cell: return per $ wagered · share of sessions finished ahead (what beats Gaetano). Boss blackjack, for comparison, finishes ahead about 45% of the time with basic strategy.');
}

if (only === 'all' || only === 'walkout') {
  const A = n(100_000);
  const res = Object.fromEntries(sim.BOTS.map((b) => [b, sim.walkOut(b, A, { seed })]));
  const peek = sim.walkOut('skilled', A, { seed, peeks: 1 });
  const rows = sim.MOODS.map((m, i) => [m.name, `W${m.wins} L${m.losses}`, String(m.passes),
    ...sim.BOTS.map((b) => pct(res[b][i].success, 1)), pct(res.skilled[i].solver, 1), pct(peek[i].success, 1)]);
  section(`Walk Out: chance to get out, by mood (${A.toLocaleString()} attempts)`, timed(() => table(
    ['Mood', 'Format', "Sal's Passes", ...sim.BOTS.map((b) => b[0].toUpperCase() + b.slice(1)), 'Solver', 'Skilled with a Peek'], rows,
  )) + "\n\nSal deals In-Between with Call Outside. Random calls at random; Casual never passes and takes the call that covers more ranks; Skilled plays the solver's best move on fresh-deck odds; Expert uses the cards left in Sal's deck (what the Count Book shows). Before the In-Between Walk Out (doc 17), Skilled got out 72% / 54% / 35% / 21% / 13% by mood.");
}

if (only === 'all' || only === 'items') {
  const R = n(20_000);
  const rows = [];
  for (const game of ['blackjack', 'roulette', 'slots']) {
    for (const units of [1, 5, 10]) {
      const r = sim.itemValue(game, [{ id: 'lucky_penny' }], { units, rounds: R, seed });
      rows.push(['Lucky Penny', game, `${units}× min`, pct(r.base, 1), `+${(r.added * 100).toFixed(1)} pts`]);
    }
  }
  section(`Items: return added per $ wagered (${R.toLocaleString()} rounds each, same cards with and without)`, timed(() => table(
    ['Item', 'Game', 'Bet', 'Return without', 'Added'], rows,
  )) + '\n\nTables at $100, slots at $25 a pull. Skilled play at blackjack, Red at roulette, plain pulls at slots.');
}

// Opt-in: the item audit (tools/sim/audit.js). Slow at full scale.
if (only === 'audit') {
  const f = (x) => (x >= 0 ? '+' : '') + x.toFixed(2);
  for (const game of AUDIT_GAMES) {
    const r = auditGame(game, { singleSessions: n(3000), loadouts: n(200), loadoutSessions: n(1200), seed });
    const rows = r.singles.map((x) => [x.name, x.mine ? 'game' : 'any', x.rarity, f(x.added), pct(x.perDollar, 1)]);
    const L = r.loadouts;
    section(`Item audit: ${game} (net per session in $100 minimums; plain play ${f(r.base)})`, table(['Item', 'Kind', 'Rarity', 'Added per session', 'Per $ wagered'], rows) +
      `\n\nRandom loadouts (${L.n}): 10th / 50th / 90th / 99th percentile ${L.quantiles.map(f).join(' / ')}; ` +
      `at least +1: ${pct(L.over[1], 0)}, +2: ${pct(L.over[2], 0)}, +4: ${pct(L.over[4], 0)}.\n\n` +
      'Best loadouts:\n\n' + L.top.map((x) => `- ${f(x.added)}: ${x.ids.join(', ')}`).join('\n') +
      (r.lift.length ? '\n\nOver-represented in the top 5%: ' + r.lift.map((x) => `${x.id} (${pct(x.share, 0)} vs ${pct(x.base, 0)})`).join(', ') : ''));
  }
}

// Opt-in so the default suite and generated report remain comparable.
if (only === 'builds') {
  const total = n(500);
  const rows = [];
  for (const b of [null, ...builds]) {
    const nights = Array.from({ length: total }, (_, i) => playRun(`${seed}:builds:${i}`, { build: b?.id }));
    const count = fn => nights.filter(fn).length;
    rows.push([b?.name ?? 'Normal offer', count(r => r.won), count(r => r.ending === 'rope'), count(r => r.ending === 'unfinished')]);
  }
  section(`Builds over ${total} identical seeds each, skilled bot taking the partner when offered`,
    table(['Opening', 'Wins', 'Rope exits', 'Unfinished'], rows));
}

if (only === 'all' || only === 'run') {
  const N = n(1_000);
  const ENDINGS = ['scrammed', 'dawnWin', 'dawnShort', 'collected', 'rope', 'busted', 'cutOff'];
  const rows = [];
  const reach = [];
  const money2 = [];
  const games = {};
  const won = {};
  const meta = [];
  section(`Whole nights by bot style (Starter house, first-boot item pool, ${N.toLocaleString()} nights each)`, timed(() => {
    // The ceiling: the same bots with every feat-locked item and drink in the pools.
    const lines = [...Object.keys(RUN_STYLES).map((style) => [style, false]), ['skilled', true], ['expert', true]];
    for (const [style, unlockAll] of lines) {
      const label = unlockAll ? `${style} (all unlocked)` : style;
      const src = { tableNet: 0, rewardCash: 0, bounties: 0, fees: 0, vig: 0 };
      const counts = Object.fromEntries(ENDINGS.map((e) => [e, 0]));
      const acts = [0, 0, 0, 0];
      const worth = [];
      let rounds = 0; let wins = 0; let milestones = 0;
      const clout = { win: 0, loss: 0 }; let featNights = 0; let featCount = 0; let featAll = 0; let respect = 0;
      for (let i = 0; i < N; i++) {
        const r = playRun(`${seed}:night:${style}:${i}`, { style, unlockAll });
        counts[r.ending] = (counts[r.ending] ?? 0) + 1;
        acts[r.act] += 1;
        if (r.won) { wins += 1; milestones += r.milestones; }
        clout[r.won ? 'win' : 'loss'] += r.clout;
        featCount += r.feats.length;
        featAll += r.featsAll.length;
        if (r.feats.some((id) => FEAT_BY_ID[id]?.unlocks.length)) featNights += 1;
        respect += r.respect;
        worth.push(r.netWorth);
        rounds += r.rounds;
        for (const k of Object.keys(src)) src[k] += (r.stats[k] ?? 0) / N;
        if (style === 'skilled' && !unlockAll) {
          for (const [k, v] of Object.entries(r.stats.byGame ?? {})) {
            const g = games[k] ??= { net: 0, action: 0, n: 0 };
            g.net += v.net; g.action += v.action; g.n += v.n;
          }
        }
      }
      if (!unlockAll) won[style] = wins / N;
      if (!unlockAll) meta.push([style, money((clout.win + clout.loss) / N).slice(1), wins ? (clout.win / wins).toFixed(0) : '–',
        wins < N ? (clout.loss / (N - wins)).toFixed(0) : '–', (featAll / N).toFixed(2), (featCount / N).toFixed(2), pct(featNights / N, 0), (respect / N).toFixed(1)]);
      money2.push([label, money(src.tableNet), money(src.rewardCash), money(src.bounties), money(-src.fees), money(-src.vig)]);
      reach.push([label, pct(acts[1] / N, 0), pct(acts[2] / N, 0), pct(acts[3] / N, 0),
        ((acts[1] + 2 * acts[2] + 3 * acts[3]) / N).toFixed(2), wins ? (milestones / wins).toFixed(1) : '–']);
      worth.sort((x, y) => x - y);
      const q = (p) => money(worth[Math.min(N - 1, Math.floor(N * p))]);
      rows.push([label, pct(wins / N, 1), ...ENDINGS.map((e) => pct(counts[e] / N, 0)), q(0.1), q(0.5), q(0.9), (rounds / N).toFixed(0)]);
    }
    return table(
      ['Bot', 'Won', 'Scrammed', 'Dawn win', 'Dawn short', 'Collected', 'Rope refused', 'Busted', 'Cut Off', 'Net worth p10', 'Median', 'p90', 'Rounds'], rows,
    );
  }) + `\n\nWon is Scrammed plus Dawn win. ${won.random ? `Skilled wins ${(won.skilled / won.random).toFixed(0)}× as often as Random.` : 'Random never won.'}\n\nStyles (tools/sim/run-bot.js): random picks everything at random and scrams half the times it can; casual plays Casual bots at flat minimums, wanders the map and never scrams; skilled plays Skilled bots at about 5% of bankroll, prefers friendly tables, scores rewards and Walk Out games, and scrams whenever it can; bold is skilled at about 15%; expert counts cards at blackjack (spreading 1–8 units of 2% of bankroll, staying on a hot shoe, routing by the pit count with the Count Book) and reads croupiers' habits from the roulette board. The ropes are ${ROPES[2] * 100}% (Act 2) and ${ROPES[3] * 100}% (Act 3) of the house price.\n\nEvery line but the last two draws rewards, shop stock and drinks from the first-boot pool: feat-locked content stays out, as on a new profile. The \"all unlocked\" lines put it all back, as a ceiling once every feat is earned. No line uses the Black Book.`);
  section('Whole nights: Clout, feats and Respect (fresh profile every night)', table(
    ['Bot', 'Clout per night', 'Per win', 'Per loss', 'Feats done', 'Feats kept', 'Nights that unlock an item', 'Respect per night'], meta,
  ) + `\n\nEvery night starts from a new profile, so any feat counts as new. A night keeps at most ${FEAT_CAP} new feats (winning endings first). The goal in [09](09-meta-progression.md): each of the first 10 nights opens something.`);
  section('Whole nights: how far they got', table(
    ['Bot', 'Ended in Act 1', 'Act 2', 'Act 3', 'Mean act', 'High Water milestones per win'], reach,
  ));
  section('Whole nights: where the money comes from (mean per night)', table(
    ['Bot', 'Table play', 'Cash rewards', 'Bounties', 'Seat fees', 'Vig'], money2,
  ));
  const GAME = { blackjack: 'Blackjack', roulette: 'Roulette', slots: 'Slots', poker: 'Three Card Poker', craps: 'Craps', settemezzo: 'Sette e Mezzo' };
  const gameRows = Object.entries(games).sort(([x], [y]) => x.localeCompare(y)).map(([k, g]) => {
    const [name, act] = k.split(/:(?=\d$)/);
    const [game, boss] = name.split(':');
    return [`Act ${act}`, `${GAME[game]}${boss ? ' (boss)' : ''}`, (g.n / N).toFixed(2), money(g.net / N), pct(g.net / g.action, 1)];
  });
  section('Whole nights: Skilled table results by act and game', table(
    ['Act', 'Game', 'Sessions per night', 'Net per night', 'Return on action'], gameRows,
  ) + '\n\nReturn on action is net over everything wagered, items included.');
  const M = n(500);
  const edge = [];
  for (const style of ['casual', 'skilled']) {
    for (const skip of [false, true]) {
      let net = 0; let wagered = 0; let items = 0; let wins = 0;
      for (let i = 0; i < M; i++) {
        const r = playRun(`${seed}:edge:${style}:${i}`, { style, skipRewards: skip });
        net += r.stats.tableNet; wagered += r.stats.wagered; items += r.items; wins += r.won ? 1 : 0;
      }
      edge.push([style, skip ? 'Skipped' : 'Taken', (items / M).toFixed(1), pct(net / wagered, 1), pct(wins / M, 1)]);
    }
  }
  section(`Whole nights: with and without rewards (${M.toLocaleString()} nights each)`, table(
    ['Bot', 'Rewards', 'Items at the end', 'Table net per $ wagered', 'Won'], edge,
  ) + '\n\nSkipped: the bot passes on every reward and takes Introductions as its Offer, so it plays the bare casino plus its Offer.');
  const T = n(800);
  const tierRows = [];
  for (const h of HOUSES.filter((x) => !x.hidden)) {
    const cells = ['casual', 'skilled', 'expert'].map((style) => {
      let wins = 0; let acts = 0; let rope = 0;
      for (let i = 0; i < T; i++) {
        const r = playRun(`${seed}:house:${h.id}:${style}:${i}`, { style, house: h.id });
        if (r.won) wins += 1;
        if (r.ending === 'rope') rope += 1;
        acts += r.act;
      }
      return { wins: wins / T, acts: acts / T, rope: rope / T };
    });
    tierRows.push([`${h.tier}. ${h.name}`, money(h.price), money(startBankroll(h.id)), `×${h.stakes}`, money(ropeFor(h.id, 2)), money(ropeFor(h.id, 3)), actsOf(h.id) > 3 ? money(ropeFor(h.id, 4)) : '—',
      ...cells.map((c) => pct(c.wins, 1)), cells[1].acts.toFixed(2), pct(cells[1].rope, 0)]);
  }
  section(`Whole nights by house (first-boot item pool, ${T.toLocaleString()} nights each)`, table(
    ['House', 'Price', 'Start', 'Stakes', 'Rope 2', 'Rope 3', 'Rope 4', 'Casual', 'Skilled', 'Expert', 'Skilled mean act', 'Skilled refused at a rope'], tierRows,
  ) + '\n\nA player who opens a higher house has won the one below and usually holds Black Book nodes; the bots buy none, so these are floors. The Estate\'s night has a fourth act, the Penthouse.');
  const tut = ['random', 'casual', 'skilled'].map((style) => {
    const r = playRun(TUTORIAL_SEED, { style, tutorial: true });
    return [style, r.ending, money(r.netWorth), String(r.rounds)];
  });
  section(`Tutorial night (seed "${TUTORIAL_SEED}")`, table(['Bot', 'Ending', 'Net worth', 'Rounds'], tut)
    + '\n\nAt the door, Skilled goes home short rather than take a marker; the others take the marker and walk out.');
}

if (reportPath) {
  const begin = '<!-- sim:begin -->';
  const end = '<!-- sim:end -->';
  const body = `${begin}\n\n_Generated by \`npm run sim -- --report ${reportPath}\` (seed "${seed}", scale ${scale})._\n\n${out.join('\n')}\n${end}`;
  let doc = existsSync(reportPath) ? readFileSync(reportPath, 'utf8') : `# Balance report\n\n${begin}\n${end}\n`;
  doc = doc.includes(begin) ? doc.slice(0, doc.indexOf(begin)) + body + doc.slice(doc.indexOf(end) + end.length) : `${doc}\n${body}\n`;
  writeFileSync(reportPath, doc);
  console.error(`Wrote ${reportPath}`);
}
