// One sucker's night (docs/02-run-structure.md). Owns the run state, the RNG and
// every node action, and saves after each one, so a reload resumes exactly
// where you were. No DOM: the run screens (src/ui/run/) drive it, and the
// table screens drive `run.ctl`, which has the same shape as free play.
//
// S.screen says what the player is looking at:
//   shrine → offer → map ⇄ (table | reward | encounter | bar | shop | booth | office | walkout) → actEnd → end

import { createRng, restoreRng, makeSeedCode } from '../core/rng.js';
import { createHookBus } from '../core/hooks.js';
import { formatMoney } from '../core/money.js';
import { ITEM_BY_ID, itemsFor, layerOf, busFor } from '../content/items/index.js';
import { quirkInstance } from '../content/quirks.js';
import { BOUNTY_BY_ID, BOUNTY_PAY } from '../content/bounties.js';
import { encounters, securitySweep, ENCOUNTER_BY_ID } from '../content/encounters.js';
import { offers, OFFER_BY_ID } from '../content/offers.js';
import { drinks, DRINK_BY_ID, DRINK_SLOTS } from '../content/drinks.js';
import { generateSucker } from '../content/suckers.js';
import { generateMap, isTable } from './map.js';
import * as inbetween from '../games/inbetween/engine.js';
import { exactRtp } from '../games/slots/engine.js';
import { moodFor, createWalkOut, record, judgeRound, walkOutChance, ROUND_RULES } from './walkout.js';
import {
  ENGINES, HOUSES, START_BANKROLL, CREDIT_LINE, ROPE_SHARE, rowMinimum, nodeMinimum, nodeMaximum, seatFee,
  SESSION, BOSS_SESSION, BOSS_RULES, RATINGS, PICKS, compTier, rollRewards, bossCharms, pickItem,
  shopStock, itemPrice, drinkPrice, REMOVE_PRICE, REROLL_PRICE, BAR, TRIM_SYMBOLS, CHARGED, upgradable,
  BOOTH, HEAT, HEAT_DECAY, BIG_WIN, COUNTING_JUMP, heatState, rowClock,
} from './economy.js';

const KEY = 'havoc:run:v1';
export const WALK_STAKE = 100; // nominal bet for Walk Out rounds; no money changes hands
export const WALK_BETS = ['red', 'black', 'odd', 'even', 'low', 'high', 'dozen:1', 'dozen:2', 'dozen:3'];

export function newRunState(seed, { house = 'starter' } = {}) {
  const rng = createRng(seed);
  return {
    version: 1,
    seed,
    screen: 'shrine',
    sucker: generateSucker(rng.stream('sucker')),
    archetype: 'regular',
    house,
    bankroll: START_BANKROLL,
    markers: 0,
    credit: CREDIT_LINE,
    run: { act: 1, heat: 0 },
    items: [],
    drinks: [],
    effects: {},
    trims: {},
    offers: rng.stream('offer').shuffle(offers.map((o) => o.id)).slice(0, 3),
    offerResult: null,
    map: null,
    at: null,
    done: [],
    clock: -15,
    node: null,
    session: null,
    pit: null,
    spins: [],
    office: null,
    walkout: null,
    turnBacks: 0,
    seenEvents: [],
    shopUses: { remove: 0, reroll: 0 },
    stats: { rounds: 0, wagered: 0, biggestWin: 0, peak: START_BANKROLL, tables: 0, fees: 0, offices: 0, tableNet: 0, rewardCash: 0, bounties: 0 },
    ending: null,
    rng: null,
  };
}

/**
 * @param {Storage|null} storage  localStorage in the browser; null in tests.
 */
