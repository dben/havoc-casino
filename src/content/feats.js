// Feats (docs/09-meta-progression.md): in-run achievements. They're noted quietly during
// the night and revealed on the ending card. Up to FEAT_CAP new feats a night are kept:
// saved to the profile, paid in Clout, and their unlocks join the pool from the next night.
// Feats past the cap are lost for tonight and can be done again later.
//
// Each feat names a trigger and a check. The run (src/run/run.js) calls the checks for
// one trigger at a time with a context:
//   round  { S, game, events, action, track }  after each table action that settles a round
//   cheat  { S, type, track }                  after a paid cheat
//   table  { S, result, track }                when a table session ends
//   rope   { S }                               on reaching the Velvet Rope or dawn
//   bar    { S, track }                        on walking into Stan's Bar
//   end    { S, ending }                       when the night ends
// `track` is S.featTrack: counters that last the night (saved with it).
// `unlocks` lists item and drink ids that start locked until this feat is done.

import { handValue } from '../games/blackjack/cards.js';
import { BET_BY_ID } from '../games/roulette/engine.js';
import { BIG_WIN, icarusLine, HOUSES, HEAT } from '../run/economy.js';

/** New feats kept per night. */
export const FEAT_CAP = 3;

const settles = (events) => events.filter((e) => e.type === 'settle' || e.type === 'spin');
const won = (h) => ['win', 'blackjack', 'charlie'].includes(h.result);
const minimum = (S) => S.node?.minimum ?? 0;
const housePrice = (S) => HOUSES.find((h) => h.id === S.house)?.price ?? HOUSES[0].price;

