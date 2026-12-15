// Whole-run bot (docs/11-tech-architecture.md, "Balance simulator"). Plays a full
// Act 1 night through the same run API the screens use, so it doubles as a smoke
// test of every node. No DOM, no storage.
//
// Styles:
//   casual   Casual table play, flat minimum bets, wanders the map at random, never scrams
//   skilled  Basic strategy / Skilled bots, bets ~5% of bankroll, prefers tables, scrams when it can
//   bold     Skilled play, bets ~15% of bankroll

import { createRng } from '../../src/core/rng.js';
import { createRun } from '../../src/run/run.js';
import { ENGINES } from '../../src/run/economy.js';
import { policies as bjBots } from '../../src/games/blackjack/policies.js';
import { policies as rlBots } from '../../src/games/roulette/policies.js';
import { policies as slBots } from '../../src/games/slots/policies.js';
import { policies as ibBots } from '../../src/games/inbetween/policies.js';
import { ENCOUNTER_BY_ID } from '../../src/content/encounters.js';

const BOTS = { blackjack: bjBots, roulette: rlBots, slots: slBots };
export const RUN_STYLES = { casual: { bot: 'casual', share: 0, scram: false }, skilled: { bot: 'skilled', share: 0.05, scram: true }, bold: { bot: 'skilled', share: 0.15, scram: true } };

/** Resize a bot's chosen bet toward a share of the bankroll. */
function sized(game, s, action, share) {
  if (!share) return action;
  const target = Math.max(s.minimum, Math.floor(s.bankroll * share));
  if (game === 'blackjack' && action.type === 'bet') {
    const amount = Math.min(s.maximum, s.bankroll, Math.floor(target / s.minimum) * s.minimum);
    return { type: 'bet', amount: Math.max(s.minimum, amount) };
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
export function playRun(seed, { style = 'skilled', house = 'starter', trace = false, skipRewards = false } = {}) {
  const st = RUN_STYLES[style];
  const run = createRun(null);
  const stream = createRng(`${seed}:bot`).stream('bot');
  const log = [];
  run.start(seed, { house });
  const S = () => run.state;
  run.lightCandle();
  const offer = skipRewards ? S().offers.find((o) => o === 'introductions') ?? S().offers[0] : S().offers[0];
  run.takeOffer(offer, 17);
  run.toFloor();

  let steps = 0;
  for (; steps < 20000 && S().screen !== 'end'; steps++) {
    const s = S();
    if (trace && log.at(-1) !== s.screen) log.push(s.screen);
    switch (s.screen) {
      case 'map': {
        const stuck = run.stuck();
        if (stuck?.lend) { run.borrow(stuck.lend); break; }
        if (stuck?.busted) { run.end('busted'); break; }
        if (st.scram && run.canScram()) { run.scram(); break; }
        const ok = run.choices().filter((c) => c.ok);
        const tables = ok.filter((c) => c.node.type === 'table' || c.node.type === 'boss');
        const pick = style === 'casual' ? stream.pick(ok) : (tables.length ? stream.pick(tables) : stream.pick(ok));
        run.enter(pick.id);
        break;
      }
      case 'table': {
        const ses = s.session;
        if (!ses) { run.collect(); break; }
        const engine = ENGINES[ses.game];
        const legal = engine.legalActions(ses);
        let action = BOTS[ses.game][st.bot](ses, legal, stream);
        action = sized(ses.game, ses, action, st.share);
        const r = run.ctl.act(ses.game, action);
        if (r.over) run.collect();
        break;
      }
      case 'reward': {
        const n = s.node;
        const options = n.stage === 'boss' ? n.bossCharms : n.rewards;
        run.takeReward(options.length && !skipRewards ? 0 : null);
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
        const i = s.node.stock.items.findIndex((it) => !it.sold && s.bankroll > 8000);
        if (i >= 0 && style !== 'casual') {
          try { run.buyItem(i); } catch { /* too dear */ }
        }
        run.leaveNode();
        break;
      }
      case 'booth': {
        if (s.markers && s.bankroll > s.markers * 3) run.repay(s.markers);
        if (s.run.heat >= 60 && s.bankroll > 5000) run.clearHeat();
        run.leaveNode();
        break;
      }
      case 'office': {
        const o = s.office.session;
        if (o.phase === 'over') { run.leaveOffice(); break; }
        const legal = ENGINES.blackjack && o.phase === 'decide' ? ['call', 'callOutside', 'pass'].filter((t) => (t !== 'pass' || o.passesLeft > 0)).map((type) => ({ type })) : [];
        run.officeAct(ibBots.skilled(o, legal));
        break;
      }
      case 'walkout': {
        const w = s.walkout;
        if (w.session && w.session.phase !== 'over' && w.game === 'blackjack') {
          const ses = w.session;
          run.walkAct(bjBots.skilled(ses, ENGINES.blackjack.legalActions(ses), stream));
        } else run.walkRound('blackjack');
        break;
      }
      case 'actEnd': {
        if (st.scram && run.canScram()) run.scram();
        else {
          const gap = run.ropeNeeded() - s.bankroll;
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
    netWorth: s.ending?.netWorth ?? run.netWorth(),
    rows: s.ending?.rows ?? 0,
    rounds: s.stats.rounds,
    stats: s.stats,
    offices: s.stats.offices,
    heat: s.run.heat,
    items: s.items.length,
    steps,
    trace: trace ? log : undefined,
  };
}