export function createRun(storage = globalThis.localStorage ?? null) {
  let S = load(storage);
  let rng = S ? (S.rng ? restoreRng(S.rng) : createRng(S.seed)) : null;

  // ---------- Basics ----------

  function save() {
    if (!S) return;
    S.rng = rng.save();
    S.run.heat = Math.max(0, Math.min(HEAT.office, S.run.heat));
    S.bankroll = Math.max(0, S.bankroll);
    S.stats.peak = Math.max(S.stats.peak, netWorth());
    storage?.setItem(KEY, JSON.stringify(S));
  }

  const house = () => HOUSES.find((h) => h.id === S.house) ?? HOUSES[0];
  const cash = () => (S.session ? S.session.bankroll : S.bankroll);
  const netWorth = () => cash() - S.markers;
  const mapNode = (id) => S.map?.nodes[id];
  const owned = () => new Set(S.items.map((e) => e.id));
  const owns = (id) => S.items.some((e) => e.id === id);
  const name = (id) => ITEM_BY_ID[id]?.name ?? DRINK_BY_ID[id]?.name ?? id;
  const cheats = () => S.items.filter((e) => ITEM_BY_ID[e.id]?.tags.includes('cheat')).map((e) => e.id);
  const runBus = () => busFor(S.items, 'run');

  function fail(msg) {
    throw new Error(msg);
  }

  function giveItem(id, params) {
    if (!ITEM_BY_ID[id]) fail(`Unknown item ${id}`);
    S.items.push({ id, params: params ? { ...ITEM_BY_ID[id].params, ...params } : undefined, state: {}, up: 0 });
  }

  function removeItem(id) {
    const i = S.items.findIndex((e) => e.id === id);
    if (i >= 0) S.items.splice(i, 1);
  }

  function giveDrink(id) {
    if (S.drinks.length >= DRINK_SLOTS) return null;
    const d = id ?? rng.stream('events').pick(drinks).id;
    S.drinks.push(d);
    return d;
  }

  /** Heat gains pass through run:heat (Pit Pass halves them). Losses apply directly. */
  function addHeat(n) {
    if (n <= 0) {
      S.run.heat = Math.max(0, S.run.heat + n);
      return n;
    }
    const heat = { gain: n };
    runBus().fire('run:heat', { heat, run: S.run });
    S.run.heat += heat.gain;
    return heat.gain;
  }

  /** The api encounters and offers act through (src/content/encounters.js). */
  function api() {
    const stream = rng.stream('events');
    return {
      get bankroll() { return S.bankroll; },
      get heatNow() { return S.run.heat; },
      minimum: rowMinimum(mapNode(S.node?.id)?.row ?? 1),
      cash(n) { S.bankroll = Math.max(0, S.bankroll + n); },
      heat: addHeat,
      give: giveItem,
      drink: giveDrink,
      pick: ({ allowOwned, ...filter }) => pickItem(stream, { ...filter, exclude: allowOwned ? new Set() : owned() }),
      marker(n) { S.markers += n; },
      roll: () => stream.next(),
      cheats,
      remove: removeItem,
      name,
      owns,
      money: formatMoney,
      effect(k, v) { S.effects[k] = v; },
    };
  }

  // ---------- Starting a night ----------

  function start(seed = makeSeedCode(createRng(`${Date.now()}`).stream('seed')), opts = {}) {
    S = newRunState(seed, opts);
    rng = createRng(seed);
    save();
    return S;
  }

  function setHouse(id) {
    if (S.screen !== 'shrine') fail('The house is chosen at the shrine');
    if (!HOUSES.some((h) => h.id === id)) fail(`Unknown house ${id}`);
    S.house = id;
    save();
  }

  function lightCandle() {
    if (S.screen !== 'shrine') fail('Not at the shrine');
    S.screen = 'offer';
    S.clock = 0;
    save();
  }

  /** Take one of Gaetano's three opening deals. choice: e.g. a pocket for The Wheel Remembers. */
  function takeOffer(id, choice) {
    if (S.screen !== 'offer' || S.offerResult) fail('No offer on the table');
    if (!S.offers.includes(id)) fail(`Gaetano didn't offer ${id}`);
    const o = OFFER_BY_ID[id];
    if (o.choose === 'pocket' && choice === undefined) fail('Pick a number');
    S.offerResult = { id, text: o.apply(api(), choice) };
    save();
    return S.offerResult.text;
  }

  /** After the Offer: the Main Floor map is drawn (game weights follow the items you hold). */
  function toFloor() {
    if (S.screen !== 'offer' || !S.offerResult) fail('Take an offer first');
    S.map = generateMap(rng.stream('map'), { act: S.run.act, items: S.items });
    S.screen = 'map';
    save();
    officeCheck('map');
  }

  // ---------- The map ----------

  /** Next nodes with what they cost to enter. */
  function choices() {
    if (!S.map) return [];
    const ids = S.at ? mapNode(S.at).next : S.map.start;
    return ids.map((id) => {
      const node = mapNode(id);
      if (!isTable(node) && node.type !== 'boss') return { id, node, cost: 0, ok: true };
      const minimum = nodeMinimum(node, S.bankroll);
      const fee = feeFor(node, minimum);
      const cost = fee + minimum;
      return { id, node, minimum, fee, cost, ok: S.bankroll >= cost };
    });
  }

  function feeFor(node, minimum) {
    const fee = { amount: seatFee(node, minimum) };
    runBus().fire('run:seatFee', { fee, run: S.run });
    return fee.amount;
  }

  /**
   * On the map with nowhere you can afford: Gaetano offers a marker if your credit
   * covers the cheapest seat, otherwise you're Busted.
   */
  function stuck() {
    if (S.screen !== 'map') return null;
    const next = choices();
    if (next.some((c) => c.ok)) return null;
    const need = Math.min(...next.map((c) => c.cost)) - S.bankroll;
    const room = S.credit - S.markers;
    if (room >= need) return { lend: Math.min(room, Math.ceil((need + 500) / 500) * 500) };
    return { busted: true };
  }

  const canScram = () => !!S.map && ['map', 'actEnd'].includes(S.screen) && netWorth() >= house().price;

  function enter(id) {
    if (S.screen !== 'map') fail('Not on the map');
    const c = choices().find((x) => x.id === id);
    if (!c) fail('You can\'t get there from here');
    if (!c.ok) fail(`You need ${formatMoney(c.cost)} to sit down`);
    const node = c.node;
    const move = { decay: HEAT_DECAY };
    runBus().fire('run:move', { move, run: S.run });
    S.run.heat = Math.max(0, S.run.heat - move.decay);
    S.clock = rowClock(node.row);
    if (isTable(node) || node.type === 'boss') sitAt(node, c);
    else if (node.type === 'encounter') {
      const pool = encounters.filter((e) => !S.seenEvents.includes(e.id));
      const ev = S.run.heat >= HEAT.marked ? securitySweep : rng.stream('events').pick(pool.length ? pool : encounters);
      if (ev.id !== 'security') S.seenEvents.push(ev.id);
      S.node = { id, type: 'encounter', event: ev.id, result: null };
      S.screen = 'encounter';
    } else if (node.type === 'bar') {
      const stream = rng.stream('shop');
      const stan = ['strategy_card', 'stans_medal'];
      if (stream.next() < BAR.houseKeyChance) stan.push('house_key');
      S.node = {
        id, type: 'bar',
        drinks: stream.shuffle(drinks.map((d) => d.id)).slice(0, 3),
        stan: stan.filter((x) => !owns(x)),
        tuned: false, trimmed: false, advice: null,
      };
      S.screen = 'bar';
    } else if (node.type === 'shop') {
      S.node = { id, type: 'shop', stock: shopStock(rng.stream('shop'), owned()) };
      S.screen = 'shop';
    } else if (node.type === 'booth') {
      S.node = { id, type: 'booth' };
      S.screen = 'booth';
    }
    save();
  }

  // ---------- Tables ----------

  function sitAt(node, c) {
    const minimum = c.minimum;
    const maximum = node.type === 'boss' ? minimum * 50 : nodeMaximum(node, minimum, S.run.heat);
    S.bankroll -= c.fee;
    S.stats.fees += c.fee;
    S.node = {
      id: node.id, type: node.type, game: node.game, minimum, maximum, fee: c.fee,
      machine: node.machines?.[0] ?? null,
      bounty: node.bounty ? { id: node.bounty, met: false, track: {} } : null,
      result: null, rewards: null, stage: null,
    };
    S.session = ENGINES[node.game].createSession(configFor(node.game), envFor(node.game));
    const e = envFor(node.game);
    e.hooks.fire('session:start', { session: S.session, run: S.run, table: e.table, rng, note: () => {} });
    S.screen = 'table';
  }

  function tableLimits(game) {
    if (S.node && ['table', 'highroller', 'boss'].includes(S.node.type)) return { game, minimum: S.node.minimum, maximum: S.node.maximum };
    return { game, minimum: WALK_STAKE, maximum: WALK_STAKE };
  }

  const nodeQuirk = () => {
    const q = S.node ? mapNode(S.node.id)?.quirk : null;
    return q ? quirkInstance(q) : null;
  };

  /** Session config: limits, caps, the node's quirk, Stan's trims and the items' setup. */
  function configFor(game, { walk = false } = {}) {
    const t = tableLimits(game);
    const boss = S.node?.type === 'boss';
    const caps = walk ? { rounds: 1, minRounds: 1 } : boss ? BOSS_SESSION : SESSION[game];
    const base = { bankroll: walk ? WALK_STAKE * 100 : S.bankroll, minimum: t.minimum, maximum: t.maximum, rounds: caps.rounds, minRounds: caps.minRounds };
    if (game === 'blackjack') Object.assign(base, { rules: boss ? { ...BOSS_RULES } : {}, shoeCards: [], charges: {} });
    if (game === 'roulette') Object.assign(base, { rules: {}, chips: {} });
    if (game === 'slots') Object.assign(base, { machine: walk ? 'standard' : S.node?.machine ?? 'standard', extraLines: [], stripAdds: { ...S.trims }, nudges: 0, holds: 0 });
    if (!walk) nodeQuirk()?.setup?.(base, nodeQuirk());
    for (const it of itemsFor(activeItems(), game)) {
      it.setup?.(base, it);
      if (CHARGED.has(it.family)) for (let i = 0; i < (S.items.find((e) => e.id === it.id)?.up ?? 0); i++) it.setup(base, it);
    }
    if (game === 'blackjack' && !walk) {
      const rules = { ...ENGINES.blackjack.DEFAULT_RULES, ...base.rules };
      S.pit ??= ENGINES.blackjack.createPitShoe({ rng }, ENGINES.blackjack.DEFAULT_RULES);
      if (rules.decks === S.pit.decks && rules.penetration === S.pit.penetration) base.shoe = S.pit;
    }
    return base;
  }

  /** Items in play: all of them, less any the Walk Out has disabled. */
  const activeItems = () => (S.walkout ? S.items.filter((e) => !S.walkout.disabled.includes(e.id)) : S.items);

  /** Hook bus and context for one engine call. `skip`: items that fizzled this action. */
  function envFor(game, log = [], skip = new Set()) {
    const hooks = createHookBus();
    for (const it of itemsFor(activeItems().filter((e) => !skip.has(e.id)), game)) hooks.register(it, layerOf(it));
    const q = S.walkout ? null : nodeQuirk();
    if (q?.hooks) hooks.register(q, 'quirk');
    for (const [id, state] of Object.entries(S.effects)) {
      const d = DRINK_BY_ID[id];
      if (d?.hooks) hooks.register({ ...d, state }, 'consumable');
    }
    return { rng, hooks, run: S.run, table: tableLimits(game), log };
  }

  /** Watched and above: each Cheat item may fizzle for this action. */
  function rollFizzle(game, log) {
    const chance = heatState(S.run.heat).fizzle;
    const skip = new Set();
    if (!chance) return skip;
    for (const it of itemsFor(activeItems(), game)) {
      if (it.tags.includes('cheat') && rng.stream('heat').next() < chance) {
        skip.add(it.id);
        log.push({ type: 'note', text: 'fizzled (Heat)', source: it.name });
      }
    }
    return skip;
  }

  function endEffects() {
    for (const [id, st] of Object.entries(S.effects)) if (st.done) delete S.effects[id];
  }

  function midRound(game) {
    const s = S.session;
    if (!s || s.game !== game) return false;
    if (game === 'slots') return s.phase === 'adjust' || s.freeSpins > 0;
    return s.phase !== 'bet' && s.phase !== 'over';
  }

  /** One table action. Returns { events, log, over, summary } like free play. */
  function act(game, action) {
    const s = S.session;
    if (!s || s.game !== game) fail(`Not seated at ${game}`);
    const log = [];
    const heatBefore = S.run.heat;
    const lastBet = s.lastBet;
    const actionBefore = s.action;
    const skip = rollFizzle(game, log);
    const events = ENGINES[game].apply(s, action, envFor(game, log, skip));
    endEffects();

    // Heat from items is already on S.run.heat; add the table's own sources, then pass the gain through run:heat.
    let gain = S.run.heat - heatBefore;
    S.run.heat = heatBefore;
    for (const e of events) {
      if ((e.type === 'settle' || e.type === 'spin') && e.net >= BIG_WIN * S.node.minimum) {
        gain += 3;
        log.push({ type: 'note', text: '+3 Heat', source: 'Big win' });
      }
    }
    if (game === 'blackjack' && action.type === 'bet' && lastBet && action.amount > COUNTING_JUMP * lastBet) {
      gain += 2;
      log.push({ type: 'note', text: '+2 Heat', source: 'Bet jump' });
    }
    addHeat(gain);

    for (const e of events) {
      if (e.type === 'settle' || e.type === 'spin') {
        S.stats.rounds++;
        S.stats.biggestWin = Math.max(S.stats.biggestWin, e.net);
      }
      if (e.type === 'spin') S.spins = [...S.spins, e.pocket].slice(-12);
    }
    S.stats.wagered += s.action - actionBefore;

    const b = S.node.bounty;
    if (b && !b.met && BOUNTY_BY_ID[b.id].check(b.track, events, s)) {
      b.met = true;
      log.push({ type: 'note', text: `${formatMoney(BOUNTY_PAY * S.node.minimum)} at the end of the session`, source: 'Bounty met' });
    }

    const office = S.run.heat >= HEAT.office && !midRound(game);
    let summary = null;
    if (ENGINES[game].isOver(s) || office) summary = finishSession();
    save();
    return { events, log, over: !!summary, summary };
  }

  function finishSession() {
    const s = S.session;
    const e = envFor(s.game);
    e.hooks.fire('session:end', { session: s, run: S.run, table: e.table, rng, note: () => {} });
    if (s.game === 'blackjack' && s.pit) S.pit = ENGINES.blackjack.takeShoe(s);
    S.bankroll = s.bankroll;
    const n = S.node;
    const bounty = n.bounty?.met ? BOUNTY_PAY * n.minimum : 0;
    S.bankroll += bounty;
    const comp = { action: s.action, bonus: 0 };
    runBus().fire('run:comp', { comp, run: S.run });
    const tier = Math.min(3, compTier(comp.action, n.minimum) + comp.bonus);
    n.result = {
      game: s.game, net: s.net, rounds: s.roundsPlayed, action: s.action, tier, rating: RATINGS[tier], bounty,
      office: S.run.heat >= HEAT.office, boss: n.type === 'boss', beaten: n.type === 'boss' && s.net > 0,
      broke: s.bankroll < n.minimum,
    };
    S.session = null;
    S.stats.tables++;
    S.stats.tableNet += s.net;
    S.stats.bounties += bounty;
    return { ...n.result };
  }

  /** Color Up: leave once the seat rounds are played. */
  function leave(game) {
    const s = S.session;
    if (!s || s.game !== game) return null;
    if (midRound(game)) fail('Finish the round first');
    if (s.roundsPlayed < s.minRounds) fail(`Play ${s.minRounds} rounds before you color up`);
    const summary = finishSession();
    save();
    return summary;
  }

  /** Slot banks offer 2–3 machines: switch freely before the first pull. */
  function switchMachine(id) {
    const s = S.session;
    if (!s || s.game !== 'slots' || s.roundsPlayed > 0 || s.freeSpins > 0) fail('Switch machines before your first pull');
    if (!mapNode(S.node.id).machines.includes(id)) fail('That machine isn\'t in this bank');
    S.node.machine = id;
    S.session = ENGINES.slots.createSession(configFor('slots'), envFor('slots'));
    save();
    return S.session;
  }

  /** After a session: roll the reward pick (and go to the Back Office first if Heat hit 100). */
  function collect() {
    const n = S.node;
    if (S.screen !== 'table' || !n?.result) fail('No session to collect');
    const reward = { count: PICKS[n.result.tier], tierBonus: 0 };
    runBus().fire('run:reward', { reward, run: S.run });
    if (S.effects.champagne) {
      reward.count += 1;
      reward.tierBonus += 1;
      delete S.effects.champagne;
    }
    if (S.effects.tip) {
      reward.tierBonus += 1;
      delete S.effects.tip;
    }
    const legendary = n.type === 'highroller' && !!S.effects.introductions;
    if (legendary) delete S.effects.introductions;
    const minimum = n.game === 'slots' ? n.minimum * 4 : n.minimum;
    n.rewards = rollRewards(rng.stream('rewards'), {
      game: n.game, tier: n.result.tier, minimum, owned: owned(),
      count: reward.count, tierBonus: reward.tierBonus, highRoller: n.type === 'highroller', legendary,
    });
    n.stage = 'pick';
    if (n.result.beaten) n.bossCharms = bossCharms().filter((id) => !owns(id));
    S.screen = 'reward';
    save();
    officeCheck('reward');
  }

  /** Take reward option i, or null to skip. Then Sal's charm if you beat him. */
  function takeReward(i) {
    const n = S.node;
    if (S.screen !== 'reward') fail('No reward to take');
    if (n.stage === 'pick') {
      const opt = i === null ? null : n.rewards[i];
      if (i !== null && !opt) fail('No such reward');
      if (opt?.kind === 'item') giveItem(opt.id, opt.params);
      if (opt?.kind === 'cash') {
        S.bankroll += opt.amount;
        S.stats.rewardCash += opt.amount;
      }
      n.taken = opt;
      if (n.bossCharms?.length) {
        n.stage = 'boss';
        save();
        return;
      }
    } else if (n.stage === 'boss') {
      if (i !== null) giveItem(n.bossCharms[i]);
    }
    completeNode();
  }

  function completeNode() {
    const n = S.node;
    S.done.push(n.id);
    S.at = n.id;
    S.node = null;
    S.screen = n.type === 'boss' ? 'actEnd' : 'map';
    save();
    officeCheck(S.screen);
  }

  /** Leave a non-table node. */
  function leaveNode() {
    if (!['encounter', 'bar', 'shop', 'booth'].includes(S.screen)) fail('Nothing to leave');
    if (S.screen === 'encounter' && !S.node.result) fail('Choose first');
    completeNode();
  }

  // ---------- Encounters ----------

  function choose(i) {
    if (S.screen !== 'encounter' || S.node.result) fail('No choice to make');
    const ev = ENCOUNTER_BY_ID[S.node.event];
    const c = ev.choices[i];
    const a = api();
    const cost = c.cost ?? c.costFn?.(a) ?? 0;
    if (cost > S.bankroll) fail('You can\'t afford that');
    if (c.when && !c.when(a)) fail('Not possible');
    S.node.choice = i;
    S.node.result = c.run(a);
    save();
    return S.node.result;
  }

  // ---------- Stan's Bar ----------

  function spend(amount) {
    if (amount > S.bankroll) fail(`You need ${formatMoney(amount)}`);
    S.bankroll -= amount;
  }

  function buyDrink(id) {
    const price = drinkPrice(id, S.run.act);
    if (S.drinks.length >= DRINK_SLOTS) fail('Your drink slots are full');
    spend(price);
    S.drinks.push(id);
    save();
  }

  function barDrink(id) {
    if (S.screen !== 'bar' || !S.node.drinks.includes(id)) fail('Stan doesn\'t have that');
    buyDrink(id);
  }

  function coolOff() {
    if (S.screen !== 'bar') fail('Not at the Bar');
    if (S.run.heat <= 0) fail('Nobody is watching you');
    spend(BAR.coolOff.price);
    S.run.heat = Math.max(0, S.run.heat - BAR.coolOff.heat);
    save();
  }

  /** Tune-Up: +1 level on a level item (Magnet), or more charges for a Move, Chip or Control. */
  function tuneUp(index) {
    if (S.screen !== 'bar' || S.node.tuned) fail('One Tune-Up per visit');
    const e = S.items[index];
    if (!e || !upgradable(e)) fail('Stan can\'t tune that');
    spend(BAR.tuneUp);
    if (ITEM_BY_ID[e.id].params?.level !== undefined) e.params = { ...ITEM_BY_ID[e.id].params, ...e.params, level: (e.params?.level ?? 1) + 1 };
    else e.up = (e.up ?? 0) + 1;
    S.node.tuned = true;
    save();
  }

  /** Remove one symbol from every reel of every machine for the rest of the night. */
  function trim(symbol) {
    if (S.screen !== 'bar' || S.node.trimmed) fail('One trim per visit');
    if (!TRIM_SYMBOLS.includes(symbol)) fail('Stan won\'t touch that one');
    spend(BAR.trim);
    S.trims[symbol] = (S.trims[symbol] ?? 0) - 1;
    S.node.trimmed = true;
    save();
  }

  function buyStan(id) {
    if (S.screen !== 'bar' || !S.node.stan.includes(id)) fail('Stan doesn\'t have that');
    spend(BAR.items[id]);
    giveItem(id);
    S.node.stan = S.node.stan.filter((x) => x !== id);
    save();
  }

  /** Stan's advice: honest numbers about the night and the row ahead. */
  function advice() {
    if (S.screen !== 'bar') fail('Not at the Bar');
    const price = house().price;
    const lines = [];
    const nw = netWorth();
    if (nw >= price) lines.push('"You have the house money. Most people who stay past that point leave with less."');
    else lines.push(`"You need ${formatMoney(price - nw)} more for the house. Bet bigger where the rules are kind to you, and don't chase."`);
    if (S.run.heat >= HEAT.watched) lines.push(`"They're watching you. Heat ${S.run.heat}. Cheat items start to fail past 25."`);
    if (S.markers) lines.push(`"You owe Gaetano ${formatMoney(S.markers)}. He'll add a quarter to it every act."`);
    const ahead = mapNode(S.node.id).next.map(mapNode).filter((n) => isTable(n));
    const kind = ahead.find((n) => ['la_partage', 'das', 'surrender', 'hot_machine', 'loose_wild', 'extra_line', 'rookie'].includes(n.quirk?.id));
    if (kind) lines.push(`"The ${kind.game} table past here is a friendly one."`);
    S.node.advice = lines.join(' ');
    save();
    return S.node.advice;
  }

  // ---------- Gift Shop ----------

  function buyItem(i) {
    if (S.screen !== 'shop') fail('Not at the Gift Shop');
    const it = S.node.stock.items[i];
    if (!it || it.sold) fail('Sold out');
    spend(itemPrice(it.id, S.run.act));
    giveItem(it.id, it.params);
    it.sold = true;
    save();
  }

  function buyShopDrink(i) {
    if (S.screen !== 'shop') fail('Not at the Gift Shop');
    const d = S.node.stock.drinks[i];
    if (!d || d.sold) fail('Sold out');
    buyDrink(d.id);
    d.sold = true;
    save();
  }

  const removePrice = () => REMOVE_PRICE.base + REMOVE_PRICE.step * S.shopUses.remove;
  const rerollPrice = () => REROLL_PRICE.base + REROLL_PRICE.step * S.shopUses.reroll;

  function sellBack(index) {
    if (S.screen !== 'shop') fail('Not at the Gift Shop');
    if (!S.items[index]) fail('No such item');
    spend(removePrice());
    S.items.splice(index, 1);
    S.shopUses.remove++;
    save();
  }

  function reroll() {
    if (S.screen !== 'shop') fail('Not at the Gift Shop');
    spend(rerollPrice());
    S.shopUses.reroll++;
    S.node.stock = shopStock(rng.stream('shop'), owned());
    save();
  }

  // ---------- Gaetano's Booth ----------

  function borrow(amount) {
    if (!['booth', 'map', 'actEnd'].includes(S.screen)) fail('Gaetano isn\'t here');
    if (amount <= 0 || S.markers + amount > S.credit) fail(`Your credit line is ${formatMoney(S.credit)}`);
    S.markers += amount;
    S.bankroll += amount;
    save();
  }

  function repay(amount) {
    if (S.screen !== 'booth') fail('Repay at the Booth');
    const a = Math.min(amount, S.markers, S.bankroll);
    if (a <= 0) fail('Nothing to repay');
    S.markers -= a;
    S.bankroll -= a;
    save();
  }

  function clearHeat() {
    if (S.screen !== 'booth') fail('Not at the Booth');
    if (S.run.heat <= 0) fail('You have no Heat');
    spend(BOOTH.clearHeat(S.run.act));
    S.run.heat = 0;
    save();
  }

  // ---------- Drinks ----------

  function caps() {
    if (S.node?.type === 'boss') return BOSS_SESSION;
    return S.session ? SESSION[S.session.game] : null;
  }

  /** Drink the i-th held drink. Returns the message, or throws with the reason it can't be used now. */
  function drink(index) {
    const id = S.drinks[index];
    if (!id) fail('No such drink');
    if (S.session && midRound(S.session.game)) fail('Finish the round first');
    if (!['table', 'map', 'reward', 'encounter', 'bar', 'shop', 'booth', 'actEnd'].includes(S.screen)) fail('Not now');
    const session = S.screen === 'table' ? S.session : null;
    const text = DRINK_BY_ID[id].use({ run: S.run, session, caps: caps(), effects: S.effects, recharge: () => recharge(session) });
    S.drinks.splice(index, 1);
    save();
    officeCheck(S.screen);
    return text;
  }

  function recharge(s) {
    const cfg = configFor(s.game);
    if (s.game === 'blackjack') s.charges = { peek: 0, burn: 0, ...cfg.charges };
    if (s.game === 'roulette') s.charges = { ...cfg.chips };
    if (s.game === 'slots') s.charges = { nudge: cfg.nudges, hold: cfg.holds };
  }

  // ---------- The Back Office ----------

  /** Heat 100 outside a table: off to the Back Office, then back to `returnTo`. */
  function officeCheck(returnTo) {
    if (S.run.heat < HEAT.office || S.office || S.session) return;
    S.office = {
      returnTo,
      session: inbetween.createSession({ bankroll: S.bankroll, extraPasses: owns('stans_medal') ? 1 : 0 }, { rng }),
      lastEvents: [],
      taken: [],
    };
    S.stats.offices++;
    S.screen = 'office';
    save();
  }

  function officeAct(action) {
    if (S.screen !== 'office') fail('Not in the Back Office');
    const o = S.office;
    const events = inbetween.apply(o.session, action, { rng });
    o.lastEvents = events;
    S.bankroll = o.session.bankroll;
    if (inbetween.isOver(o.session)) {
      if (!o.session.won) {
        o.taken = cheats();
        for (const id of o.taken) removeItem(id);
      }
      S.run.heat = HEAT.afterOffice;
    }
    save();
    return events;
  }

  function leaveOffice() {
    if (S.screen !== 'office' || !inbetween.isOver(S.office.session)) fail('Carmine isn\'t finished with you');
    S.screen = S.office.returnTo;
    S.office = null;
    save();
  }

  // ---------- Sal's Walk Out ----------

  function scram() {
    if (!canScram()) fail(`Scram needs a net worth of ${formatMoney(house().price)}`);
    const mood = moodFor(netWorth(), house().price, S.turnBacks);
    const w = { ...createWalkOut(mood), from: S.screen, rules: { ...ROUND_RULES }, disabled: [], session: null, history: [], key: false };
    if (mood.extra === 'quirk') w.rules.tiesGoToPlayer = false;
    const stream = rng.stream('walkout');
    const charms = S.items.filter((e) => ITEM_BY_ID[e.id].family === 'charm').map((e) => e.id);
    const rig = S.items.filter((e) => layerOf(ITEM_BY_ID[e.id]) === 'rig').map((e) => e.id);
    if ((mood.extra === 'charmDisabled' || mood.extra === 'gaetanoDeals') && charms.length) w.disabled.push(stream.pick(charms));
    if (mood.extra === 'gaetanoDeals' && rig.length) w.disabled.push(stream.pick(rig));
    if (owns('house_key')) {
      removeItem('house_key');
      w.wins = 1;
      w.key = true;
    }
    S.walkout = w;
    S.screen = 'walkout';
    save();
  }

  /** Rough per-round chance by game, for the odds on screen. */
  function walkOdds() {
    const out = { blackjack: S.walkout?.rules.tiesGoToPlayer === false ? 0.47 : 0.52, roulette: 0.5 };
    try {
      const cfg = configFor('slots', { walk: true });
      const s = ENGINES.slots.createSession(cfg, { rng: createRng('odds') });
      const r = exactRtp(s.reels, s.rows, s.lines, s.paytable);
      out.slots = Math.min(0.95, r.hitRate + r.triggerChance);
    } catch {
      out.slots = 0.45;
    }
    const w = S.walkout;
    const best = Math.max(out.blackjack, out.roulette, out.slots);
    out.overall = w ? walkOutChance(best, w.need - w.wins, w.limit - w.losses) : null;
    return out;
  }

  /** Start a Walk Out round. Roulette needs a bet id from WALK_BETS. */
  function walkRound(game, betId) {
    const w = S.walkout;
    if (S.screen !== 'walkout' || w.phase !== 'play') fail('No Walk Out in progress');
    if (w.session && !ENGINES[w.session.game].isOver(w.session)) fail('Finish this round first');
    const log = [];
    const env = envFor(game, log);
    w.session = ENGINES[game].createSession(configFor(game, { walk: true }), env);
    w.game = game;
    let events;
    if (game === 'blackjack') events = ENGINES.blackjack.apply(w.session, { type: 'bet', amount: WALK_STAKE }, env);
    else if (game === 'roulette') {
      if (!WALK_BETS.includes(betId)) fail('Pick one even-money or dozen bet');
      events = ENGINES.roulette.apply(w.session, { type: 'spin', bets: [{ id: betId, amount: WALK_STAKE }] }, env);
    } else {
      events = ENGINES.slots.apply(w.session, { type: 'pull', lineBet: w.session.unit }, env);
      if (w.session.phase === 'adjust') events.push(...ENGINES.slots.apply(w.session, { type: 'collect' }, env));
    }
    return walkJudge(events, log);
  }

  /** A blackjack decision during a Walk Out hand. */
  function walkAct(action) {
    const w = S.walkout;
    if (!w?.session || w.game !== 'blackjack') fail('No hand in play');
    const log = [];
    const events = ENGINES.blackjack.apply(w.session, action, envFor('blackjack', log));
    return walkJudge(events, log);
  }

  function walkJudge(events, log) {
    const w = S.walkout;
    endEffects();
    const done = events.some((e) => e.type === 'settle' || e.type === 'spin');
    let result = null;
    if (done) {
      result = judgeRound(w.game, events, w.rules);
      w.history.push({ game: w.game, result });
      if (result !== 'replay') record(w, result);
      w.session.phase = 'over';
      if (w.phase === 'over') end(w.result === 'out' ? 'scrammed' : 'cutOff');
    }
    save();
    return { events, log, result };
  }

  function turnBack() {
    const w = S.walkout;
    if (S.screen !== 'walkout' || w.phase !== 'play') fail('No Walk Out in progress');
    if (w.session && !ENGINES[w.session.game].isOver(w.session)) fail('Finish this round first');
    addHeat(15);
    S.turnBacks++;
    S.screen = w.from;
    S.walkout = null;
    save();
    officeCheck(S.screen);
  }

  // ---------- End of the act and the night ----------

  const ropeNeeded = () => Math.round(house().price * ROPE_SHARE);

  /** After Sal: the Velvet Rope into Act 2. Short? Gaetano covers it with a marker if your credit allows. */
  function rope({ borrowGap = false } = {}) {
    if (S.screen !== 'actEnd') fail('Not at the rope');
    const gap = ropeNeeded() - S.bankroll;
    if (gap > 0) {
      if (!borrowGap) return end('rope');
      if (S.markers + gap > S.credit) fail('Gaetano won\'t cover that much');
      S.markers += gap;
      S.bankroll += gap;
    }
    return end('act1');
  }

  function end(id) {
    S.ending = {
      id, bankroll: cash(), markers: S.markers, netWorth: netWorth(), house: house().price,
      clock: S.clock, rows: S.at ? (mapNode(S.at)?.row ?? 0) : 0,
    };
    S.session = null;
    S.screen = 'end';
    save();
    return S.ending;
  }

  /** The table screens' controller: same shape as free play (src/play/freeplay.js). */
  const ctl = {
    mode: 'run',
    get state() { return S; },
    get rng() { return rng; },
    env: (game, log) => envFor(game, log),
    session: (game) => (S.session?.game === game ? S.session : null),
    sit: (game) => (S.session?.game === game ? S.session : fail('No table here')),
    act,
    leave,
    midRound,
    seatedAt: () => S.session?.game ?? null,
    bankroll: cash,
    table: (game) => tableLimits(game),
    owns,
    item: (id) => S.items.find((e) => e.id === id),
    canLeave: (s) => s.roundsPlayed >= s.minRounds,
    machines: () => (S.node ? mapNode(S.node.id)?.machines ?? [] : []),
    canSwitch: () => !!S.session && S.session.game === 'slots' && S.session.roundsPlayed === 0 && !S.session.freeSpins,
    switchMachine,
    dealer: () => (S.node?.type === 'boss' ? { portrait: 'portrait.sal', name: 'Sal', sub: 'Pit boss · Act 1 boss' } : null),
    result: () => S.node?.result ?? null,
    collect,
  };

  return {
    get state() { return S; },
    get rng() { return rng; },
    ctl,
    active: () => !!S && S.screen !== 'end',
    start,
    abandon() {
      S = null;
      storage?.removeItem(KEY);
    },
    house,
    netWorth,
    cash,
    owns,
    name,
    choices,
    stuck,
    canScram,
    setHouse,
    lightCandle,
    takeOffer,
    toFloor,
    enter,
    collect,
    takeReward,
    leaveNode,
    choose,
    encounterApi: api,
    barDrink,
    coolOff,
    tuneUp,
    trim,
    buyStan,
    advice,
    buyItem,
    buyShopDrink,
    sellBack,
    removePrice,
    rerollPrice,
    reroll,
    borrow,
    repay,
    clearHeat,
    drink,
    officeAct,
    leaveOffice,
    scram,
    walkOdds,
    walkRound,
    walkAct,
    turnBack,
    ropeNeeded,
    rope,
    end,
    save,
  };
}

function load(storage) {
  try {
    const raw = storage?.getItem(KEY);
    if (!raw) return null;
    const s = JSON.parse(raw);
    return s?.version === 1 ? s : null;
  } catch {
    return null;
  }
}