export const feats = [
  // ---------- Blackjack ----------
  {
    id: 'three_card_21', name: 'Twenty-One the Hard Way', hint: 'Win three blackjack hands of 21 with three or more cards in one night.',
    unlocks: ['lucky_seven'], trigger: 'round',
    check: ({ game, events, track }) => {
      if (game !== 'blackjack') return false;
      for (const e of settles(events)) track.hard21 = (track.hard21 ?? 0) + e.hands.filter((h) => won(h) && h.cards.length >= 3 && handValue(h.cards).total === 21).length;
      return (track.hard21 ?? 0) >= 3;
    },
  },
  {
    id: 'five_cards', name: 'Five and Alive', hint: 'Win a blackjack hand holding five or more cards.',
    unlocks: ['five_card_charlie'], trigger: 'round',
    check: ({ game, events }) => game === 'blackjack' && settles(events).some((e) => e.hands.some((h) => won(h) && h.cards.length >= 5)),
  },
  {
    id: 'split_sweep', name: 'Both Barrels', hint: 'Win both hands of a split twice in one night.',
    unlocks: ['splitsville'], trigger: 'round',
    check: ({ game, events, track }) => {
      if (game !== 'blackjack') return false;
      for (const e of settles(events)) if (e.hands.length >= 2 && e.hands.every(won)) track.splitSweeps = (track.splitSweeps ?? 0) + 1;
      return (track.splitSweeps ?? 0) >= 2;
    },
  },
  {
    id: 'back_to_back', name: 'Back to Back', hint: 'Get blackjacks on two hands in a row.',
    unlocks: ['natural_talent'], trigger: 'round',
    check: ({ game, events, track }) => {
      if (game !== 'blackjack') return false;
      for (const e of settles(events)) track.naturals = e.hands.length === 1 && e.hands[0].result === 'blackjack' ? (track.naturals ?? 0) + 1 : 0;
      return (track.naturals ?? 0) >= 2;
    },
  },
  {
    id: 'clean_sal', name: 'Clean Hands', hint: 'Beat Sal by 5× his minimum or more without using a Move or a cheat.',
    unlocks: ['card_mechanic'], trigger: 'table',
    check: ({ S, result }) => result.boss && result.beaten && S.run.act === 1 && !S.node.moved && result.net >= 5 * minimum(S),
  },

  // ---------- Roulette ----------
  {
    id: 'straight_twice', name: 'Same Number Twice', hint: 'Win two straight-up bets at one roulette table.',
    unlocks: ['lucky_17'], trigger: 'round',
    check: ({ game, events, track, S }) => {
      if (game !== 'roulette') return false;
      const key = S.node?.id ?? 'walk';
      if (track.straightAt !== key) Object.assign(track, { straightAt: key, straights: 0 });
      for (const e of settles(events)) track.straights += e.results.filter((r) => r.result === 'win' && BET_BY_ID[r.id]?.kind === 'straight').length;
      return track.straights >= 2;
    },
  },
  {
    id: 'green', name: 'Going Green', hint: 'Win a straight-up bet on 0 or 00.',
    unlocks: ['single_zero'], trigger: 'round',
    check: ({ game, events }) => game === 'roulette' && settles(events).some((e) => e.results.some((r) => r.result === 'win' && (r.id === 'straight:0' || r.id === 'straight:00'))),
  },
  {
    id: 'four_spins', name: 'Hot Wheel', hint: 'Win five roulette spins in a row.',
    unlocks: ['hot_sector'], trigger: 'round',
    check: ({ game, events, track }) => {
      if (game !== 'roulette') return false;
      for (const e of settles(events)) track.spinStreak = e.net > 0 ? (track.spinStreak ?? 0) + 1 : 0;
      return (track.spinStreak ?? 0) >= 5;
    },
  },

  // ---------- Slots ----------
  {
    id: 'three_lines', name: 'Lit Up', hint: 'Win on four or more paylines in one pull.',
    unlocks: ['full_house'], trigger: 'round',
    check: ({ game, events }) => game === 'slots' && events.some((e) => e.type === 'settle' && e.wins.length >= 4),
  },
  {
    id: 'free_spins', name: 'On the House', hint: 'Trigger free spins.',
    unlocks: ['wild_card'], trigger: 'round',
    check: ({ game, events }) => game === 'slots' && events.some((e) => e.type === 'freeSpins'),
  },
  {
    id: 'dry_spell', name: 'Due', hint: 'Win a pull after twelve losing pulls in a row.',
    unlocks: ['one_armed_bandit'], trigger: 'round',
    check: ({ game, events, track }) => {
      if (game !== 'slots') return false;
      let hit = false;
      for (const e of events.filter((x) => x.type === 'settle')) {
        if (e.net > 0 && (track.dry ?? 0) >= 12) hit = true;
        track.dry = e.net > 0 ? 0 : (track.dry ?? 0) + 1;
      }
      return hit;
    },
  },

  // ---------- Three Card Poker ----------
  {
    id: 'flush_hour', name: 'Flush Hour', hint: 'Play three flushes or better at Three Card Poker in one night.',
    unlocks: ['flush_pin'], trigger: 'round',
    check: ({ game, events, track }) => {
      if (game !== 'poker') return false;
      for (const e of settles(events)) if (e.result !== 'fold' && e.category !== 'high' && e.category !== 'pair') track.flushes = (track.flushes ?? 0) + 1;
      return (track.flushes ?? 0) >= 3;
    },
  },
  {
    id: 'no_qualify', name: 'Nothing Doing', hint: 'The poker dealer fails to qualify three hands in a row.',
    unlocks: ['low_bar'], trigger: 'round',
    check: ({ game, events, track }) => {
      if (game !== 'poker') return false;
      for (const e of settles(events)) track.noQualify = e.qualified ? 0 : (track.noQualify ?? 0) + 1;
      return (track.noQualify ?? 0) >= 3;
    },
  },
  {
    id: 'trips', name: 'Trips', hint: 'Get three of a kind at Three Card Poker.',
    unlocks: ['triple_crown'], trigger: 'round',
    check: ({ game, events }) => game === 'poker' && settles(events).some((e) => e.category === 'trips'),
  },

  // ---------- Craps ----------
  {
    id: 'snake_eyes', name: 'Snake Eyes', hint: 'Win a Field bet on a 2 at craps.',
    unlocks: ['snake_charmer'], trigger: 'round',
    check: ({ game, events }) => game === 'craps' && settles(events).some((e) => e.total === 2 && e.results.some((r) => r.spot === 'field' && r.result === 'win')),
  },
  {
    id: 'hard_way', name: 'The Hard Way', hint: 'Win three hardway bets at craps in one night.',
    unlocks: ['hard_times'], trigger: 'round',
    check: ({ game, events, track }) => {
      if (game !== 'craps') return false;
      for (const e of settles(events)) track.hardways = (track.hardways ?? 0) + e.results.filter((r) => r.spot.startsWith('hard') && r.result === 'win').length;
      return (track.hardways ?? 0) >= 3;
    },
  },
  {
    id: 'hot_roll', name: 'Hot Roll', hint: 'Make four points at craps without sevening out.',
    unlocks: ['hot_shooter'], trigger: 'round',
    check: ({ game, events }) => game === 'craps' && settles(events).some((e) => e.points >= 4),
  },

  // ---------- Any game ----------
  {
    id: 'big_round', name: 'The Big One', hint: `Win ${BIG_WIN}× the table minimum in one round.`,
    unlocks: ['big_score'], trigger: 'round',
    check: ({ events, S }) => settles(events).some((e) => e.net >= BIG_WIN * minimum(S)),
  },
  {
    id: 'bad_beat', name: 'Bad Beat', hint: `Lose ${BIG_WIN}× the table minimum in one round.`,
    unlocks: ['long_island'], trigger: 'round',
    check: ({ events, S }) => settles(events).some((e) => -e.net >= BIG_WIN * minimum(S)),
  },
  {
    id: 'three_cheats', name: 'Sleight of Mind', hint: 'Use three different cheats in one night.',
    unlocks: ['velvet_glove'], trigger: 'cheat',
    check: ({ type, track }) => {
      track.cheats = [...new Set([...(track.cheats ?? []), type])];
      return track.cheats.length >= 3;
    },
  },
  {
    id: 'marked_rope', name: 'Marked Man', hint: `Reach a Velvet Rope or dawn at ${HEAT.marked}+ Heat.`,
    unlocks: ['mirror_shades'], trigger: 'rope',
    check: ({ S }) => S.run.heat >= HEAT.marked,
  },
  {
    id: 'bar_crawl', name: 'Bar Crawl', hint: 'Visit Stan\'s Bar four times in one night.',
    unlocks: ['bloody_mary'], trigger: 'bar',
    check: ({ track }) => (track.bars = (track.bars ?? 0) + 1) >= 4,
  },

  // ---------- Endings ----------
  {
    id: 'early_bust', name: 'Early Night', hint: 'Go broke on the Main Floor.',
    unlocks: ['comeback_kid'], trigger: 'end',
    check: ({ S, ending }) => ending.id === 'busted' && S.run.act === 1,
  },
  {
    id: 'icarus', name: 'Icarus', hint: 'Reach $1 million (or 4× the house), then go broke or get cut off.',
    unlocks: ['wax_wings'], trigger: 'end',
    check: ({ S, ending }) => ['busted', 'cutOff', 'collected'].includes(ending.id) && S.stats.peak >= icarusLine(housePrice(S)),
  },
  {
    id: 'flameout', name: 'Flameout', hint: 'Get cut off at the door while Gaetano runs the Walk Out.',
    unlocks: ['ashes'], trigger: 'end',
    check: ({ S, ending }) => ending.id === 'cutOff' && S.walkout?.mood === 'gaetano',
  },
  {
    id: 'scrammed', name: 'Out the Door', hint: 'Get past Sal\'s Walk Out with the house price.',
    unlocks: ['stans_seven'], trigger: 'end', first: true,
    check: ({ ending }) => ending.id === 'scrammed',
  },
  {
    id: 'home_again', name: 'Home Again', hint: 'Beat Gaetano at his own table and leave with the house.',
    unlocks: ['la_matta_nera'], trigger: 'end', first: true,
    check: ({ ending }) => ending.id === 'dawnWin',
  },
  {
    id: 'collected', name: 'Small Change', hint: 'Get Collected at dawn.',
    unlocks: [], trigger: 'end',
    check: ({ ending }) => ending.id === 'collected',
  },
];

export const FEAT_BY_ID = Object.fromEntries(feats.map((f) => [f.id, f]));
/** The feat that unlocks an item or drink, if any. */
export const FEAT_FOR = Object.fromEntries(feats.flatMap((f) => f.unlocks.map((id) => [id, f])));
