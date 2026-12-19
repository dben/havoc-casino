// Craps items (docs/07-more-games.md): the Dice, paytable charms and two Moves.
// Schema as in blackjack.js. Builds they make, with Shaved Die as the hinge:
//   Shaved Die on 6s + Golden Pip, Boxcars        more 6s and 12s
//   Shaved Die on 1s + Matched Pair + Snake Charmer   a Field that pays on snake eyes
//   Shaved Die on 2–5 + Hard Times + Dice Control     hardways
//   Hot Shooter + Full Odds + Sticky Die                 a long roll with big Odds
//   The Wrong Way + Cold Dice                         betting against the shooter

import { addMult } from '../../core/payout.js';

/** Weight a Shaved Die level adds to its face (each face weighs 1). */
export const LOAD_STEP = 0.25;
export const HOT_HAND_STEP = 0.25;
export const HOT_HAND_MAX = 1;

/** The face a Shaved Die is set to in a session (6 until you choose). */
export const shavedFace = (session) => session?.rules?.load?.find((l) => l.id === 'shaved_die')?.face ?? null;

export const crapsItems = [
  // ---------- Dice ----------
  {
    id: 'shaved_die',
    name: 'Shaved Die',
    text: 'One die favors a face you choose at the table: each level makes it about 20% likelier. Cheat: +1 Heat when both dice show it.',
    game: 'craps',
    family: 'dice',
    rarity: 'common',
    tags: ['craps', 'cheat'],
    unlock: 'start',
    params: { level: 1 },
    // The face is the player's choice (the 'load' action) and is kept in state between tables.
    setup: (cfg, self) => {
      cfg.rules.load = [...(cfg.rules.load ?? []), { id: 'shaved_die', face: self.state?.face ?? 6, weight: LOAD_STEP * (self.params?.level ?? 1) }];
    },
    hooks: {
      'round:start': ({ self, session }) => {
        const face = shavedFace(session);
        if (face) self.state.face = face;
      },
      'craps:roll': ({ session, roll, run, note }) => {
        const face = shavedFace(session);
        if (face && roll.dice[0] === face && roll.dice[1] === face && !roll.set) {
          run.heat += 1;
          note('+1 Heat', 'Shaved Die');
        }
      },
    },
  },
  {
    id: 'matched_pair',
    name: 'Matched Pair',
    text: 'Your Shaved Die gets a twin: the second die favors the same face just as much.',
    game: 'craps',
    family: 'dice',
    rarity: 'rare',
    tags: ['craps', 'cheat'],
    unlock: 'start',
    setup: (cfg) => { cfg.rules.matched = true; },
  },

  // ---------- Moves ----------
  {
    id: 'dice_control',
    name: 'Dice Control',
    text: '1 use per session. Set one die to the face you want before you throw; the other rolls as it will.',
    game: 'craps',
    family: 'move',
    rarity: 'uncommon',
    tags: ['craps'],
    unlock: 'start',
    charges: 1,
    setup: (cfg) => { cfg.charges.set = (cfg.charges.set ?? 0) + 1; },
  },
  {
    id: 'sticky_die',
    name: 'Sticky Die',
    text: '1 use per session. The first time you would seven out, the dice are thrown again.',
    game: 'craps',
    family: 'move',
    rarity: 'rare',
    tags: ['craps'],
    unlock: 'start',
    charges: 1,
    setup: (cfg) => { cfg.charges.sticky = (cfg.charges.sticky ?? 0) + 1; },
  },

  // ---------- Paytable charms ----------
  {
    id: 'golden_pip',
    name: 'Golden Pip',
    text: '+0.25 Mult on a roll\'s winnings when either die shows a 6.',
    game: 'craps',
    family: 'charm',
    rarity: 'common',
    tags: ['craps'],
    unlock: 'start',
    hooks: {
      'payout:mult': ({ session, roll, payout }) => {
        if (session?.game === 'craps' && roll?.dice.includes(6)) addMult(payout, 0.25, 'Golden Pip');
      },
    },
  },
  {
    id: 'boxcars',
    name: 'Boxcars',
    text: 'The Field pays 3 to 1 on a 12.',
    game: 'craps',
    family: 'charm',
    rarity: 'common',
    tags: ['craps'],
    unlock: 'start',
    setup: (cfg) => { cfg.rules.field = { ...cfg.rules.field, 12: Math.max(3, cfg.rules.field?.[12] ?? 0) }; },
  },
  {
    id: 'snake_charmer',
    name: 'Snake Charmer',
    text: 'The Field pays 5 to 1 on snake eyes (a 2).',
    game: 'craps',
    family: 'charm',
    rarity: 'uncommon',
    tags: ['craps'],
    unlock: 'feat:snake_eyes',
    setup: (cfg) => { cfg.rules.field = { ...cfg.rules.field, 2: Math.max(5, cfg.rules.field?.[2] ?? 0) }; },
  },
  {
    id: 'yo_eleven',
    name: 'Yo-Leven',
    text: 'A come-out 11 pays 2 to 1 on the Pass Line, and so does an 11 on a new Come bet.',
    game: 'craps',
    family: 'charm',
    rarity: 'common',
    tags: ['craps'],
    unlock: 'start',
    setup: (cfg) => { cfg.rules.eleven = Math.max(2, cfg.rules.eleven ?? 1); },
  },
  {
    id: 'big_six_eight',
    name: 'Big Six, Big Eight',
    text: 'Place 6 and Place 8 pay 7 to 5 instead of 7 to 6.',
    game: 'craps',
    family: 'charm',
    rarity: 'uncommon',
    tags: ['craps'],
    unlock: 'start',
    setup: (cfg) => { cfg.rules.place = 8.4; },
  },
  {
    id: 'hard_times',
    name: 'Hard Times',
    text: 'Hard 6 and Hard 8 pay 11 to 1; Hard 4 and Hard 10 pay 9 to 1.',
    game: 'craps',
    family: 'charm',
    rarity: 'rare',
    tags: ['craps'],
    unlock: 'feat:hard_way',
    setup: (cfg) => { cfg.rules.hard = { 4: 9, 6: 11, 8: 11, 10: 9 }; },
  },
  {
    id: 'full_odds',
    name: 'Full Odds',
    text: 'Take up to 5× your Pass Line in Odds (the table allows 2×). Odds pay true odds: the house has no edge on them.',
    game: 'craps',
    family: 'charm',
    rarity: 'uncommon',
    tags: ['craps'],
    unlock: 'start',
    setup: (cfg) => { cfg.rules.odds = Math.max(5, cfg.rules.odds ?? 2); },
  },

  // ---------- The shooter ----------
  {
    id: 'hot_shooter',
    name: 'Hot Shooter',
    text: `+${HOT_HAND_STEP} Mult on wins for each point you've made since your last seven-out (up to +${HOT_HAND_MAX}).`,
    game: 'craps',
    family: 'charm',
    rarity: 'uncommon',
    tags: ['craps', 'streak'],
    unlock: 'feat:hot_roll',
    hooks: {
      'payout:mult': ({ session, points, payout }) => {
        if (session?.game !== 'craps' || !(points > 0)) return;
        addMult(payout, Math.min(HOT_HAND_MAX, points * HOT_HAND_STEP), `Hot Shooter (${points} point${points > 1 ? 's' : ''})`);
      },
    },
  },
  {
    id: 'shooters_cut',
    name: "Shooter's Cut",
    text: 'When you seven out, get back half a table minimum for each point you made, up to what the roll cost you.',
    game: 'craps',
    family: 'charm',
    rarity: 'common',
    tags: ['craps'],
    unlock: 'start',
    hooks: {
      'bet:lost': ({ sevenOut, points, table, refund }) => {
        if (sevenOut && points > 0) refund(Math.round((points * (table?.minimum ?? 0)) / 2), "Shooter's Cut");
      },
    },
  },
  {
    id: 'wrong_way',
    name: 'The Wrong Way',
    text: "Don't Pass wins on a come-out 12 instead of pushing.",
    game: 'craps',
    family: 'charm',
    rarity: 'common',
    tags: ['craps'],
    unlock: 'start',
    setup: (cfg) => { cfg.rules.barTwelve = false; },
  },
  {
    id: 'cold_dice',
    name: 'Cold Dice',
    text: '+0.25 Mult on winnings from a seven-out roll (Don\'t Pass, Any 7, a new Come bet).',
    game: 'craps',
    family: 'charm',
    rarity: 'uncommon',
    tags: ['craps'],
    unlock: 'start',
    hooks: {
      'payout:mult': ({ sevenOut, payout }) => {
        if (sevenOut) addMult(payout, 0.25, 'Cold Dice');
      },
    },
  },
];
