// Charms that change over the night: four grow, one melts. Their numbers live in
// `self.state`, which stays on the owned entry until the item leaves (only `session:start`
// handlers here reset anything, and only what a session should reset).
//
//   status(it)  a short label for the item lists ("+0.3 Mult"), or null
//
// Mult sizes are counted in whole steps and multiplied out when paid, so a long night
// doesn't collect rounding dust.

import { addMult } from '../../core/payout.js';
import { roundStake } from './stakes.js';

export const MAP_STEP = 0.1;
export const CARRY_STEP = 0.1;
export const CARRY_CAP = 5; // items
export const SNOWBALL_STEP = 0.05;
export const SNOWBALL_CAP = 20; // steps
export const SWAN_STEPS = 10; // tenths of Mult when new; one melts per stop

const mult = (steps, step) => Math.round(steps * step * 100) / 100;
const label = (m) => (m > 0 ? `+${m} Mult` : null);
const swanLeft = (state) => SWAN_STEPS - (state?.melted ?? 0);

export const nightlong = [
  {
    id: 'souvenir_map',
    name: 'Souvenir Map',
    text: '+0.1 Mult for each different game you finish a table ahead at tonight.',
    game: 'any',
    family: 'charm',
    rarity: 'rare',
    tags: ['any', 'night'],
    unlock: 'start',
    status: ({ state }) => label(mult(state?.games?.length ?? 0, MAP_STEP)),
    hooks: {
      'payout:mult': ({ self, payout }) => {
        const n = self.state.games?.length ?? 0;
        if (n) addMult(payout, mult(n, MAP_STEP), 'Souvenir Map');
      },
      'session:end': ({ self, session }) => {
        const games = (self.state.games ??= []);
        if (session.net > 0 && !games.includes(session.game)) games.push(session.game);
      },
    },
  },
  {
    id: 'snowball',
    name: 'Snowball',
    text: '+0.05 Mult for the night when you win a round on at least twice your last round\'s bet at this table (up to +1).',
    game: 'any',
    family: 'charm',
    rarity: 'uncommon',
    tags: ['any', 'night'],
    unlock: 'start',
    // Stakes compare within a table, so moving to one with a higher minimum doesn't count.
    // Doubles, splits and raises count toward the bet. A free spin stakes nothing and is skipped.
    status: ({ state }) => label(mult(state?.size ?? 0, SNOWBALL_STEP)),
    hooks: {
      'session:start': ({ self }) => { self.state.last = 0; },
      'payout:mult': ({ self, payout }) => {
        if (self.state.size) addMult(payout, mult(self.state.size, SNOWBALL_STEP), 'Snowball');
      },
      'round:end': ({ self, session, net, note }) => {
        const stake = roundStake(session);
        if (!(stake > 0)) return;
        const size = self.state.size ?? 0;
        if (net > 0 && self.state.last > 0 && stake >= 2 * self.state.last && size < SNOWBALL_CAP) {
          self.state.size = size + 1;
          note(`grows to +${mult(size + 1, SNOWBALL_STEP)} Mult`, 'Snowball');
        }
        self.state.last = stake;
      },
    },
  },
  {
    id: 'carry_on',
    name: 'Carry-On',
    text: '+0.1 Mult for each item you own that only works at other games (up to +0.5).',
    game: 'any',
    family: 'charm',
    rarity: 'rare',
    tags: ['any'],
    unlock: 'start',
    // `self.elsewhere` is counted when the item is set up for a table (items/index.js).
    status: ({ elsewhere }) => label(mult(Math.min(CARRY_CAP, elsewhere ?? 0), CARRY_STEP)),
    hooks: {
      'payout:mult': ({ self, payout }) => {
        const n = Math.min(CARRY_CAP, self.elsewhere ?? 0);
        if (n) addMult(payout, mult(n, CARRY_STEP), 'Carry-On');
      },
    },
  },
  {
    id: 'understudy',
    name: 'Understudy',
    text: 'Works as a second copy of the newest other charm you own that it can learn. It won\'t learn Cheat charms, Made charms or ones that change a table\'s rules.',
    game: 'any',
    family: 'charm',
    rarity: 'rare',
    tags: ['any'],
    unlock: 'start',
    // The copying happens in items/index.js, where the owned list is known.
    status: ({ copies }) => (copies ? `as ${copies}` : 'nothing to copy'),
    hooks: {},
  },
  {
    id: 'ice_swan',
    name: 'Ice Swan',
    text: '+1 Mult on every win. Melts by 0.1 at each stop you move, then it\'s gone.',
    game: 'any',
    family: 'charm',
    rarity: 'uncommon',
    tags: ['any', 'night'],
    unlock: 'start',
    // `gone` tells the run to drop the entry, which frees its charm slot.
    status: ({ state }) => label(mult(swanLeft(state), 0.1)),
    hooks: {
      'payout:mult': ({ self, payout }) => {
        const left = swanLeft(self.state);
        if (left > 0) addMult(payout, mult(left, 0.1), 'Ice Swan');
      },
      'run:move': ({ self }) => {
        self.state.melted = (self.state.melted ?? 0) + 1;
        if (swanLeft(self.state) <= 0) self.state.gone = true;
      },
    },
  },
];
