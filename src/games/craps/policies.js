// Craps bot policies. Plain craps: the Pass Line with full Odds is the best a player can do
// (about −0.5% of everything bet at 2× Odds). Items change the paytables and load the dice,
// and betValues() reads both, so the Skilled and Expert bots bet any spot that turns positive.
//
// Policies take (session, legal, stream, opts). opts.unit: the bot's base bet (default the
// table minimum). Every bet is a multiple of it.

import { betValues, checkLayout, standing, maxOdds, PLACES, HARDS } from './engine.js';

const valueCache = new Map();
const valuesFor = (s) => {
  const key = JSON.stringify(s.rules);
  if (!valueCache.has(key)) valueCache.set(key, betValues(s.rules));
  return valueCache.get(key);
};

const unitOf = (s, opts) => Math.max(s.minimum, Math.min(s.maximum, opts?.unit ?? s.minimum));

/** Drop spots until the layout is legal (bankroll runs low). */
function fit(s, layout) {
  const order = ['any7', 'field', 'hard4', 'hard10', 'hard6', 'hard8', 'place6', 'place8', 'come', 'odds'];
  const want = { ...layout };
  for (const k of order) {
    if (checkLayout(s, want).ok) return want;
    if (k in want && want[k] !== standing(s)[k]) want[k] = k in standing(s) ? standing(s)[k] : 0;
  }
  if (checkLayout(s, want).ok) return want;
  // Last resort: just the line bet (or nothing new).
  const bare = standing(s);
  if (s.point == null && !checkLayout(s, bare).ok) bare.pass = s.minimum;
  return bare;
}

const roll = (s, layout) => ({ type: 'roll', layout: fit(s, layout) });

/** Line play: Pass (or Don't Pass if items make it better) with as much Odds as allowed. */
function linePlay(s, unit, v, { odds = true } = {}) {
  const want = standing(s);
  // Pass unless Don't Pass is clearly better: Pass takes Odds, and shooter items help it.
  const dark = v.dontPass > v.pass + 0.01;
  if (s.point == null) {
    if (dark) want.dontPass = unit;
    else want.pass = unit;
  } else if (odds && want.pass && v.odds[s.point] >= 0) {
    want.odds = maxOdds(s);
  }
  return want;
}

/** Add every spot this bot sees as worth betting. */
function addValueBets(s, want, unit, v) {
  if (s.point != null) {
    for (const n of PLACES) if (v[`place${n}`] > 0) want[`place${n}`] = Math.max(want[`place${n}`], Math.ceil(unit / 6) * 6);
    for (const n of HARDS) if (v[`hard${n}`] > 0) want[`hard${n}`] = Math.max(want[`hard${n}`], unit);
    if (v.come > 0.02) want.come = unit;
  }
  if (v.field > 0) want.field = unit;
  if (v.any7 > 0) want.any7 = unit;
  return want;
}

export const policies = {
  random(s, legal, stream, opts) {
    const unit = unitOf(s, opts);
    const want = standing(s);
    if (s.point == null && !want.pass && !want.dontPass) want[stream.next() < 0.7 ? 'pass' : 'dontPass'] = unit;
    if (s.point != null && want.pass && stream.next() < 0.5) want.odds = maxOdds(s);
    const props = ['field', 'any7', 'place6', 'place8', 'hard4', 'hard6', 'hard8', 'hard10'];
    for (const k of props) if (!want[k] && stream.next() < 0.15) want[k] = k.startsWith('place') ? Math.ceil(unit / 6) * 6 : unit;
    if (s.point != null && stream.next() < 0.2) want.come = unit;
    return roll(s, want);
  },

  /** The tourist: Pass Line, the Field every roll, no Odds. */
  casual(s, legal, stream, opts) {
    const unit = unitOf(s, opts);
    const want = linePlay(s, unit, valuesFor(s), { odds: false });
    want.field = unit;
    return roll(s, want);
  },

  /** Pass Line with full Odds, plus anything items have made worth betting. */
  skilled(s, legal, stream, opts) {
    const unit = unitOf(s, opts);
    const v = valuesFor(s);
    return roll(s, addValueBets(s, linePlay(s, unit, v), unit, v));
  },

  /** As Skilled, and throws Dice Control at the best target: a hardway it has up, else the point. */
  expert(s, legal, stream, opts) {
    const a = policies.skilled(s, legal, stream, opts);
    if (s.charges.set > 0 && s.point != null) {
      const hard = HARDS.find((n) => a.layout[`hard${n}`] > 0);
      // One die set to any face leaves a 7 at 1 in 6, and makes the point 1 in 6 too.
      a.set = { die: 0, face: hard ? hard / 2 : Math.floor(s.point / 2) };
    }
    return a;
  },
};

/**
 * The face a Shaved Die should favor: the one that makes the bets this bot would take worth
 * the most (the better line bet plus every spot that turns positive). Null with no shaved die.
 */
export function bestLoad(s) {
  if (!s.rules.load?.length) return null;
  let best = null;
  let bestScore = -Infinity;
  for (let face = 1; face <= 6; face++) {
    const rules = { ...s.rules, load: s.rules.load.map((l) => ({ ...l, face })) };
    const v = betValues(rules);
    const spots = ['field', 'any7', 'place6', 'place8', 'hard4', 'hard6', 'hard8', 'hard10'];
    const score = Math.max(v.pass, v.dontPass) + spots.reduce((a, k) => a + Math.max(0, v[k]), 0);
    if (score > bestScore + 1e-9) { bestScore = score; best = face; }
  }
  return best;
}
