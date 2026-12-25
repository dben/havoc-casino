// One sucker's night (docs/02-run-structure.md). Owns the run state, the RNG and
// every node action, and saves after each one, so a reload resumes exactly
// where you were. No DOM: the run screens (src/ui/run/) drive it, and the
// table screens drive `run.ctl`, which has the same shape as free play.
//
// S.screen says what the player is looking at:
//   shrine → offer → map ⇄ (table | reward | encounter | bar | shop | booth | cage | office | walkout)
//   → actEnd (the Velvet Rope) → map of the next act ... → dawn (after Gaetano's table) → end
// The tutorial night (startTutorial) uses a fixed six-row map with the Offer at row 3
// and the Walk Out at row 6 (screen 'door').

import { createRng, restoreRng, makeSeedCode } from '../core/rng.js';
import { createHookBus } from '../core/hooks.js';
import { formatMoney } from '../core/money.js';
import { ITEMS, ITEM_BY_ID, itemsFor, forGame, layerOf, busFor, mazzoCard } from '../content/items/index.js';
import { quirkInstance } from '../content/quirks.js';
import { BOUNTY_BY_ID, BOUNTY_PAY } from '../content/bounties.js';
import { encounters, securitySweep, collection, ENCOUNTER_BY_ID } from '../content/encounters.js';
import { TERMS_MAX, termsAt, termsClout } from '../content/terms.js';
import { offers, OFFER_BY_ID } from '../content/offers.js';
import { drinks, DRINK_BY_ID, DRINK_SLOTS } from '../content/drinks.js';
import { generateSucker } from '../content/suckers.js';
import { say } from '../content/lines.js';
import { archetypes, ARCHETYPE_BY_ID, unlockProgress, isUnlocked } from '../content/archetypes.js';
import { builds, buildById, buildReady } from '../content/builds.js';
import { saveProfile, loadProfile, tierWon, chooseArchetype, recordPaidPulls, recordSalBeaten, recordFeat, recordSeen, recordNight, recordScene, shownStage } from '../meta/profile.js';
import { feats as FEATS, FEAT_BY_ID, FEAT_CAP } from '../content/feats.js';
import { SCENE_BY_ID } from '../content/scenes.js';
import { rollTwists, twistOf } from '../content/twists.js';
import { cloutFor, respectFor } from '../meta/clout.js';
import { FAVORS, FAVOR_BY_ID, FRIENDLY_LIMIT, LUCKY_CUT, FIX_CAP } from '../content/favors.js';
import { timesMult } from '../core/payout.js';
import { slotsAlwaysOpen } from '../content/blackbook.js';
import { generateMap, tutorialMap, isTable, isTierUp, bankOf, rollGames, GAMES } from './map.js';
import * as inbetween from '../games/inbetween/engine.js';
import * as threecard from '../games/threecard/engine.js';
import { bestMove as pokerMove } from '../games/threecard/policies.js';
import { createWheel, colorOf } from '../games/roulette/wheel.js';
import { MOODS, moodFor, takeHomeOptions, createWalkOut, record, walkRules, walkChance, walkChoice, pairOdds, STAND, standWins } from './walkout.js';
import {
  ENGINES, HOUSES, startBankroll, ropeFor, CREDIT_LINE, actsOf, ROPES, VIG, bossFor, bossMinimum, stakesOf, MAGNET_CAP, rowMinimum, nodeMinimum, nodeMaximum, seatFee,
  SESSION, BOSS_SESSION, SECRET_STAKE, BANK, BOSS_RULES, PIT_RULES, CROUPIER, EXTRA_HAND_HEAT, CHEAT_HEAT, CAUGHT, RATING_AT, RATINGS, PICKS, compTier, rollRewards, bossCharms, pickItem, randomPocket,
  shopStock, itemPrice, drinkPrice, isOpen, REMOVE_PRICE, REROLL_PRICE, BAR, TRIM_SYMBOLS, CHARGED, upgradable,
  BOOTH, CAGE, CASH_TABLE, CHARM_SLOTS, ACTIVE_SLOTS, LIMITED, HEAT, HEAT_DECAY, BIG_WIN, COUNTING_JUMP, heatState, rowClock, dawnClock, ACT_MINUTES, OFFICE_MARKER, milestoneList,
} from './economy.js';

const KEY = 'havoc:run:v2';
// Chosen so Frankie's first blackjack hand is a natural.
export const TUTORIAL_SEED = 'FRANKIE-12';
const NOMINAL_STAKE = 100; // table limits away from a table node
/** Gaetano's rope deals (docs/deals.md). */
export const DEALS = { pawn: 'The Pawn', favor: 'The Favor', partnership: 'The Partnership' };
export const DEAL_REACH = 2; // most he'll waive past your credit, in the act's boss base minimums
export const DEAL_HEAT = 40; // The Favor
export const DEAL_CUT = 0.25; // The Partnership

export function newRunState(seed, { house = 'starter', tutorial = false, games = null, twists = null } = {}) {
  const rng = createRng(seed);
  const sucker = generateSucker(rng.stream('sucker'));
  return {
    version: 2,
    seed,
    tutorial,
    screen: 'shrine',
    sucker: tutorial ? { name: 'Frankie Russo', job: 'a forklift driver', house: 'a single-wide trailer', cause: 'the dog track' } : sucker,
    archetype: 'regular',
    house,
    bankroll: startBankroll(house),
    markers: 0,
    credit: Math.round(CREDIT_LINE * stakesOf(house)),
    run: { act: 1, heat: 0, row: 0, actStart: startBankroll(house), housePrice: HOUSES.find((h) => h.id === house)?.price ?? HOUSES[0].price },
    items: [],
    drinks: [],
    effects: {},
    trims: {},
    offers: rng.stream('offer').shuffle(offers.map((o) => o.id)).slice(0, 3),
    offerResult: null,
    // Games open tonight, rolled when the candle is lit (src/run/map.js). Null in the tutorial and older saves: all five.
    games,
    // The bosses' rules tonight, shown from 8 PM (src/content/twists.js). Empty in the tutorial, missing in older saves: the original rules.
    twists: twists ?? (tutorial ? {} : rollTwists(rng.stream('twists'))),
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
    // Set by a Turn Back: no Scram until another node is completed (survives act changes and reloads).
    scramLock: false,
    seenEvents: [],
    shopUses: { remove: 0, reroll: 0 },
    safe: { amount: 0, at: null },
    milestones: [],
    bosses: {},
    acts: [],
    dawn: null,
    stats: { rounds: 0, wagered: 0, biggestWin: 0, peak: startBankroll(house), tables: 0, fees: 0, offices: 0, tableNet: 0, rewardCash: 0, bounties: 0, vig: 0 },
    ending: null,
    // Feats (src/content/feats.js): done before tonight (from the profile), done tonight (kept at the end), and tonight's counters.
    known: [],
    feats: [],
    featTrack: {},
    // Black Book nodes bought before tonight (src/content/blackbook.js).
    book: [],
    // The corruption stage the casino shows tonight, and past suckers who might turn up (one per act).
    stage: 0,
    formers: [],
    cameos: {},
    // The Last Stand at the rope, once a night: null, then its game (src/run/walkout.js, STAND).
    stand: null,
    // Gaetano's Favor (src/content/favors.js): { id, stage: 'held' | 'owed', pocket? }, one at a time.
    favor: null,
    // A message for the next screen (a favor coming due at the rope, say). The screen clears it.
    notice: null,
    // Character scenes played tonight, by key (src/content/scenes.js).
    scenesShown: [],
    rng: null,
  };
}

/**
 * @param {Storage|null} storage  localStorage in the browser; null in tests.
 */
export function createRun(storage = globalThis.localStorage ?? null, {
  buildTest = new URLSearchParams(globalThis.location?.search).get('builds') === '1',
  // Every feat item open from the first night (the sim's ceiling line).
  unlockAll = false,
} = {}) {
  const saveKey = buildTest ? KEY + ':builds' : KEY;
  let S = load(storage, saveKey);
  let rng = S ? (S.rng ? restoreRng(S.rng) : createRng(S.seed)) : null;

  // ---------- Basics ----------

  function save() {
    if (!S) return;
    S.rng = rng.save();
    S.run.housePrice ??= house().price;
    if (S.markers > 0) S.stats.borrowed = true;
    S.run.heat = Math.max(0, Math.min(owns('mirror_shades') ? HEAT.marked - 1 : HEAT.office, S.run.heat));
    S.bankroll = Math.max(0, S.bankroll);
    S.stats.peak = Math.max(S.stats.peak, netWorth());
    if (!S.tutorial) {
      for (const m of milestoneList(house().price)) {
        if (S.stats.peak >= m.at && !S.milestones.some((x) => x.id === m.id)) S.milestones.push({ id: m.id, label: m.label, clock: S.clock });
      }
    }
    storage?.setItem(saveKey, JSON.stringify(S));
  }

  const house = () => HOUSES.find((h) => h.id === S.house) ?? HOUSES[0];
  /** The night's stake multiplier (docs/02-run-structure.md, house tiers). */
  const stakes = () => house().stakes ?? 1;
  const cash = () => (S.session ? S.session.bankroll : S.bankroll);
  const netWorth = () => cash() + S.safe.amount - S.markers;
  const mapNode = (id) => S.map?.nodes[id];
  const actNo = () => S.run.act;
  /** Acts tonight: 3, or 4 at the Estate (the Penthouse). */
  const acts = () => actsOf(S.house);
  const boss = () => bossFor(actNo(), acts());
  const owned = () => new Set(S.items.map((e) => e.id));
  const owns = (id) => S.items.some((e) => e.id === id);
  const name = (id) => ITEM_BY_ID[id]?.name ?? DRINK_BY_ID[id]?.name ?? id;
  const cheats = () => S.items.filter((e) => ITEM_BY_ID[e.id]?.tags.includes('cheat')).map((e) => e.id);
  const runBus = () => busFor(S.items, 'run');
  /** A Black Book node bought before tonight. The tutorial plays without the book. */
  const book = (id) => !!S?.book?.includes(id);
  /** Gaetano's Terms (src/content/terms.js): is tonight's level at least n? */
  const terms = (n) => termsAt(S?.terms, n);
  /** Stakes for table minimums: the house's, raised by Terms 8. */
  const tableStakes = () => stakes() * (terms(8) ? 1.25 : 1);
  /** A boss's share of your bankroll as its minimum: 10%, or 15% under Terms 9. */
  const bossShare = () => (terms(9) ? 0.15 : 0.1);
  const charmSlots = () => CHARM_SLOTS + (book('deep_pockets') ? 1 : 0) + (book('deeper_pockets') ? 1 : 0) - (terms(12) ? 1 : 0);
  const drinkSlots = () => DRINK_SLOTS + (book('coat_check') ? 1 : 0);
  const shopPrice = (price) => {
    const p = book('shop_friend') ? price * 0.9 : price;
    return Math.round((terms(5) ? p * 1.2 : p) / 10) * 10;
  };
  /** Is an item or drink in tonight's pool: open from the start, or opened by a feat on an earlier night. */
  const openPool = (def) => isOpen(def, unlockAll ? 'all' : new Set(S.known ?? []), S.stage ?? 0);
  /** The games open tonight. */
  const games = () => S.games ?? GAMES;
  const plays = (game) => games().includes(game);
  /** Can this item do anything at tonight's regular tables? */
  const playsItem = (def) => def.game === 'any' || games().some((g) => forGame(def, g));
  /** What rewards, encounters and offers draw from: tonight's pool, for the open games. */
  const inPlay = (def) => openPool(def) && playsItem(def);
  /** Can it help from act `from` on, counting the bosses? They play their own game even when it's closed. */
  const helpsFrom = (def, from) => playsItem(def)
    || Array.from({ length: Math.max(0, acts() - from + 1) }, (_, i) => bossFor(from + i, acts()).game).some((g) => forGame(def, g));
  const openDrinks = () => drinks.filter(openPool);
  /** Profile writes are off for build tests (and for the sim, which has no storage). */
  const keeps = () => !!storage && !S.buildTest;
  /** Items the player has now seen, for the Collection. */
  function discover(ids) {
    if (keeps()) recordSeen(ids.filter(Boolean), storage);
  }

  /**
   * Check the feats for one trigger (src/content/feats.js). Feats done tonight are noted
   * quietly; the night's ending reveals and keeps the first FEAT_CAP of them. Returns the new feats.
   */
  function featCheck(trigger, ctx = {}) {
    S.featTrack ??= {};
    S.feats ??= [];
    const done = new Set([...(S.known ?? []), ...S.feats]);
    const fresh = [];
    for (const f of FEATS) {
      if (f.trigger !== trigger) continue;
      // Counters still run after the feat is done, so a feat's check never depends on order.
      const hit = f.check({ S, track: S.featTrack, ...ctx });
      if (!hit || done.has(f.id)) continue;
      S.feats.push(f.id);
      fresh.push(f);
    }
    return fresh;
  }

  function fail(msg) {
    throw new Error(msg);
  }

  /**
   * Charms fill 6 slots; Moves, Chips and Controls 3 per game (docs/08-run-items.md).
   * Returns the indices of owned items an incoming item would compete with when full, else null.
   */
  function slotClash(id) {
    const def = ITEM_BY_ID[id];
    if (!def) return null;
    const same = (e) => {
      const d = ITEM_BY_ID[e.id];
      if (def.family === 'charm') return d.family === 'charm';
      if (LIMITED.has(def.family)) return LIMITED.has(d.family) && d.game === def.game;
      return false;
    };
    const limit = def.family === 'charm' ? charmSlots() : LIMITED.has(def.family) ? ACTIVE_SLOTS : Infinity;
    const idx = S.items.map((e, i) => (same(e) ? i : -1)).filter((i) => i >= 0);
    return idx.length >= limit ? idx : null;
  }

  /** Add an item. When its slots are full, `replace` names the owned item (index) it pushes out. */
  function giveItem(id, params, { replace } = {}) {
    if (!ITEM_BY_ID[id]) fail(`Unknown item ${id}`);
    discover([id]);
    const clash = slotClash(id);
    if (clash) {
      if (replace === undefined || !clash.includes(replace)) fail(ITEM_BY_ID[id].family === 'charm' ? `Your ${charmSlots()} charm slots are full` : `You carry ${ACTIVE_SLOTS} of those for this game already`);
      S.items.splice(replace, 1);
    }
    S.items.push({ id, params: params ? { ...ITEM_BY_ID[id].params, ...params } : undefined, state: {}, up: 0 });
  }

  /** For encounters: give if there's room, else note it and give nothing. */
  function giveIfRoom(id, params) {
    if (slotClash(id)) {
      if (S.node) S.node.note = `No room for the ${name(id)}: your slots are full.`;
      return false;
    }
    giveItem(id, params);
    return true;
  }

  function removeItem(id) {
    const i = S.items.findIndex((e) => e.id === id);
    if (i >= 0) S.items.splice(i, 1);
  }

  function giveDrink(id) {
    if (S.drinks.length >= drinkSlots()) return null;
    const d = id ?? rng.stream('events').pick(openDrinks()).id;
    S.drinks.push(d);
    discover([d]);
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
    if (owns('mirror_shades')) S.run.heat = Math.min(HEAT.marked - 1, S.run.heat);
    return heat.gain;
  }

  /**
   * A past sucker turns up (docs/10-gaetano-and-story.md, "Former players"): at most one an act,
   * at the Bar, a slot bank or an encounter. `chance` is skipped for encounters, which choose it.
   */
  function cameo(chance = 1) {
    S.cameos ??= {};
    const left = (S.formers ?? []).filter((f) => !f.seen);
    if (!left.length || S.cameos[actNo()]) return null;
    const stream = rng.stream('former');
    if (stream.next() >= chance) return null;
    const f = stream.pick(left);
    f.seen = true;
    S.cameos[actNo()] = true;
    const a = ARCHETYPE_BY_ID[f.archetype] ?? ARCHETYPE_BY_ID.regular;
    return { ...f, portrait: a.portrait, line: say(`former.${f.ending}`, `${S.seed}|${f.name}`) || say('former.busted', f.name) };
  }
  const cameoOpen = () => (S.formers ?? []).some((f) => !f.seen) && !S.cameos?.[actNo()];

  /** The api encounters and offers act through (src/content/encounters.js). */
  function api() {
    const stream = rng.stream('events');
    return {
      get bankroll() { return S.bankroll; },
      get heatNow() { return S.run.heat; },
      minimum: rowMinimum(mapNode(S.node?.id)?.row ?? 1, actNo(), stakes()),
      act: actNo(),
      cash(n) { S.bankroll = Math.max(0, S.bankroll + n); },
      heat: addHeat,
      give: giveIfRoom,
      drink: giveDrink,
      pick: ({ allowOwned, ...filter }) => pickItem(stream, { ...filter, open: inPlay, exclude: allowOwned ? new Set() : owned() }),
      plays,
      marker(n) { S.markers += n; },
      roll: () => stream.next(),
      cheats,
      charms: () => S.items.filter((e) => ITEM_BY_ID[e.id]?.family === 'charm' && !ITEM_BY_ID[e.id].tags.includes('boss')).map((e) => e.id),
      rigs: () => S.items.filter((e) => layerOf(ITEM_BY_ID[e.id]) === 'rig').map((e) => e.id),
      remove: removeItem,
      name,
      owns,
      money: formatMoney,
      effect(k, v) { S.effects[k] = v; },
      stage: S.stage ?? 0,
      former: S.node?.former ?? null,
      cameoOpen,
      forced: !!S.node?.forced,
    };
  }

  // ---------- Starting a night ----------

  function start(seed = makeSeedCode(createRng(`${Date.now()}`).stream('seed')), opts = {}) {
    S = newRunState(seed, opts);
    S.nightStart = S.bankroll; // the house's bankroll; applyHouse() resets it if the house changes
    rng = createRng(seed);
    // Not part of the seeded state: the profile's last pick (if still unlocked) and an id for this night's pull count.
    if (!S.tutorial) {
      const p = loadProfile(storage);
      S.buildTest = buildTest;
      S.buildPool = builds.filter(b => S.buildTest || buildReady(b, p)).map(b => b.id);
      if (isUnlocked(p.archetype, p)) S.archetype = p.archetype;
    }
    // Feats done on earlier nights open their items tonight. Build test nights open everything.
    const p = loadProfile(storage);
    S.known = Object.keys(p.feats ?? {}).filter((id) => FEAT_BY_ID[id]);
    if (S.buildTest) S.known = FEATS.map((f) => f.id);
    S.book = S.tutorial ? [] : [...(p.book ?? [])];
    if (!S.tutorial) {
      S.stage = shownStage(p.corruption ?? 0);
      S.formers = (p.history ?? []).slice(0, 8).map((x) => ({ name: x.name, job: x.job, archetype: x.archetype, ending: x.ending, won: x.won }));
    }
    S.nightId = `${seed}:${Date.now().toString(36)}`;
    save();
    return S;
  }

  /** The tutorial night: Frankie, the trailer, a fixed six-row map. Starts on the map. */
  function startTutorial(seed = TUTORIAL_SEED) {
    start(seed, { house: 'trailer', tutorial: true });
    S.map = tutorialMap();
    S.screen = 'map';
    S.clock = 0;
    save();
    return S;
  }

  function setHouse(id) {
    if (S.screen !== 'shrine') fail('The house is chosen at the shrine');
    if (!HOUSES.some((h) => h.id === id && !h.hidden)) fail(`Unknown house ${id}`);
    const open = houseChoices().find((h) => h.id === id);
    if (!open?.unlocked) fail(`Win ${HOUSES.find((h) => h.tier === open.tier - 1)?.name ?? 'the house below'} with ${archetype().name} first`);
    applyHouse(id);
    save();
  }

  /** Set the night's house, with its credit line and price. */
  function applyHouse(id) {
    S.house = id;
    S.credit = Math.round(CREDIT_LINE * stakes());
    S.run.housePrice = house().price;
    // Chosen at the shrine, before anything is spent: the night starts at this house's bankroll.
    S.bankroll = S.run.actStart = S.stats.peak = S.nightStart = startBankroll(id);
  }

  const archetype = () => ARCHETYPE_BY_ID[S.archetype] ?? ARCHETYPE_BY_ID.regular;

  /** The shrine's houses, each open once this archetype has won the tier below. Build tests open all. */
  function houseChoices() {
    const won = tierWon(loadProfile(storage), S.archetype);
    return HOUSES.filter((h) => !h.hidden).map((h) => ({
      id: h.id, name: h.name, price: h.price, tier: h.tier, stakes: h.stakes,
      unlocked: !!S.buildTest || h.tier <= won + 1, chosen: S.house === h.id,
    }));
  }

  /**
   * Gaetano's Terms at the shrine: open once this character has won the Estate (tier 4).
   * You can take any level up to one past the highest this character has won.
   */
  function termsChoice() {
    const p = loadProfile(storage);
    const open = !S.tutorial && (!!S.buildTest || tierWon(p, S.archetype) >= 4);
    const won = p.termsWon?.[S.archetype] ?? 0;
    return { open, won, max: open ? (S.buildTest ? TERMS_MAX : Math.min(TERMS_MAX, won + 1)) : 0, level: S.terms ?? 0 };
  }

  function setTerms(level) {
    if (S.screen !== 'shrine') fail('Terms are agreed at the shrine');
    const c = termsChoice();
    if (!Number.isInteger(level) || level < 0 || level > c.max) fail(c.open ? `Terms up to ${c.max}` : 'Win the Estate with this character first');
    S.terms = level;
    save();
  }

  /** The shrine's archetype list: each with its unlock progress from the profile. */
  function archetypeChoices() {
    const p = loadProfile(storage);
    // Build test nights open every archetype too; nothing is saved.
    const open = (a) => (S.buildTest ? { ...unlockProgress(a, p), unlocked: true } : unlockProgress(a, p));
    return archetypes.map((a) => ({ ...a, ...open(a), chosen: a.id === archetype().id }));
  }

  /** Pick an unlocked archetype at the shrine. Remembered in the profile for the next night. */
  function setArchetype(id) {
    if (S.screen !== 'shrine') fail('The archetype is chosen at the shrine');
    if (S.tutorial) fail('Frankie is who Frankie is');
    if (!ARCHETYPE_BY_ID[id]) fail(`Unknown archetype ${id}`);
    if (!S.buildTest && !isUnlocked(id, loadProfile(storage))) fail(`${ARCHETYPE_BY_ID[id].name} is locked`);
    S.archetype = id;
    if (!S.buildTest) chooseArchetype(id, storage);
    S.terms = Math.min(S.terms ?? 0, termsChoice().max);
    // A house this character hasn't opened yet falls back to the highest one it has.
    if (!houseChoices().find((h) => h.chosen)?.unlocked) applyHouse(houseChoices().filter((h) => h.unlocked).at(-1).id);
    save();
  }

  /** Leave the shrine. The archetype's kit and Heat are granted here, once, before Gaetano's Offer. */
  function lightCandle() {
    if (S.screen !== 'shrine') fail('Not at the shrine');
    const a = archetype();
    if (!S.archetypeGranted) {
      S.games ??= rollGames(rng.stream('floor'), [...(a.home ? [a.home] : []), ...(slotsAlwaysOpen(S.book) ? ['slots'] : [])]);
      // An offer for a closed game gives way to one that works tonight.
      const works = (id) => !OFFER_BY_ID[id].games || OFFER_BY_ID[id].games.some(plays);
      const spare = rng.stream('offer').shuffle(offers.map((o) => o.id)).filter((id) => works(id) && !S.offers.includes(id));
      S.offers = S.offers.map((id) => (works(id) ? id : spare.shift()));
      for (const id of a.start) giveItem(id);
      if (a.startingHeat) S.run.heat = a.startingHeat;
      if (terms(4)) S.run.heat += 10;
      S.archetypeGranted = true;
      grantBook();
    }
    S.screen = 'offer';
    S.clock = 0;
    save();
  }

  /** The Black Book's starting kit, granted with the archetype's. Skips what you already hold. */
  function grantBook() {
    const stream = rng.stream('book');
    const give = (id, params) => { if (id && !owns(id) && !slotClash(id)) giveItem(id, params); };
    const seed = ['seed_1', 'seed_2', 'seed_3'].filter(book).length * 1000;
    S.bankroll += seed;
    S.run.actStart = S.bankroll;
    if (book('pocket_chart')) give('strategy_card');
    if (book('dealers_habit')) give('peek');
    if (book('count_book')) give('count_book');
    if (book('lodestone')) give('magnet', { pocket: randomPocket(stream), level: 1 });
    if (book('old_deck')) give(pickItem(stream, { family: 'shoe', rarity: 'common', open: openPool, exclude: owned() }));
    if (book('one_for_road')) giveDrink(stream.pick(openDrinks()).id);
    if (book('lemon_squeezer')) S.trims.lemon = (S.trims.lemon ?? 0) - 1;
    // Old Friends (keystone): a choice of 1 of 3 uncommon charms, offered on the first map.
    if (book('old_friends')) {
      const options = [];
      for (let i = 0; i < 3; i++) {
        const id = pickItem(stream, { family: 'charm', rarity: 'uncommon', open: inPlay, exclude: new Set([...owned(), ...options]) });
        if (id) options.push(id);
      }
      if (options.length) S.friends = { options };
    }
  }

  const mapOpts = () => ({
    act: actNo(), acts: acts(), games: games(), items: S.items, prize: rng.stream('prize'), ...(archetype().noHighRoller ? { noHighRoller: archetype().noHighRoller } : {}),
    ...(terms(14) ? { noLastBar: true } : {}), ...(terms(7) ? { doubleQuirk: true } : {}),
  });

  function buildChoices() {
    if (S.tutorial || !S.buildPool) return [];
    return builds.map(b => ({
      ...b, unlocked: S.buildPool.includes(b.id), terms: b.terms ?? '',
      starter: ITEM_BY_ID[b.starter], partner: ITEM_BY_ID[b.partner],
      // Its items need a game that's closed tonight.
      closed: !playsItem(ITEM_BY_ID[b.starter]),
    }));
  }

  function takeBuild(id) {
    if (S.screen !== 'offer' || S.offerResult) fail('No offer on the table');
    const b = buildChoices().find(b => b.id === id && b.unlocked);
    if (!b) fail('Build unavailable');
    if (b.closed) fail(`${b.name} needs a game that's closed tonight`);
    giveItem(b.starter.id);
    if (b.heat) addHeat(b.heat);
    if (b.loan) {
      S.bankroll += b.loan;
      S.markers += b.loan;
    }
    S.build = id;
    S.offerResult = { id: 'build:' + id, text: `${b.starter.name} is yours. Earn Silver or Gold to see ${b.partner.name}.` };
    save();
    return S.offerResult.text;
  }

  function unlockBuilds() {
    // A table you were caught at doesn't count as finished.
    if (!storage || S.tutorial || S.buildTest || S.node.result?.caught) return;
    const profile = loadProfile(storage);
    const earned = builds.filter(b => b.earned?.(S) && !buildReady(b, profile));
    if (!earned.length) return;
    profile.builds ??= {};
    for (const b of earned) profile.builds[b.id] = true;
    (S.node.unlocks ??= []).push(...earned.map(b => b.name));
    saveProfile(profile, storage);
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
    if (S.tutorial) {
      completeNode();
      return;
    }
    S.map = generateMap(rng.stream('map'), mapOpts());
    markOpenHand();
    S.screen = 'map';
    save();
    officeCheck('map');
  }

  // ---------- The map ----------

  /** Old Friends: take one of the three charms (or null to pass). Needs a free charm slot. */
  function takeFriend(id) {
    if (!S.friends) fail('No old friends waiting');
    if (id !== null) {
      if (!S.friends.options.includes(id)) fail('Not one of the three');
      if (slotClash(id)) fail('Your charm slots are full');
      giveItem(id);
      discover([id]);
    }
    S.friends = null;
    save();
  }

  /** Open Hand (keystone): one regular blackjack table per act deals both dealer cards face up. */
  function markOpenHand() {
    if (!book('open_hand')) return;
    const tables = Object.values(S.map.nodes).filter((n) => n.type === 'table' && n.game === 'blackjack')
      .sort((a, b) => a.row - b.row || a.col - b.col);
    if (tables.length) rng.stream('book').pick(tables).openHand = true;
  }

  /** Next nodes with what they cost to enter. */
  function choices() {
    if (!S.map) return [];
    const ids = S.at ? mapNode(S.at).next : S.map.start;
    return ids.map((id) => {
      const node = mapNode(id);
      if (!isTable(node) && node.type !== 'boss') return { id, node, cost: 0, ok: true };
      const minimum = nodeMinimum(node, S.bankroll, actNo(), tableStakes(), bossShare());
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

  /** After a Turn Back, Sal won't see you again until you've finished another node. */
  const scramLocked = () => !!S?.scramLock;
  const canScram = () => !!S.map && !S.tutorial && ['map', 'actEnd'].includes(S.screen) && !scramLocked() && netWorth() >= house().price;

  function enter(id) {
    if (S.screen !== 'map') fail('Not on the map');
    const c = choices().find((x) => x.id === id);
    if (!c) fail('You can\'t get there from here');
    if (!c.ok) fail(`You need ${formatMoney(c.cost)} to sit down`);
    const node = c.node;
    const move = { decay: (terms(6) ? 1 : HEAT_DECAY) + (book('off_the_books') ? 1 : 0) };
    runBus().fire('run:move', { move, run: S.run });
    S.items = S.items.filter((e) => !e.state?.gone); // the Ice Swan has melted
    S.run.heat = Math.max(0, S.run.heat - move.decay);
    S.clock = rowClock(node.row, actNo());
    S.run.row = node.row;
    S.run.rows = S.map?.rows ?? 10;
    if (isTable(node) || node.type === 'boss') sitAt(node, c);
    else if (node.type === 'offer') {
      S.node = { id, type: 'offer' };
      S.screen = 'offer';
    } else if (node.type === 'walkout') {
      S.node = { id, type: 'walkout' };
      S.screen = 'door';
    } else if (node.type === 'cage') {
      S.node = { id, type: 'cage', deposited: false };
      S.screen = 'cage';
    }
    else if (node.type === 'encounter') {
      const pool = encounters.filter((e) => !S.seenEvents.includes(e.id));
      const a = api();
      const fits = (e) => (!e.acts || e.acts.includes(actNo())) && (e.stage ?? 0) <= (S.stage ?? 0) && (!e.available || e.available(a));
      const open = pool.filter(fits);
      // A Word with the Pit Boss: his errand comes before anything else, even a security sweep.
      const due = S.favor?.id === 'pit_boss' && S.favor.stage === 'owed';
      const ev = due ? ENCOUNTER_BY_ID.errand
        : S.run.heat >= HEAT.marked || (terms(13) && rng.stream('terms').next() < 0.25) ? securitySweep
          : rng.stream('events').pick(open.length ? open : encounters.filter(fits));
      if (ev.id !== 'security') S.seenEvents.push(ev.id);
      S.node = { id, type: 'encounter', event: ev.id, result: null, ...(due ? { forced: true } : {}) };
      if (ev.former) S.node.former = cameo();
      S.screen = 'encounter';
    } else if (node.type === 'bar') {
      const stream = rng.stream('shop');
      const stan = ['strategy_card', 'stans_medal'].filter((x) => helpsFrom(ITEM_BY_ID[x], actNo()));
      if (stream.next() < BAR.houseKeyChance) stan.push('house_key');
      S.node = {
        id, type: 'bar',
        drinks: stream.shuffle(openDrinks().map((d) => d.id)).slice(0, 3),
        stan: stan.filter((x) => !owns(x)),
        tuned: false, trimmed: false, advice: null,
      };
      if (S.tutorial && !owns('strategy_card')) {
        giveItem('strategy_card');
        S.node.gift = 'strategy_card';
        S.node.stan = S.node.stan.filter((x) => x !== 'strategy_card');
      }
      if (!S.tutorial) S.node.former = cameo(0.6);
      S.screen = 'bar';
      discover([...S.node.drinks, ...S.node.stan]);
      featCheck('bar');
    } else if (node.type === 'shop') {
      S.node = { id, type: 'shop', stock: giftStock({ extra: owns('matchbook') ? 1 : 0 }) };
      discover([...S.node.stock.items.map((x) => x.id), ...S.node.stock.drinks.map((x) => x.id)]);
      S.screen = 'shop';
    } else if (node.type === 'booth') {
      S.node = { id, type: 'booth', favors: S.tutorial ? [] : rng.stream('favor').shuffle(FAVORS.filter((f) => !f.game || plays(f.game)).map((f) => f.id)).slice(0, 2), favorTaken: false };
      // From stage 2 (Under New Management), one piece of his own collection, free to take.
      const made = S.tutorial || (S.stage ?? 0) < 2 ? [] : ITEMS.filter((it) => it.rarity === 'made' && !owns(it.id));
      if (made.length) S.node.made = rng.stream('favor').pick(made).id;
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
      ...(node.game === 'slots' ? { cabinet: 0, machine: bankOf(node)[0].machine } : { machine: null }),
      bounty: node.bounty ? { id: node.bounty, met: false, track: {} } : null,
      result: null, rewards: null, stage: null,
      ...(node.prize ? { prize: node.prize } : {}),
      ...(node.openHand ? { openHand: true } : {}),
      ...(node.boss ? { boss: node.boss } : {}),
    };
    if (node.type === 'boss') S.node.bossState = bossPick({ id: node.boss ?? boss().id });
    // A held Favor that fires at the next (regular) table.
    if (S.favor?.stage === 'held' && node.type !== 'boss') {
      if (S.favor.id === 'friendly_dealer' && node.game === 'blackjack') { S.node.friendly = true; S.favor = null; }
      else if (S.favor.id === 'lucky_table') { S.node.lucky = true; S.favor = null; }
    }
    if (node.game === 'roulette' && node.type !== 'boss' && !S.tutorial) S.node.croupier = croupier();
    if (node.game === 'slots' && node.type !== 'boss' && !S.tutorial) S.node.former = cameo(0.4);
    S.session = ENGINES[node.game].createSession(configFor(node.game), envFor(node.game));
    S.session.cheats = !S.tutorial;
    const e = envFor(node.game);
    e.hooks.fire('session:start', { session: S.session, run: S.run, table: e.table, rng, note: () => {} });
    S.screen = 'table';
    // Can't afford a single round here (extra slot lines raise the cheapest pull): over at once.
    if (ENGINES[node.game].isOver(S.session)) finishSession();
  }

  /** A roulette croupier's hidden habit and the spins already on the table's board. */
  function croupier() {
    const stream = rng.stream('croupier');
    const wheel = createWheel();
    const center = stream.pick(wheel).pocket;
    const pockets = [center, ...ENGINES.roulette.wheelNeighbors({ wheel }, center, (CROUPIER.sector - 1) / 2)];
    const bias = { pockets, weight: CROUPIER.weight };
    const weights = ENGINES.roulette.withBias({ wheel, bias }, wheel.map((p) => p.weight));
    const board = Array.from({ length: book('long_memory') ? 60 : CROUPIER.board }, () => wheel[stream.weighted(weights)].pocket);
    return { bias, board };
  }

  function tableLimits(game) {
    if (S.node && ['table', 'highroller', 'boss', 'secret'].includes(S.node.type)) return { game, minimum: S.node.minimum, maximum: S.node.maximum, type: S.node.type };
    return { game, minimum: NOMINAL_STAKE, maximum: NOMINAL_STAKE };
  }

  /**
   * The boss's move before each round, under their original rules (src/content/twists.js).
   * Valentina names a pocket that pays nothing, often one you've rigged.
   * Gaetano pockets one of your charms for the hand.
   */
  function bossPick(st) {
    const stream = rng.stream('boss');
    const twist = twistOf(S, st.id).id;
    if (twist === 'val_number') {
      const mine = S.items.map((e) => e.params?.pocket).filter((p) => p !== undefined);
      return { id: st.id, pocket: mine.length && stream.next() < 0.5 ? stream.pick(mine) : randomPocket(stream) };
    }
    if (twist === 'gae_charm') {
      // Charms only: he never touches the cards in his own deck.
      const pool = itemsFor(S.items, boss().game).filter((it) => it.game === 'any' && it.hooks && !it.tags.includes('run'));
      return { id: st.id, taken: pool.length ? stream.pick(pool).id : null };
    }
    return { id: st.id };
  }

  /** Valentina's pocket (or color): a ball landing there pays nothing. */
  function valentinaHooks(pocket, color) {
    const hers = (p) => (color ? colorOf(p) === color : String(p) === String(pocket));
    return {
      id: 'valentina',
      name: 'Countess Valentina',
      state: {},
      hooks: {
        'roulette:land': ({ pocket: p, note }) => { if (hers(p)) note(`${p}: her ${color ? 'color' : 'number'}. Nothing pays.`, 'Countess Valentina'); },
        'roulette:covers': ({ pocket: p, check }) => { if (hers(p)) { check.covered = false; check.push = false; } },
      },
    };
  }

  /** The node's quirks: one, or two at a High Roller under Terms 7. */
  const nodeQuirks = () => {
    const n = S.node ? mapNode(S.node.id) : null;
    return [n?.quirk, n?.quirk2].filter(Boolean).map(quirkInstance);
  };

  /** Session config: limits, caps, the node's quirk, Stan's trims and the items' setup. */
  function configFor(game) {
    const t = tableLimits(game);
    const isBoss = S.node?.type === 'boss' || S.node?.type === 'secret';
    const caps = isBoss ? BOSS_SESSION : S.tutorial ? ENGINES[game].SESSION_DEFAULTS : SESSION[game];
    const base = { bankroll: S.bankroll, minimum: t.minimum, maximum: t.maximum, rounds: caps.rounds, minRounds: caps.minRounds };
    if (!isBoss && owns('two_dollar_watch')) base.rounds = Math.min(caps.maxRounds, base.rounds + 2);
    if (game === 'blackjack') Object.assign(base, { rules: S.node?.type === 'secret' ? { ...BOSS_RULES } : S.tutorial ? {} : { ...PIT_RULES }, shoeCards: [], charges: {} });
    // The Black Book's house rules: regular tables only, never a boss.
    const regular = !isBoss;
    if (game === 'blackjack' && regular && book('floor_man')) base.rules.surrender = true;
    if (game === 'blackjack' && regular && book('soft_rules')) base.rules.doubleAfterSplit = true;
    if (game === 'blackjack' && S.node?.lucky) Object.assign(base.rules, { surrender: true, doubleAfterSplit: true });
    // Gaetano's Terms 10: 6 to 5 blackjacks (items like Natural Talent still set their own pay).
    if (game === 'blackjack' && terms(10)) base.rules.blackjackPays = 1.2;
    // Regular blackjack tables let you stay on past the session's hands, one at a time.
    if (game === 'blackjack' && !isBoss && !S.tutorial) base.stayTo = caps.maxRounds;
    if (game === 'roulette') Object.assign(base, { rules: {}, chips: {} });
    if (game === 'roulette' && S.node?.lucky) base.rules.laPartage = true;
    if (game === 'roulette' && regular && book('la_partage')) base.rules.laPartage = true;
    if (game === 'roulette' && regular && book('big_board')) base.rules.straightMaxShare = 0.03;
    if (game === 'roulette' && S.node?.croupier) Object.assign(base, { bias: S.node.croupier.bias, board: S.node.croupier.board });
    if (game === 'settemezzo') Object.assign(base, { rules: {}, mazzoCards: [] });
    if (game === 'poker') Object.assign(base, { rules: {}, shoeCards: [], charges: {} });
    if (game === 'poker' && S.node?.lucky) base.rules.qualify = 11;
    if (game === 'craps') Object.assign(base, { rules: {}, charges: {} });
    if (game === 'craps' && S.node?.lucky) base.rules.field = { 2: 3, 12: 3 };
    if (game === 'slots') Object.assign(base, { machine: S.node?.machine ?? 'standard', extraLines: [], stripAdds: { ...S.trims }, middleAdds: {}, nudges: 0, holds: 0 });
    if (game === 'slots' && S.node?.cabinet != null && !S.tutorial && S.node.type !== 'boss') {
      // The cabinet's hidden setting and its meter (docs/18-slot-banks.md).
      const cab = bankOf(mapNode(S.node.id))[S.node.cabinet];
      const set = BANK.settings[cab.setting] ?? BANK.settings.medium;
      Object.assign(base, { payScale: set.pays, meter: cab.meter * t.minimum, meterReset: set.meter[0] * t.minimum });
    }
    if (game === 'slots' && terms(11)) base.payScale = (base.payScale ?? 1) * 0.97;
    if (game === 'slots') {
      if (book('v_line')) base.extraLines.push('v');
      if (book('hold_button')) base.holds += 1;
      if (book('nudge_button')) base.nudges += 1;
    }
    for (const q of nodeQuirks()) q.setup?.(base, q);
    const twist = S.node?.bossState ? twistOf(S, S.node.bossState.id) : null;
    twist?.setup?.(base);
    for (const it of itemsFor(activeItems(), game)) {
      // At Gaetano's table a Shoe Card brings its Italian twin instead of its shoe setup.
      if (game === 'settemezzo' && it.twin) { base.mazzoCards.push(mazzoCard(it)); continue; }
      it.setup?.(base, it);
      if (CHARGED.has(it.family)) for (let i = 0; i < (S.items.find((e) => e.id === it.id)?.up ?? 0); i++) it.setup(base, it);
    }
    // Carmine's game: his dealer always qualifies, whatever your items say.
    if (game === 'poker' && isBoss && S.node?.bossState?.id === 'carmine') base.rules.qualify = 0;
    if (game === 'blackjack') {
      const rules = { ...ENGINES.blackjack.DEFAULT_RULES, ...base.rules };
      const pitRules = { ...ENGINES.blackjack.DEFAULT_RULES, ...(S.tutorial ? {} : PIT_RULES) };
      if (S.pit && (S.pit.decks !== pitRules.decks || S.pit.penetration !== pitRules.penetration)) S.pit = null; // an older save's shoe
      S.pit ??= ENGINES.blackjack.createPitShoe({ rng }, pitRules);
      if (rules.decks === S.pit.decks && rules.penetration === S.pit.penetration) base.shoe = S.pit;
    }
    return base;
  }

  /** The pit shoe's true count, with the Count Book (null without it). A fresh act's shoe reads 0. */
  function pitCount() {
    if (!owns('count_book')) return null;
    return S.pit ? ENGINES.blackjack.trueCount(S.pit) : 0;
  }

  /** Items in play: all of them, less any the Walk Out has disabled. */
  const activeItems = () => (S.walkout ? S.items.filter((e) => !S.walkout.disabled.includes(e.id)) : S.items);

  /** Hook bus and context for one engine call. `skip`: items that fizzled this action. */
  function envFor(game, log = [], skip = new Set()) {
    const hooks = createHookBus();
    const bs = S.walkout ? null : S.node?.bossState;
    const out = new Set(skip);
    if (bs?.taken) out.add(bs.taken);
    for (const it of itemsFor(activeItems().filter((e) => !out.has(e.id)), game)) hooks.register(it, layerOf(it));
    for (const q of S.walkout ? [] : nodeQuirks()) if (q.hooks) hooks.register(q, 'quirk');
    if (bs?.id === 'valentina' && game === 'roulette') hooks.register(valentinaHooks(bs.pocket, S.session?.rules.deadColor ?? null), 'quirk');
    if (game === 'blackjack' && S.node?.openHand && !S.walkout) {
      hooks.register({ id: 'book:open_hand', name: 'Open Hand', state: {}, hooks: { 'bj:deal': ({ session }) => { session.holeShown = true; } } }, 'quirk');
    }
    if (game === 'slots' && S.node?.lucky && !S.walkout) {
      hooks.register({ id: 'favor:lucky', name: 'Lucky Table', state: {}, hooks: { 'payout:xmult': ({ payout }) => timesMult(payout, 1.1, 'Lucky Table') } }, 'quirk');
    }
    // The Fix: this spin lands on the number you named, and wins only so much.
    const fix = game === 'roulette' && !S.walkout ? S.session?.fix : null;
    if (fix) {
      const target = String(fix.pocket);
      hooks.register({ id: 'favor:fix', name: 'The Fix', state: {}, hooks: {
        'roulette:weights': ({ weights, pockets }) => { pockets.forEach((p, i) => { weights[i] = String(p) === target ? 1e9 : 0; }); },
        'roulette:net': ({ spin }) => {
          if (spin.net <= fix.cap) return;
          spin.net = fix.cap;
          fix.capped = true;
          log.push({ type: 'note', text: `held to ${formatMoney(fix.cap)}`, source: 'The Fix' });
        },
      } }, 'quirk');
    }
    const loose = book('loose_2') ? 1.04 : book('loose_1') ? 1.02 : 0;
    if (game === 'slots' && loose && !S.walkout) {
      hooks.register({ id: 'book:loose', name: 'Black Book', state: {}, hooks: { 'payout:xmult': ({ payout }) => timesMult(payout, loose, 'Loose machines') } }, 'quirk');
    }
    for (const [id, state] of Object.entries(S.effects)) {
      const d = DRINK_BY_ID[id];
      if (d?.hooks) hooks.register({ ...d, state }, 'consumable');
    }
    return { rng, hooks, run: S.run, table: { ...tableLimits(game), markers: S.markers }, log };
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

  function cheatCost(type) {
    if (type === 'peek' && S.session?.charges.peek > 0) return 0;
    if (type === 'peek' && S.node?.friendly) return 0; // Friendly Dealer
    const cost = CHEAT_HEAT[type] ?? 0;
    return cost && S.run.heat >= HEAT.backedOff && owns('inside_man') && S.node?.bossState?.taken !== 'inside_man'
      ? Math.ceil(cost / 2) : cost;
  }
  /** A cheat's Heat after modifiers (Pit Pass). */
  function heatCost(type) {
    const heat = { gain: cheatCost(type) };
    runBus().fire('run:heat', { heat, run: S.run });
    return heat.gain;
  }
  /**
   * Cheats need room under the Heat ceiling. Without Mirror Shades the ceiling is the
   * Back Office, so the last cheat can still send you there. Mirror Shades clamps Heat
   * at 74, so a cheat must fit under the clamp in full: otherwise its Heat would be
   * thrown away and cheating would become free.
   */
  /** Chance this cheat gets you pulled aside, from the Heat you'd be at after paying it. */
  function catchChance(type) {
    if (!cheatCost(type)) return 0;
    const after = Math.min(owns('mirror_shades') ? HEAT.marked - 1 : HEAT.office, S.run.heat + heatCost(type));
    return Math.min(1, Math.max(0, (after - CAUGHT.from) * CAUGHT.perPoint));
  }
  function canCheat(type) {
    if (!S.session?.cheats) return false;
    if (!owns('mirror_shades')) return S.run.heat < HEAT.office;
    return S.run.heat + (type ? heatCost(type) : 1) <= HEAT.marked - 1;
  }

  function compStatus(s) {
    // Roulette counts its comp action separately (hedges cancel); other games use real wagers.
    const counted = s.compAction ?? s.action;
    const comp = { action: counted, bonus: 0 };
    runBus().fire('run:comp', { comp, run: S.run, markers: S.markers });
    const earned = compTier(comp.action, s.minimum);
    const tier = Math.max(0, Math.min(3, earned + comp.bonus));
    // Comp items scale action (Whale Watch): measure the scale on a probe, then convert back.
    const probe = { action: 1e6, bonus: 0 };
    runBus().fire('run:comp', { comp: probe, run: S.run, markers: S.markers });
    const nextAction = RATING_AT[earned + 1] * s.minimum;
    const left = tier === 3 ? 0 : Math.max(0, Math.ceil(nextAction * 1e6 / probe.action) - counted);
    return { tier, rating: RATINGS[tier], next: RATINGS[tier + 1], left, compAction: counted };
  }

  function tableProgress() {
    const { session: s, node: n } = S;
    // Stan's game (the secret act): only the result matters.
    if (n.type === 'secret') return { secret: true, profit: s.net, fee: 0, goal: 'Finish ahead', gap: 0, rating: RATINGS[0], next: null, bounty: 0 };
    const b = n.bounty;
    const count = b?.id === 'rl_dozen' || b?.id === 'cr_points' ? (b.track.n ?? 0) + '/2' :
      b?.id.endsWith('_streak') ? (b.track.run ?? 0) + '/3' : '';
    const bounty = b ? BOUNTY_PAY * n.minimum : 0;
    const due = b?.met ? bounty : 0;
    const errand = S.effects.errand && n.type !== 'boss' ? Math.min(Math.max(0, s.net), S.markers) : 0;
    // The Partnership's cut as of now (none once caught: the pit takes the winnings instead).
    const cut = S.run.caught ? 0 : Math.min(partnerCut(s.net), Math.max(0, S.bankroll + s.net - errand + due));
    const worth = S.bankroll + s.net + due + S.safe.amount - cut;
    const rope = !S.tutorial && ropeNeeded();
    return {
      ...compStatus(s), profit: s.net + due - n.fee - cut, fee: n.fee,
      goal: rope ? 'Rope' : 'House', gap: Math.max(0, rope ? rope - worth + errand : house().price - worth + S.markers),
      bounty, objective: b && BOUNTY_BY_ID[b.id].text, count, met: b?.met,
      partner: partnerActive() ? { cut, share: DEAL_CUT, until: S.deal.until } : null,
    };
  }

  /** The Fix, if you can use it on the next spin here: { cap } is the most that spin can win. */
  function fixReady() {
    const s = S.session;
    if (S.favor?.id !== 'the_fix' || S.favor.stage !== 'held') return null;
    if (s?.game !== 'roulette' || s.phase !== 'bet' || !['table', 'highroller'].includes(S.node?.type)) return null;
    return { cap: FIX_CAP * S.node.minimum };
  }

  /** Name the number a spin will land on. Checked before any money moves. */
  function setFix(s, action) {
    const ready = fixReady();
    if (!ready) fail('You have no Fix to use here');
    const { BET_BY_ID, validateBets } = ENGINES.roulette;
    const pocket = BET_BY_ID[`straight:${action.fix}`]?.numbers[0];
    if (pocket === undefined) fail('Pick a number');
    const err = validateBets(s, action.bets);
    if (err) fail(err);
    if (!action.bets.some((b) => BET_BY_ID[b.id].numbers.includes(pocket))) fail(`Put a bet on ${pocket} first`);
    s.fix = { pocket, cap: ready.cap };
  }

  /** One table action. Returns { events, log, over, summary } like free play. */
  function act(game, action) {
    const s = S.session;
    if (!s || s.game !== game) fail(`Not seated at ${game}`);
    const log = [];
    const heatBefore = S.run.heat;
    const lastBet = s.lastBet;
    const extra = game === 'blackjack' && ENGINES.blackjack.extraHand(s);
    const actionBefore = s.action;
    const cost = cheatCost(action.type);
    const shownCost = cost && heatCost(action.type);
    if (cost && !canCheat(action.type)) fail('Too much Heat to cheat again');
    if (action.type === 'spin' && action.fix != null) setFix(s, action);
    const caughtOdds = catchChance(action.type);
    // A Move or a cheat used here (Clean Hands at Sal's table).
    if (['peek', 'burn', 'sleight', 'kick', 'bump'].includes(action.type)) S.node.moved = true;
    const skip = rollFizzle(game, log);
    const events = ENGINES[game].apply(s, action, envFor(game, log, skip));
    endEffects();

    // Heat from items is already on S.run.heat; add the table's own sources, then pass the gain through run:heat.
    let gain = S.run.heat - heatBefore + cost;
    if (cost) {
      S.stats.cheats = (S.stats.cheats ?? 0) + 1;
      featCheck('cheat', { type: action.type });
      log.push({ type: 'note', text: '+' + shownCost + ' Heat', source: action.type[0].toUpperCase() + action.type.slice(1) });
      // Rolled on its own stream after the action, so the cheat's result never depends on it.
      if (!S.run.caught && rng.stream('heat').next() < caughtOdds) {
        S.run.caught = true;
        log.push({ type: 'note', text: 'Someone saw that. Carmine wants a word after this round', source: 'Caught' });
      }
    }
    // A spin held to The Fix's limit pays the limit, so its items get no credit.
    if (!s.fix?.capped) recordCredits(S.node, log);
    S.run.heat = heatBefore;
    for (const e of events) {
      if ((e.type === 'settle' || e.type === 'spin') && e.net >= BIG_WIN * S.node.minimum) {
        gain += 3;
        log.push({ type: 'note', text: '+3 Heat', source: 'Big win' });
      }
    }
    if (game === 'blackjack' && action.type === 'bet' && extra) {
      gain += EXTRA_HAND_HEAT;
      log.push({ type: 'note', text: `+${EXTRA_HAND_HEAT} Heat`, source: 'One more hand' });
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
    // Nonna Rosa's unlock: paid pulls only (a free spin stakes nothing). Free play and Walk Outs
    // never come through here. The profile takes the night's running total, so a replay can't double count.
    if (game === 'slots' && action.type === 'pull' && s.action > actionBefore && !S.tutorial) {
      S.stats.paidPulls = (S.stats.paidPulls ?? 0) + 1;
      S.nightId ??= `${S.seed}:${Date.now().toString(36)}`;
      if (!S.buildTest && storage) {
        const mechanic = buildById('mechanic');
        const before = loadProfile(storage);
        const after = recordPaidPulls(S.nightId, S.stats.paidPulls, storage);
        if (!buildReady(mechanic, before) && buildReady(mechanic, after)) (S.node.unlocks ??= []).push(mechanic.name);
      }
    }

    if (events.some((e) => ['settle', 'spin', 'freeSpins'].includes(e.type))) featCheck('round', { game, events, action });
    if (s.fix && S.favor?.stage === 'held') {
      S.favor.stage = 'owed';
      log.push({ type: 'note', text: `${s.fix.pocket}, as promised. Carmine will want a charm`, source: 'The Fix' });
    }
    if (s.phase !== 'review') delete s.fix; // a ball waiting on Keep or Bump is still the fixed one
    if (S.node.bossState && events.some((e) => e.type === 'settle' || e.type === 'spin')) S.node.bossState = bossPick(S.node.bossState);

    const b = S.node.bounty;
    if (b && !b.met && BOUNTY_BY_ID[b.id].check(b.track, events, s)) {
      b.met = true;
      log.push({ type: 'note', text: `${formatMoney(BOUNTY_PAY * S.node.minimum)} at the end of the session`, source: 'Bounty met' });
    }

    const office = (S.run.heat >= HEAT.office || S.run.caught) && !midRound(game);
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
    ENGINES[s.game].clearTable?.(s); // craps: chips on the felt come back
    if (S.node.type === 'secret') {
      // Stan's stake: win or lose, the night's own money is untouched.
      const n = S.node;
      n.result = {
        game: s.game, net: s.net, rounds: s.roundsPlayed, action: s.action, rating: RATINGS[0], tier: 0, fee: 0, bounty: 0,
        credits: n.credits ?? {}, boss: true, bossName: 'Gaetano', beaten: s.net > 0, secret: true,
      };
      S.session = null;
      S.bankroll = S.secret.bankroll;
      S.stats.tables++;
      return { ...n.result };
    }
    S.bankroll = s.bankroll;
    const n = S.node;
    let errand = 0;
    if (S.effects.errand && s.net > 0 && n.type !== 'boss') {
      // Collection: Gaetano takes this table's winnings toward your markers.
      errand = Math.min(s.net, S.markers);
      S.bankroll -= errand;
      S.markers -= errand;
      delete S.effects.errand;
    }
    // Caught cheating: the house takes back this table's winnings, voids the bounty and the comps,
    // and a boss doesn't count as beaten. Then the Back Office, as at Heat 100.
    const caught = !!S.run.caught;
    const confiscated = caught ? Math.max(0, s.net - errand) : 0;
    S.bankroll -= confiscated;
    const fine = caught ? Math.floor(Math.max(0, S.bankroll) * CAUGHT.fine / 10) * 10 : 0;
    S.bankroll -= fine;
    const bounty = n.bounty?.met && !caught ? BOUNTY_PAY * n.minimum : 0;
    S.bankroll += bounty;
    // The Partnership: Gaetano's share of a winning table this act. Not when caught; bounties don't count.
    const partnerCutTaken = caught ? 0 : Math.min(partnerCut(s.net), Math.max(0, S.bankroll));
    if (partnerCutTaken) {
      S.bankroll -= partnerCutTaken;
      S.deal.cut = (S.deal.cut ?? 0) + partnerCutTaken;
    }
    // Favors that came due at this table.
    const luckyCut = n.lucky && !caught && s.net > 0 ? Math.min(Math.ceil(s.net * LUCKY_CUT), Math.max(0, S.bankroll)) : 0;
    S.bankroll -= luckyCut;
    const friendlyCost = n.friendly && s.net > FRIENDLY_LIMIT * n.minimum ? 10 : 0;
    if (friendlyCost) S.stats.respectAdj = (S.stats.respectAdj ?? 0) - friendlyCost;
    const comp = compStatus(s);
    const tier = caught ? 0 : comp.tier;
    n.result = {
      fee: n.fee, credits: n.credits ?? {}, bossName: n.type === 'boss' ? boss().name : null,
      game: s.game, net: s.net, rounds: s.roundsPlayed, action: s.action, compAction: comp.compAction, tier, rating: RATINGS[tier], bounty,
      office: S.run.heat >= HEAT.office || caught, caught, confiscated, fine,
      boss: n.type === 'boss', beaten: n.type === 'boss' && s.net > 0 && !caught,
      broke: s.bankroll < n.minimum, errand, partnerCut: partnerCutTaken,
      ...(luckyCut ? { favorCut: luckyCut } : {}), ...(friendlyCost ? { favorRespect: -friendlyCost } : {}),
    };
    unlockBuilds();
    featCheck('table', { result: n.result });
    if (n.unlocks) n.result.unlocks = n.unlocks;
    if (!S.buildTest && !S.tutorial && n.result.beaten && boss().id === 'sal') recordSalBeaten(storage);
    S.session = null;
    S.stats.tables++;
    S.stats.tableNet += s.net;
    const g = (S.stats.byGame ??= {})[`${s.game}${n.type === 'boss' ? ':boss' : ''}:${actNo()}`] ??= { net: 0, action: 0, n: 0 };
    g.net += s.net;
    g.action += s.action;
    g.n++;
    S.stats.bounties += bounty;
    if (confiscated) S.stats.confiscated = (S.stats.confiscated ?? 0) + confiscated;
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

  /**
   * Move along the slot bank before the first pull. `to` is a cabinet index, or a machine
   * id: the next cabinet of that machine to the right, else to the left (the screen shows
   * the cabinets either side by machine).
   */
  function switchMachine(to) {
    const s = S.session;
    if (!s || s.game !== 'slots' || s.phase !== 'bet' || s.roundsPlayed > 0 || s.freeSpins > 0) fail('Switch machines before your first pull');
    const bank = bankOf(mapNode(S.node.id));
    const at = S.node.cabinet ?? 0;
    let i = to;
    if (typeof to !== 'number') {
      const step = [1, -1].map((d) => (at + d + bank.length) % bank.length).find((k) => bank[k].machine === to);
      i = step ?? bank.findIndex((c) => c.machine === to);
    }
    if (!(i >= 0 && i < bank.length)) fail('That machine isn\'t in this bank');
    S.node.cabinet = i;
    S.node.machine = bank[i].machine;
    S.session = ENGINES.slots.createSession(configFor('slots'), envFor('slots'));
    S.session.cheats = !S.tutorial;
    save();
    return S.session;
  }

  /** After a session: roll the reward pick (and go to the Back Office first if Heat hit 100). */
  function collect() {
    const n = S.node;
    if (S.screen !== 'table' || !n?.result) fail('No session to collect');
    if (n.type === 'secret') {
      S.secret.won = n.result.beaten;
      S.secret.net = n.result.net;
      S.secret.phase = 'done';
      S.node = null;
      return end(n.result.beaten ? 'restoration' : S.secret.ending);
    }
    if (n.type === 'boss') {
      S.bosses[boss().id] = { beaten: n.result.beaten, net: n.result.net };
      // Past the boss: the Velvet Rope, or dawn.
      featCheck('rope');
    }
    if (n.type === 'boss' && actNo() >= acts()) return toDawn();
    if (n.prize === 'cash') {
      // A cash table: the comp is cash, by rating. Drinks that boost picks wait for an item table.
      const per = n.game === 'slots' ? n.minimum * 4 : n.minimum;
      n.rewards = [{ kind: 'cash', amount: CASH_TABLE.pay[n.result.tier] * per, comp: true }];
      n.stage = 'pick';
      S.screen = 'reward';
      save();
      officeCheck('reward');
      return;
    }
    const reward = { count: PICKS[n.result.tier] + (book('comp_desk') ? 1 : 0), tierBonus: 0 };
    runBus().fire('run:reward', { reward, run: S.run });
    if (terms(3)) reward.count = Math.max(1, reward.count - 1);
    if (S.effects.champagne) {
      reward.count += 1;
      reward.tierBonus += 1;
      delete S.effects.champagne;
    }
    if (S.effects.tip) {
      reward.tierBonus += 1;
      delete S.effects.tip;
    }
    // A tiered table: picks a tier up; at Gold, where there's no tier above, one more pick.
    if (isTierUp(mapNode(n.id))) {
      if (n.result.tier + reward.tierBonus >= 3) reward.count += 1;
      else reward.tierBonus += 1;
    }
    const legendary = n.type === 'highroller' && !!S.effects.introductions;
    if (legendary) delete S.effects.introductions;
    const minimum = n.game === 'slots' ? n.minimum * 4 : n.minimum;
    n.rewards = rollRewards(rng.stream('rewards'), {
      // A boss whose game is closed tonight pays in items for the games that are open.
      game: plays(n.game) ? n.game : undefined, tier: n.result.tier, minimum, owned: owned(),
      count: reward.count, tierBonus: reward.tierBonus, highRoller: n.type === 'highroller', legendary, open: inPlay, usable: playsItem,
    });
    // Replace one ordinary pick, preserving the first guaranteed Legendary
    // and the RNG stream. Declining the partner spends the invitation too.
    const build = buildById(S.build);
    if (build && !S.partnerOffered && n.result.tier >= 2 && !owns(build.partner)) {
      n.rewards[n.rewards.length - 1] = { kind: 'item', id: build.partner, partner: true };
      S.partnerOffered = true;
    }
    n.stage = 'pick';
    if (n.result.beaten) {
      n.bossCharms = bossCharms(boss().id).filter((id) => !owns(id));
      // A legendary card takes one of the three places: Valentina's always, Sal's for a clean win.
      // Neither gives a card with no table left to play it at.
      const theirs = { sal: n.moved ? null : 'marked_queen', valentina: 'black_queen' }[boss().id];
      const card = theirs && helpsFrom(ITEM_BY_ID[theirs], actNo() + 1) ? theirs : null;
      if (card && !owns(card) && n.bossCharms.length) n.bossCharms[rng.stream('boss').int(n.bossCharms.length)] = card;
      else if (card && !owns(card)) n.bossCharms.push(card);
    }
    discover([...n.rewards.filter((o) => o.kind === 'item').map((o) => o.id), ...(n.bossCharms ?? [])]);
    S.screen = 'reward';
    save();
    officeCheck('reward');
  }

  /** Take reward option i, or null to skip. Then Sal's charm if you beat him. */
  /** Take reward option i (or null to skip). If its slots are full, `replace` is the owned item to drop. */
  function takeReward(i, { replace } = {}) {
    const n = S.node;
    if (S.screen !== 'reward') fail('No reward to take');
    if (n.stage === 'pick') {
      const opt = i === null ? null : n.rewards[i];
      if (i !== null && !opt) fail('No such reward');
      if (opt?.kind === 'item') giveItem(opt.id, opt.params, { replace });
      if (opt?.kind === 'cash') {
        S.bankroll += opt.amount;
        S.stats.rewardCash += opt.amount;
      }
      n.taken = opt;
      if (i === null) S.stats.skips = (S.stats.skips ?? 0) + 1;
      if (n.bossCharms?.length) {
        n.stage = 'boss';
        save();
        return;
      }
    } else if (n.stage === 'boss') {
      if (i !== null) giveItem(n.bossCharms[i], undefined, { replace });
    }
    completeNode();
  }

  function completeNode() {
    const n = S.node;
    if (n.id) {
      S.stats.nodes = (S.stats.nodes ?? 0) + 1;
      S.done.push(n.id);
      S.at = n.id;
      S.scramLock = false;
    }
    S.node = null;
    S.screen = n.type === 'boss' ? 'actEnd' : 'map';
    save();
    officeCheck(S.screen);
  }

  /** Leave a non-table node. */
  function leaveNode() {
    if (!['encounter', 'bar', 'shop', 'booth', 'cage'].includes(S.screen)) fail('Nothing to leave');
    if (S.screen === 'encounter' && !S.node.result) fail('Choose first');
    completeNode();
  }

  // ---------- Encounters ----------

  function choose(i) {
    if (S.screen !== 'encounter' || S.node.result) fail('No choice to make');
    const ev = S.node.event === 'collection' ? collection : ENCOUNTER_BY_ID[S.node.event];
    const c = ev.choices[i];
    const a = api();
    const cost = c.cost ?? c.costFn?.(a) ?? 0;
    if (cost > S.bankroll) fail('You can\'t afford that');
    if (c.when && !c.when(a)) fail('Not possible');
    S.node.choice = i;
    S.node.result = c.run(a);
    if (S.node.forced) S.favor = null; // the errand is run: the favor is paid
    save();
    return S.node.result;
  }

  // ---------- Stan's Bar ----------

  function spend(amount) {
    if (amount > S.bankroll) fail(`You need ${formatMoney(amount)}`);
    S.bankroll -= amount;
  }

  function buyDrink(id, price = drinkPrice(id, S.run.act, stakes())) {
    if (S.drinks.length >= drinkSlots()) fail('Your drink slots are full');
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

  /** The highest level a level item (Magnet) can reach: 5, or 7 with the Engineer (keystone). */
  const magnetCap = () => (book('engineer') ? MAGNET_CAP.engineer : MAGNET_CAP.base);

  /** Tune-Up: +1 level on a level item (Magnet), or more charges for a Move, Chip or Control. */
  function tuneUp(index) {
    if (S.screen !== 'bar' || S.node.tuned) fail('One Tune-Up per visit');
    const e = S.items[index];
    if (!e || !upgradable(e)) fail('Stan can\'t tune that');
    if ((e.params?.level ?? 0) >= magnetCap()) fail(`Level ${magnetCap()} is as far as it goes${book('engineer') ? '' : ' without the Engineer'}`);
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
    // Asking again gets the same facts in different words.
    S.node.asked = (S.node.asked ?? 0) + 1;
    const key = `${S.seed}|${S.node.id}|${S.node.asked}`;
    if (nw >= price) lines.push(say('stan.haveHouse', key));
    else lines.push(say('stan.needMore', key, formatMoney(price - nw)));
    if (S.run.heat >= HEAT.watched) lines.push(say('stan.heat', key));
    if (S.markers) lines.push(say('stan.markers', key, formatMoney(S.markers)));
    const ahead = mapNode(S.node.id).next.map(mapNode).filter((n) => isTable(n));
    const kind = ahead.find((n) => ['la_partage', 'das', 'surrender', 'hot_machine', 'loose_wild', 'extra_line', 'rookie'].includes(n.quirk?.id));
    if (kind) lines.push(say('stan.friendly', key, kind.game));
    S.node.advice = lines.join(' ');
    save();
    return S.node.advice;
  }

  // ---------- Gift Shop ----------

  function giftStock(options) {
    const stock = shopStock(rng.stream('shop'), owned(), {
      ...options,
      // One shelf per open game, plus the next boss's if his is closed.
      games: GAMES.filter((g) => plays(g) || g === boss().game),
      open: (def) => openPool(def) && (playsItem(def) || forGame(def, boss().game)),
    });
    if (!S.build) return stock;
    // Keep the game slots and the regular shop stream. One general
    // slot lets players branch out without duplicating their pair.
    const pool = builds.filter(b => b.id !== S.build && S.buildPool.includes(b.id))
      .flatMap(b => [b.starter, b.partner]).filter(id => !owns(id) && playsItem(ITEM_BY_ID[id]));
    // The last any-game charm is a general slot, even if the charm pool ran short.
    const slot = stock.items.findLastIndex((it) => ITEM_BY_ID[it.id]?.game === 'any');
    if (pool.length && slot >= 0) stock.items[slot] = { id: rng.stream('buildShop').pick(pool), sold: false };
    return stock;
  }

  function buyItem(i, { replace } = {}) {
    if (S.screen !== 'shop') fail('Not at the Gift Shop');
    const it = S.node.stock.items[i];
    if (!it || it.sold) fail('Sold out');
    const price = shopPrice(itemPrice(it.id, S.run.act, stakes()));
    if (price > S.bankroll) fail(`You need ${formatMoney(price)}`);
    giveItem(it.id, it.params, { replace });
    S.bankroll -= price;
    it.sold = true;
    save();
  }

  function buyShopDrink(i) {
    if (S.screen !== 'shop') fail('Not at the Gift Shop');
    const d = S.node.stock.drinks[i];
    if (!d || d.sold) fail('Sold out');
    buyDrink(d.id, shopPrice(drinkPrice(d.id, S.run.act, stakes())));
    d.sold = true;
    save();
  }

  const removePrice = () => REMOVE_PRICE.base + REMOVE_PRICE.step * S.shopUses.remove;
  const rerollPrice = () => Math.round((REROLL_PRICE.base + REROLL_PRICE.step * S.shopUses.reroll) * (book('restocker') ? 0.5 : 1));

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
    S.node.stock = giftStock();
    discover([...S.node.stock.items.map((x) => x.id), ...S.node.stock.drinks.map((x) => x.id)]);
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
    if (!['booth', 'cage'].includes(S.screen)) fail('Repay at the Booth or the Cage');
    const a = Math.min(amount, S.markers, S.bankroll);
    if (a <= 0) fail('Nothing to repay');
    S.markers -= a;
    S.bankroll -= a;
    save();
  }

  // ---------- Favors ----------

  /** Take one of the two Favors on offer at this Booth. */
  function takeFavor(id) {
    if (S.screen !== 'booth' || !S.node.favors?.includes(id)) fail('Gaetano isn\'t offering that');
    if (S.favor) fail(`You still owe him for ${FAVOR_BY_ID[S.favor.id].name}`);
    if (S.node.favorTaken) fail('One favor a visit');
    const f = FAVOR_BY_ID[id];
    S.favor = { id, stage: 'held' };
    if (id === 'pit_boss') {
      S.run.heat = 0;
      S.favor.stage = 'owed';
    }
    S.node.favorTaken = true;
    S.stats.favors = (S.stats.favors ?? 0) + 1;
    save();
    return `${f.name}. ${f.cost}`;
  }

  /** Take the Made item Gaetano offers at this Booth (stage 2+). It costs nothing now; its drawback is the cost. */
  function takeMade({ replace } = {}) {
    const id = S.node?.made;
    if (S.screen !== 'booth' || !id) fail('Gaetano isn\'t offering anything');
    if (S.node.madeTaken) fail('One a visit');
    giveItem(id, undefined, { replace });
    S.node.madeTaken = true;
    discover([id]);
    save();
    return ITEM_BY_ID[id].name;
  }

  /** The Fix at the next rope or dawn: if you used it, Carmine takes a random charm. If not, it expires. */
  function collectFix() {
    if (S.favor?.id !== 'the_fix') return;
    if (S.favor.stage === 'held') {
      S.favor = null;
      S.notice = 'The Fix expired. You didn\'t use it, so Carmine takes nothing.';
      return;
    }
    const charms = S.items.filter((e) => ITEM_BY_ID[e.id]?.family === 'charm').map((e) => e.id);
    const taken = charms.length ? rng.stream('favor').pick(charms) : null;
    if (taken) removeItem(taken);
    S.favor = null;
    S.notice = taken ? `The Fix comes due. Carmine takes your ${name(taken)}.` : 'The Fix comes due, but you have no charms. Carmine shrugs.';
  }

  // ---------- The Cage ----------

  /** Lock money in the safe deposit box: it can't be bet or lost. 10% fee. */
  function deposit(amount) {
    if (S.screen !== 'cage') fail('Not at the Cage');
    amount = Math.floor(amount);
    if (amount <= 0 || amount > S.bankroll) fail('You don\'t have that much');
    const fee = Math.ceil(amount * CAGE.depositFee);
    if (amount - fee <= 0) fail('Too small to bother');
    S.bankroll -= amount;
    S.safe.amount += amount - fee;
    S.safe.at = S.node.id;
    S.node.deposited = true;
    save();
    return fee;
  }

  /** Take money out of the box at a different Cage. 5% fee. */
  function withdraw(amount) {
    if (S.screen !== 'cage') fail('Not at the Cage');
    if (S.node.deposited || S.safe.at === S.node.id) fail('Withdraw at another Cage');
    amount = Math.min(Math.floor(amount), S.safe.amount);
    if (amount <= 0) fail('The box is empty');
    const fee = Math.ceil(amount * CAGE.withdrawFee);
    S.safe.amount -= amount;
    S.bankroll += amount - fee;
    save();
    return fee;
  }

  function clearHeat() {
    if (S.screen !== 'booth') fail('Not at the Booth');
    if (S.run.heat <= 0) fail('You have no Heat');
    if (!owns('countess_ring')) spend(BOOTH.clearHeat(S.run.act, stakes()));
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
    if (!['table', 'map', 'reward', 'encounter', 'bar', 'shop', 'booth', 'cage', 'actEnd'].includes(S.screen)) fail('Not now');
    const session = S.screen === 'table' ? S.session : null;
    const take = (share) => {
      const amount = Math.floor((session ? session.bankroll : S.bankroll) * share / 10) * 10;
      if (session) session.bankroll -= amount;
      else S.bankroll -= amount;
      return amount;
    };
    const text = DRINK_BY_ID[id].use({ run: S.run, session, caps: caps(), effects: S.effects, recharge: () => recharge(session), take });
    S.drinks.splice(index, 1);
    save();
    officeCheck(S.screen);
    return text;
  }

  function recharge(s) {
    const cfg = configFor(s.game);
    if (s.game === 'blackjack' || s.game === 'poker') s.charges = { peek: 0, burn: 0, ...cfg.charges };
    if (s.game === 'roulette') s.charges = { ...cfg.chips };
    if (s.game === 'slots') s.charges = { nudge: cfg.nudges, hold: cfg.holds };
    if (s.game === 'craps') s.charges = { set: 0, sticky: 0, ...cfg.charges };
  }

  // ---------- The Back Office ----------

  /** Heat 100 outside a table: off to the Back Office, then back to `returnTo`. */
  function officeCheck(returnTo) {
    if ((S.run.heat < HEAT.office && !S.run.caught) || S.office || S.session) return;
    S.office = {
      returnTo,
      caught: !!S.run.caught && S.run.heat < HEAT.office,
      session: threecard.createSession({ bankroll: S.bankroll }, { rng }),
      lastEvents: [],
      taken: [],
      entry: S.bankroll,
      penalty: null,
    };
    S.stats.offices++;
    S.run.caught = false;
    S.screen = 'office';
    save();
  }

  function officeAct(action) {
    if (S.screen !== 'office') fail('Not in the Back Office');
    const o = S.office;
    const events = threecard.apply(o.session, action, { rng });
    o.lastEvents = events;
    S.bankroll = o.session.bankroll;
    if (threecard.isOver(o.session)) {
      // Lost, with Cheat items: Carmine wants one of them, or a marker for a quarter of what you walked in with.
      if (!o.session.won) S.stats.officeLosses = (S.stats.officeLosses ?? 0) + 1;
      if (!o.session.won && cheats().length) o.penalty = { marker: Math.max(1, Math.ceil((o.entry ?? S.bankroll) * OFFICE_MARKER)), paid: null };
      // Pulled aside below 40 Heat? Carmine doesn't add any.
      S.run.heat = Math.min(S.run.heat, HEAT.afterOffice);
    }
    save();
    return events;
  }

  /**
   * Settle a loss to Carmine: { item } is the index in your items of the Cheat item he keeps,
   * or { marker: true } to owe Gaetano instead. The marker gets vig and counts toward Collection.
   */
  function officePay({ item, marker = false } = {}) {
    const o = S.office;
    if (S.screen !== 'office' || !o.penalty || o.penalty.paid) fail('Carmine isn\'t asking for anything');
    if (marker) {
      S.markers += o.penalty.marker;
      o.penalty.paid = 'marker';
    } else {
      const e = S.items[item];
      if (!e || !ITEM_BY_ID[e.id]?.tags.includes('cheat')) fail('Carmine wants a Cheat item');
      S.items.splice(item, 1);
      o.taken = [e.id];
      o.penalty.paid = 'item';
    }
    save();
  }

  /** The odds on screen at Carmine's table: this hand if you play it, and your chance to beat him. */
  function officeOdds() {
    const s = S.office?.session;
    if (!s || threecard.isOver(s)) return null;
    const hand = threecard.handOdds(s.hand, s.rules);
    const move = pokerMove(s.rules.wins - s.wins, s.rules.losses - s.losses, s.foldsLeft, hand);
    return { ...hand, overall: move.value };
  }

  /** A save from before Carmine dealt poker: deal him in with the score carried over. */
  function upgradeOffice() {
    const o = S?.office;
    if (!o || o.session?.game === 'threecard') return;
    const old = o.session ?? {};
    const s = threecard.createSession({ bankroll: old.bankroll ?? S.bankroll }, { rng });
    s.lost = old.lost ?? 0;
    s.losses = Math.min(old.losses ?? 0, s.rules.losses);
    s.wins = Math.min(old.wins ?? 0, s.rules.wins - 1);
    if (old.phase === 'over') Object.assign(s, { phase: 'over', won: !!old.won, wins: old.won ? s.rules.wins : s.wins });
    o.session = s;
    o.lastEvents = [];
  }

  function leaveOffice() {
    if (S.screen !== 'office' || !threecard.isOver(S.office.session)) fail('Carmine isn\'t finished with you');
    if (S.office.penalty && !S.office.penalty.paid) fail('Carmine wants a Cheat item or a marker first');
    S.screen = S.office.returnTo;
    S.office = null;
    save();
  }

  // ---------- Sal's Walk Out ----------

  /**
   * Start Sal's Walk Out. From the map or the rope with a net worth at the house price;
   * at dawn after losing to Gaetano (no Turn Back); at the tutorial's door (Annoyed, on cash).
   *
   * Take-home: past the Annoyed band you choose how much to carry out, and Sal's mood follows
   * that amount. With no `takeHome` and more than one option, this opens the choice
   * (walkout.phase 'choose'); walkChoose() then starts the attempt. The rest is left with
   * the casino only if you get out.
   */
  function scram({ takeHome } = {}) {
    const door = S.screen === 'door';
    const dawn = S.screen === 'dawn';
    if (door) {
      if (cash() < house().price) fail(`You need ${formatMoney(house().price)} in hand`);
    } else if (dawn) {
      if (!S.dawn?.mustWalk) fail('No Walk Out at dawn');
    } else if (scramLocked()) fail('You just turned back: finish another node before you try Sal again');
    else if (!canScram()) fail(`Scram needs a net worth of ${formatMoney(house().price)}`);
    const price = house().price;
    const worth = netWorth();
    if (door) return beginWalk(MOODS[0], { takeHome: worth, leave: 0, door });
    if (takeHome === undefined) {
      const options = takeHomeOptions(worth, price, walkSteps());
      if (options.length > 1) {
        S.walkout = { phase: 'choose', from: S.screen, final: dawn, netWorth: worth, options, disabled: [] };
        S.screen = 'walkout';
        save();
        return;
      }
      takeHome = worth;
    }
    if (!Number.isInteger(takeHome) || takeHome < price || takeHome > worth) {
      fail(`Take home between ${formatMoney(price)} and ${formatMoney(worth)}`);
    }
    return beginWalk(moodFor(takeHome, price, walkSteps()), { takeHome, leave: worth - takeHome, final: dawn });
  }

  /** Mood steps for a Walk Out: +1 per earlier Turn Back, -1 with Sal's Pen. */
  function walkSteps() {
    return S.turnBacks - (owns('sals_pen') ? 1 : 0);
  }

  /** Pick how much to carry out from the take-home choice and face Sal. */
  function walkChoose(takeHome) {
    const w = S.walkout;
    if (S.screen !== 'walkout' || w?.phase !== 'choose') fail('Nothing to choose');
    S.screen = w.from;
    S.walkout = null;
    try {
      return scram({ takeHome });
    } catch (e) {
      S.walkout = w;
      S.screen = 'walkout';
      throw e;
    }
  }

  /** Step back from the take-home choice before any round: free, Sal hasn't started. */
  function walkCancel() {
    const w = S.walkout;
    if (S.screen !== 'walkout' || w?.phase !== 'choose') fail('Nothing to cancel');
    if (w.final) fail('No turning back now');
    S.screen = w.from;
    S.walkout = null;
    save();
  }

  /** Exit items: Stan's Medal adds a Pass; Peek with Card Mechanic brings one Peek. */
  const walkPasses = (mood) => mood.passes + (owns('stans_medal') ? 1 : 0);
  const walkPeeks = () => (owns('peek') && owns('card_mechanic') ? 1 : 0);

  /** Sal's deal for a mood: In-Between with no money on it. */
  const walkSessionFor = (mood) => inbetween.createSession(
    { bankroll: 0, rules: walkRules({ ...mood, passes: walkPasses(mood) }), peeks: walkPeeks() }, { rng });

  function beginWalk(mood, { takeHome, leave, door = false, final = false }) {
    const w = {
      ...createWalkOut(mood), from: S.screen, session: walkSessionFor(mood), history: [], key: false,
      final: door || final, takeHome, leave, pen: !door && owns('sals_pen'),
    };
    if (owns('house_key')) {
      removeItem('house_key');
      w.wins = 1;
      w.session.wins = 1;
      w.key = true;
    }
    S.walkout = w;
    S.screen = 'walkout';
    save();
  }

  /** A save from before Sal dealt In-Between: deal him in at the same mood, wins and losses kept. */
  function upgradeWalkout() {
    const w = S?.walkout;
    if (w?.phase !== 'play' || w.session?.game === 'inbetween') return;
    const mood = MOODS.find((m) => m.id === w.mood) ?? MOODS[0];
    w.session = walkSessionFor(mood);
    Object.assign(w.session, { wins: w.wins, losses: w.losses });
    delete w.slots;
    delete w.game;
  }

  /** Call chances on the pair in front of you: from Sal's deck with the Count Book, else a fresh deck. */
  function walkCallOdds(s) {
    if (s.peeked || owns('count_book')) return { between: inbetween.callChance(s), outside: inbetween.callChance(s, true) };
    return pairOdds(s.pair);
  }

  /**
   * The odds on screen. During the take-home choice: the chance for each option, in `options`.
   * During a Walk Out: the chance for each call on this pair, and the chance to get out from here.
   * With the Strategy Card, `advice` is the best move.
   */
  function walkOdds() {
    const w = S.walkout;
    if (w?.phase === 'choose') {
      const key = owns('house_key') ? 1 : 0;
      return {
        options: w.options.map((o) => walkChance({ wins: o.mood.wins - key, losses: o.mood.losses, passes: walkPasses(o.mood), peeks: walkPeeks() })),
        overall: null,
      };
    }
    return tableOdds(w);
  }

  /** The odds on Sal's In-Between table, at the Walk Out or the Last Stand. */
  function tableOdds(w) {
    const s = w.session;
    const odds = walkCallOdds(s);
    const choice = walkChoice(w.need - w.wins, w.limit - w.losses, s.passesLeft, s.peeksLeft, odds.between, odds.outside, !s.peeked);
    return { ...odds, overall: choice.value, advice: owns('strategy_card') ? choice.type : null, counted: owns('count_book') };
  }

  /** A move at Sal's table: call, callOutside, pass or peek. */
  function walkAct(action) {
    const w = S.walkout;
    if (S.screen !== 'walkout' || w?.phase !== 'play') fail('No Walk Out in progress');
    const events = inbetween.apply(w.session, action, { rng });
    const call = events.find((e) => e.type === 'call');
    let result = null;
    if (call) {
      result = call.win ? 'win' : 'loss';
      w.history.push({ result, pair: call.pair, third: call.third, outside: call.outside });
      record(w, result);
      if (w.phase === 'over') {
        if (w.result === 'out') leaveBehind(w.leave);
        end(w.result === 'out' ? 'scrammed' : 'cutOff');
      }
    }
    save();
    return { events, result };
  }

  /** Getting out with less than you have: the rest stays with the casino, cash first, then the box. */
  function leaveBehind(amount) {
    if (!amount) return;
    const fromCash = Math.min(S.bankroll, amount);
    S.bankroll -= fromCash;
    S.safe.amount -= amount - fromCash;
    S.stats.leftBehind = amount;
  }

  function turnBack() {
    const w = S.walkout;
    if (S.screen !== 'walkout' || w.phase !== 'play') fail('No Walk Out in progress');
    if (w.final) fail('No turning back now');
    if (w.session.peeked) fail('You peeked: make your call first');
    addHeat(15);
    S.turnBacks++;
    S.scramLock = true;
    S.screen = w.from;
    S.walkout = null;
    save();
    officeCheck(S.screen);
  }

  // ---------- End of the act and the night ----------

  /** The Velvet Rope into the next act: bankroll plus the safe deposit box. */
  const ropeNeeded = () => Math.round(ropeFor(S.house, actNo() + 1) * (terms(1) ? 1.1 : 1));
  const ropeHave = () => S.bankroll + S.safe.amount;

  /** After the act's boss: step past the rope. Short? Gaetano covers it with a marker if your credit allows. */
  function rope({ borrowGap = false } = {}) {
    if (S.screen !== 'actEnd' || actNo() >= acts()) fail('Not at the rope');
    const gap = ropeNeeded() - ropeHave();
    if (gap > 0) {
      if (!borrowGap) return end('rope');
      if (S.markers + gap > S.credit) fail('Gaetano won\'t cover that much');
      S.markers += gap;
      S.bankroll += gap;
      S.stats.ropeLoans = (S.stats.ropeLoans ?? 0) + 1;
    }
    // A rope loan skips its first vig, so a loan inside the credit line can't bring Collection on its own.
    nextAct({ graceFor: Math.max(0, gap) });
    return null;
  }

  // ---------- Last Stand (docs/02-run-structure.md) ----------

  /**
   * Once a night, if you beat the act's boss and no marker can cover the gap at the rope: Sal plays
   * you In-Between for it. Win, and Gaetano stretches your credit line to cover it.
   * He takes a charm of yours first and keeps it either way. Null when he isn't offering;
   * `charms` is empty when you have nothing he wants. `odds` assume the best play.
   */
  function standOffer() {
    if (!S || S.tutorial || (S.stand && S.stand.phase !== 'choose')) return null;
    if (!['actEnd', 'stand'].includes(S.screen) || actNo() >= acts()) return null;
    if (!S.bosses[boss().id]?.beaten) return null;
    const gap = ropeNeeded() - ropeHave();
    if (gap <= 0 || S.markers + gap <= S.credit) return null;
    const wins = standWins(gap, ropeNeeded(), house().tier);
    const charms = S.items.filter((e) => ITEM_BY_ID[e.id]?.family === 'charm').map(({ id }) => {
      const rarity = ITEM_BY_ID[id].rarity;
      const passes = STAND.passes[rarity] + (owns('stans_medal') ? 1 : 0);
      const peeks = id === 'card_mechanic' ? 0 : walkPeeks(); // it's gone before the first card
      return { id, rarity, passes, peeks, odds: walkChance({ wins, losses: STAND.losses, passes, peeks }) };
    });
    // What you'd owe in the next act. Vig on older markers can still pass the stretched line and bring Collection.
    const vig = vigOn(S.markers);
    return { gap, wins, losses: STAND.losses, charms, owe: S.markers + gap + vig, collection: vig > 0 };
  }

  /** Open the choice of charm. Backing out is free. */
  function standOpen() {
    if (S.screen !== 'actEnd' || !standOffer()?.charms.length) fail('Sal isn\'t offering a game');
    S.stand = { phase: 'choose' };
    S.screen = 'stand';
    save();
  }

  function standCancel() {
    if (S.screen !== 'stand' || S.stand?.phase !== 'choose') fail('Nothing to cancel');
    S.stand = null;
    S.screen = 'actEnd';
    save();
  }

  /** Hand Sal a charm and sit down. */
  function standPlay(id) {
    const offer = S.screen === 'stand' ? standOffer() : null;
    const c = offer?.charms.find((x) => x.id === id);
    if (!c) fail('Sal doesn\'t want that');
    removeItem(id);
    const rules = { wins: offer.wins, losses: offer.losses, passes: c.passes, lossShare: 0, outside: true };
    S.stand = {
      phase: 'play', act: actNo(), charm: id, gap: offer.gap, need: offer.wins, limit: offer.losses, passes: c.passes,
      wins: 0, losses: 0, won: null, history: [],
      session: inbetween.createSession({ bankroll: 0, rules, peeks: c.peeks }, { rng }),
    };
    save();
  }

  function standAct(action) {
    const w = S.stand;
    if (S.screen !== 'stand' || w?.phase !== 'play') fail('No game with Sal in progress');
    const events = inbetween.apply(w.session, action, { rng });
    const call = events.find((e) => e.type === 'call');
    if (call) w.history.push({ result: call.win ? 'win' : 'loss', pair: call.pair, third: call.third, outside: call.outside });
    Object.assign(w, { wins: w.session.wins, losses: w.session.losses });
    if (inbetween.isOver(w.session)) Object.assign(w, { phase: 'over', won: w.session.won });
    save();
    return events;
  }

  /** Won: the gap goes on a marker and the next act starts. Lost: the night ends at the rope. */
  function standLeave() {
    const w = S.stand;
    if (S.screen !== 'stand' || w?.phase !== 'over') fail('The game isn\'t over');
    if (!w.won) return end('rope');
    // Gaetano stretches your credit line to cover it: an ordinary rope marker, which skips its first vig.
    S.markers += w.gap;
    S.bankroll += w.gap;
    S.credit = Math.max(S.credit, S.markers);
    S.stats.ropeLoans = (S.stats.ropeLoans ?? 0) + 1;
    nextAct({ graceFor: w.gap });
    return null;
  }

  // ---------- Gaetano's deals (docs/deals.md) ----------

  const dealHeatCap = () => (owns('mirror_shades') ? HEAT.marked - 1 : HEAT.office);
  const partnerActive = () => S.deal?.id === 'partnership' && S.deal.until === actNo();
  /** The Partnership's cut of one table: 25% of a positive net, rounded up. */
  const partnerCut = (net) => (partnerActive() && net > 0 ? Math.ceil(net * DEAL_CUT) : 0);

  /**
   * Once per non-tutorial night, at the Act 1 or 2 rope: short by more than your credit, but by no more
   * than twice the act's boss base minimum past it. Null when Gaetano has nothing to offer.
   */
  function dealOffer() {
    if (!S || S.tutorial || S.deal) return null;
    if (S.screen !== 'actEnd' || actNo() >= acts()) return null;
    const short = ropeNeeded() - ropeHave();
    const credit = Math.max(0, S.credit - S.markers);
    const waived = short - credit;
    if (short <= 0 || waived <= 0 || waived > DEAL_REACH * bossMinimum(actNo(), stakes())) return null;
    const charm = S.items.find((e) => ITEM_BY_ID[e.id]?.unlock === `boss:${boss().id}`)?.id;
    const heat = S.run.heat;
    const cost = {
      pawn: charm ? `Forfeit your ${name(charm)}` : null,
      favor: heat + DEAL_HEAT < dealHeatCap() ? `+${DEAL_HEAT} Heat now (${heat} → ${heat + DEAL_HEAT})` : null,
      partnership: `${DEAL_CUT * 100}% of each winning table's net, rounded up, through Act ${actNo() + 1}`,
    };
    // Order fixed by seed and act: reloading or coming back never rerolls the pair.
    const order = createRng(S.seed).stream(`deal:${actNo()}`).shuffle(Object.keys(DEALS));
    const options = order.filter((id) => cost[id]).slice(0, 2)
      .map((id) => ({ id, name: DEALS[id], cost: cost[id], ...(id === 'pawn' ? { charm } : {}) }));
    return { short, credit, waived, options };
  }

  /** Take one of Gaetano's deals: all your credit as a rope marker, the rest waived, then pay the deal. */
  function takeDeal(id) {
    const offer = dealOffer();
    const opt = offer?.options.find((o) => o.id === id);
    if (!opt) fail('Gaetano isn\'t offering that');
    const { credit, waived } = offer;
    if (credit > 0) {
      S.markers += credit;
      S.bankroll += credit;
      S.stats.ropeLoans = (S.stats.ropeLoans ?? 0) + 1;
    }
    S.deal = { id, act: actNo(), credit, waived };
    if (id === 'pawn') {
      removeItem(opt.charm);
      S.deal.charm = opt.charm;
    }
    if (id === 'favor') S.run.heat += DEAL_HEAT;
    if (id === 'partnership') Object.assign(S.deal, { until: actNo() + 1, cut: 0 });
    nextAct({ graceFor: credit });
    return S.deal;
  }

  /** Vig due on markers at a new act. Carmine's Ledger (his boss charm) and the Blood Marker (Made): none. */
  const vigOn = (markers) => (owns('carmines_ledger') || owns('blood_marker') ? 0 : Math.round(Math.max(0, markers) * (terms(2) ? 0.35 : VIG)));

  /**
   * A new act: vig on markers, a new map and pit shoe, and Collection if you owe past your credit.
   * `graceFor`: markers taken at the rope just now, which skip this act's vig.
   */
  function nextAct({ graceFor = 0 } = {}) {
    collectFix();
    S.acts.push({ act: actNo(), netWorth: netWorth(), clock: S.clock });
    S.run.act++;
    const vig = vigOn(S.markers - graceFor);
    // The Signed Contract (Made): every act starts hotter.
    if (owns('signed_contract')) addHeat(10);
    S.markers += vig;
    S.stats.vig += vig;
    S.map = generateMap(rng.stream('map'), mapOpts());
    markOpenHand();
    S.run.actStart = S.bankroll;
    S.at = null;
    S.done = [];
    S.pit = null;
    S.clock = (actNo() - 1) * ACT_MINUTES;
    S.seenEvents = S.seenEvents.filter((id) => !ENCOUNTER_BY_ID[id]?.acts);
    if (S.markers > S.credit) {
      S.stats.collections = (S.stats.collections ?? 0) + 1;
      S.node = { id: null, type: 'encounter', event: 'collection', result: null };
      S.screen = 'encounter';
    } else S.screen = 'map';
    save();
    officeCheck(S.screen);
  }

  /** After Gaetano's table. */
  function toDawn() {
    collectFix();
    const n = S.node;
    S.stats.nodes = (S.stats.nodes ?? 0) + 1;
    S.done.push(n.id);
    S.at = n.id;
    S.scramLock = false;
    S.node = null;
    S.clock = dawnClock(acts());
    S.dawn = { beaten: n.result.beaten, net: n.result.net, repaid: 0, mustWalk: false, settled: false };
    S.screen = 'dawn';
    save();
  }

  /**
   * Dawn (docs/02-run-structure.md): markers come out of your cash and the box. Can't cover
   * them: Collected. Short of the house: the night is over. At the house price after beating
   * Gaetano you walk out; after losing to him, Sal stops you at the door (Walk Out, no Turn Back).
   */
  function settleDawn() {
    const d = S.dawn;
    if (S.screen !== 'dawn' || d.settled) fail('Nothing to settle');
    d.settled = true;
    const owed = S.markers;
    if (S.bankroll + S.safe.amount < owed) {
      d.collected = true;
      return end('collected');
    }
    const fromCash = Math.min(S.bankroll, owed);
    S.bankroll -= fromCash;
    S.safe.amount -= owed - fromCash;
    S.markers = 0;
    d.repaid = owed;
    S.bankroll += S.safe.amount;
    S.safe.amount = 0;
    // Gaetano's Terms 15: his cut of what you won tonight, before the house is counted.
    const winnings = netWorth() - (S.nightStart ?? startBankroll(S.house));
    if (terms(15) && winnings > 0) {
      d.cut = Math.round(winnings * 0.1);
      S.bankroll -= d.cut;
    }
    if (netWorth() < house().price) return end('dawnShort');
    if (d.beaten) return end('dawnWin');
    d.mustWalk = true;
    save();
    return null;
  }

  /** The tutorial's door: short of the trailer, Gaetano covers the gap with a marker. */
  function coverGap() {
    if (S.screen !== 'door') fail('Not at the door');
    const gap = house().price - cash();
    if (gap <= 0) fail('You have enough');
    S.markers += gap;
    S.bankroll += gap;
    save();
    return gap;
  }

  /**
   * The secret act (docs/10-gaetano-and-story.md, stage 5): a sucker who wins the night with the
   * Havoc at Hell Itself meets Stan, tag unfolded, before the ending. He stakes them for one game
   * at Gaetano's table, for the casino. The night's own winnings are safe either way.
   */
  const secretDue = (id) => ['scrammed', 'dawnWin'].includes(id) && (S.stage ?? 0) >= 5 && !S.tutorial && !S.secret;

  /** Sit down at Gaetano's table on Stan's stake: Sette e Mezzo, the boss's 8 hands, no cheats. */
  function secretSit() {
    if (S.screen !== 'secret' || S.secret?.phase !== 'offer') fail('Stan isn\'t waiting');
    const minimum = Math.max(100, Math.round(house().price / 250 / 100) * 100);
    S.secret.phase = 'table';
    S.secret.bankroll = S.bankroll;
    S.bankroll = minimum * SECRET_STAKE;
    S.node = { id: null, type: 'secret', game: 'settemezzo', minimum, maximum: minimum * SECRET_STAKE, fee: 0, bounty: null, result: null, rewards: null, stage: null, machine: null };
    S.session = ENGINES.settemezzo.createSession(configFor('settemezzo'), envFor('settemezzo'));
    S.session.cheats = false;
    const e = envFor('settemezzo');
    e.hooks.fire('session:start', { session: S.session, run: S.run, table: e.table, rng, note: () => {} });
    S.screen = 'table';
    save();
  }

  /** Thank Stan and go: the night ends as it would have. */
  function secretDecline() {
    if (S.screen !== 'secret' || S.secret?.phase !== 'offer') fail('Stan isn\'t waiting');
    S.secret.phase = 'declined';
    return end(S.secret.ending);
  }

  function end(id) {
    if (secretDue(id)) {
      S.secret = { ending: id, phase: 'offer' };
      S.session = null;
      S.screen = 'secret';
      save();
      return null;
    }
    const won = ['scrammed', 'dawnWin', 'restoration'].includes(id);
    // Money left behind at the Walk Out takes the milestones above what you carried out with it.
    const left = id === 'scrammed' ? S.walkout?.leave ?? 0 : 0;
    const at = (m) => milestoneList(house().price).find((x) => x.id === m.id)?.at ?? 0;
    const kept = (m) => won && !(left > 0 && at(m) > S.walkout.takeHome);
    const node = S.at ? mapNode(S.at) : null;
    S.ending = {
      id, won, bankroll: cash(), safe: S.safe.amount, markers: S.markers, netWorth: netWorth(), house: house().price,
      clock: S.clock, act: actNo(), rows: node?.row ?? 0, tutorial: S.tutorial,
      milestones: S.milestones.map((m) => ({ ...m, awarded: kept(m) })),
      leftBehind: left,
      mood: S.walkout?.mood ?? null,
      secret: S.secret ?? null,
    };
    // A Word with the Pit Boss, never run: Gaetano remembers.
    if (S.favor?.id === 'pit_boss' && S.favor.stage === 'owed') S.stats.respectAdj = (S.stats.respectAdj ?? 0) - 5;
    featCheck('end', { ending: S.ending });
    // Feats done for the first time tonight, in the order they happened: the first FEAT_CAP
    // are kept (and open their items from the next night); the rest wait for another night.
    // Getting the house back always makes the cut.
    const order = [...(S.feats ?? [])].sort((a, b) => (FEAT_BY_ID[b]?.first ? 1 : 0) - (FEAT_BY_ID[a]?.first ? 1 : 0));
    S.ending.feats = order.slice(0, FEAT_CAP);
    S.ending.featsOver = order.slice(FEAT_CAP);
    if (keeps()) for (const id of S.ending.feats) recordFeat(id, S.sucker.name, storage);
    S.ending.clout = cloutFor(S, house().tier ?? 1);
    if (S.terms) {
      const bonus = Math.round(S.ending.clout.total * (termsClout(S.terms) - 1));
      if (bonus > 0) S.ending.clout = { lines: [...S.ending.clout.lines, { label: `Gaetano's Terms ${S.terms}`, amount: bonus }], total: S.ending.clout.total + bonus };
    }
    S.ending.terms = S.terms ?? 0;
    S.ending.respect = respectFor(S);
    if (keeps()) {
      const a = archetype();
      const before = loadProfile(storage);
      const p = recordNight(S.nightId, {
        clout: S.ending.clout.total, respect: S.ending.respect, won, tier: house().tier ?? 1, tutorial: S.tutorial, archetype: a.id, restoration: id === 'restoration', terms: S.terms ?? 0,
        entry: { name: S.sucker.name, job: S.sucker.job, archetype: a.id, ending: id, won, netWorth: S.ending.netWorth, act: actNo(), tier: house().tier ?? 1 },
      }, storage);
      // What the win opened: a Deed for a tier's first win, the next house for this character.
      if (p && won) {
        if (p.deedTiers.length > before.deedTiers.length) S.ending.deed = house().tier;
        const next = HOUSES.find((h) => !h.hidden && h.tier === (house().tier ?? 1) + 1);
        if (next && tierWon(before, a.id) < house().tier) S.ending.opens = next.name;
      }
    }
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
    canCheat, heatCost, catchChance, tableProgress, fixReady,
    croupierTell: () => (book('croupiers_tell') && S.node?.croupier ? S.node.croupier.bias.pockets : null),
    /** A past sucker at the next machine, if one turned up here. */
    neighbor: () => S.node?.former ?? null,
    canLeave: (s) => s.roundsPlayed >= s.minRounds,
    /** The seated cabinet's machine, then the machines either side of it. */
    machines: () => {
      if (S.node?.game !== 'slots') return [];
      const bank = bankOf(mapNode(S.node.id));
      const at = S.node.cabinet ?? 0;
      return [...new Set([at, at - 1, at + 1].map((k) => bank[(k + bank.length) % bank.length].machine))];
    },
    /** The slot bank as the player sees it: each cabinet's machine and meter in dollars, never its setting. */
    bank: () => {
      if (S.node?.game !== 'slots' || S.tutorial) return [];
      // The Repairman (keystone) knows how every cabinet is set.
      const knows = book('repairman');
      return bankOf(mapNode(S.node.id)).map((c, i) => ({
        machine: c.machine,
        ...(knows ? { setting: c.setting } : {}),
        meter: i === S.node.cabinet && S.session?.meter != null ? S.session.meter : c.meter * S.node.minimum,
      }));
    },
    cabinet: () => S.node?.cabinet ?? null,
    canSwitch: () => !!S.session && S.session.game === 'slots' && S.session.phase === 'bet' && S.session.roundsPlayed === 0 && !S.session.freeSpins,
    switchMachine,
    dealer: () => {
      if (S.node?.type !== 'boss') return null;
      const b = boss();
      const st = S.node.bossState;
      const note = st?.pocket !== undefined ? `Her number: ${st.pocket}`
        : st?.taken ? `Holding your ${ITEM_BY_ID[st.taken]?.name ?? st.taken}` : twistOf(S, b.id).sub;
      return { portrait: b.portrait, name: b.name, sub: note, state: st };
    },
    result: () => S.node?.result ?? null,
    collect,
  };

  upgradeWalkout();
  upgradeOffice();

  return {
    get state() { return S; },
    get rng() { return rng; },
    ctl,
    active: () => !!S && S.screen !== 'end',
    start,
    startTutorial,
    abandon() {
      S = null;
      storage?.removeItem(saveKey);
    },
    house,
    netWorth,
    cash,
    featCheck,
    openPool,
    games,
    plays,
    /** Tonight's bosses, one per act. */
    nightBosses: () => Array.from({ length: acts() }, (_, i) => { const b = bossFor(i + 1, acts()); return { ...b, act: i + 1, twist: twistOf(S, b.id) }; }),
    /** A character scene played: remember it tonight (by key) and in the profile (by id). */
    markScene(key, id) {
      (S.scenesShown ??= []).push(key);
      if (keeps() && !SCENE_BY_ID[id]?.repeat) recordScene(id, storage);
      save();
    },
    book,
    charmSlots,
    drinkSlots,
    /** Gift Shop prices after the Black Book's discount. */
    shopItemPrice: (id) => shopPrice(itemPrice(id, S.run.act, stakes())),
    shopDrinkPrice: (id) => shopPrice(drinkPrice(id, S.run.act, stakes())),
    owns,
    name,
    slotClash,
    choices,
    pitCount,
    stuck,
    canScram,
    scramLocked,
    setHouse,
    archetype,
    archetypeChoices,
    houseChoices,
    stakes,
    tableStakes,
    bossShare,
    termsChoice,
    setTerms,
    takeFriend,
    setArchetype,
    lightCandle,
    buildChoices,
    takeBuild,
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
    takeFavor,
    takeMade,
    secretSit,
    secretDecline,
    clearNotice() { if (S) { S.notice = null; save(); } },
    clearHeat,
    deposit,
    withdraw,
    drink,
    officeAct,
    officeOdds,
    officePay,
    leaveOffice,
    scram,
    walkOdds,
    walkChoose,
    walkCancel,
    walkAct,
    walkSession: () => S.walkout?.session ?? null,
    turnBack,
    ropeNeeded,
    ropeHave,
    rope,
    standOffer,
    standOpen,
    standCancel,
    standPlay,
    standAct,
    standLeave,
    standOdds: () => tableOdds(S.stand),
    dealOffer,
    takeDeal,
    settleDawn,
    coverGap,
    boss,
    end,
    save,
  };
}

// Attribute direct credits only. Each modifier gets the marginal change at its
// payout stage. Reconcile rounding and roulette's net scaling to the actual award.
function recordCredits(node, log) {
  const credit = (source, amount) => {
    if (!amount) return;
    node.credits ??= {};
    node.credits[source] = (node.credits[source] ?? 0) + amount;
  };
  for (const e of log) {
    if (e.type === 'refund' || e.type === 'pay') credit(e.source, e.amount);
    if (e.type !== 'payout' || !e.sources.length) continue;
    let flat = e.base, mult = 1, times = 1;
    const totals = e.sources.map((m) => {
      if (m.kind === 'flat') flat += m.amount;
      if (m.kind === 'plus') mult += m.amount;
      if (m.kind === 'times') times *= m.amount;
      return flat * mult * times - e.base;
    });
    let paid = 0;
    const delta = e.total - e.base;
    e.sources.forEach((m, i) => {
      const next = i === totals.length - 1 ? delta : Math.round(delta * totals[i] / (totals.at(-1) || 1));
      credit(m.source, next - paid);
      paid = next;
    });
  }
}

function load(storage, saveKey) {
  try {
    const raw = storage?.getItem(saveKey);
    if (!raw) return null;
    const s = JSON.parse(raw);
    return s?.version === 2 ? s : null;
  } catch {
    return null;
  }
}
