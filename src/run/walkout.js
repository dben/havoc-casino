// Sal's Walk Out (docs/02-run-structure.md, "Scram"). Win W rounds before
// losing L. No money changes hands; the whole stack rides on the result.

export const MOODS = [
  { id: 'annoyed', name: 'Annoyed', upTo: 1.5, wins: 2, losses: 3 },
  { id: 'sore', name: 'Sore', upTo: 2, wins: 3, losses: 3 },
  { id: 'furious', name: 'Furious', upTo: 4, wins: 3, losses: 2, extra: 'quirk' },
  { id: 'upstairs', name: 'Calls upstairs', upTo: 8, wins: 4, losses: 2, extra: 'charmDisabled' },
  { id: 'gaetano', name: 'Calls Gaetano', upTo: Infinity, wins: 5, losses: 2, extra: 'gaetanoDeals' },
];

/**
 * Round rules. Sal is a sport about it: without them the best unrigged round is
 * about 47%, which put every mood a few points under the odds in docs/02.
 *   tiesGoToPlayer: a blackjack push counts as a win
 *   greenReplays:   a roulette spin landing on 0 or 00 replays, unless your bet covers it
 *   anySlotWin:     a slot pull wins if any line pays or it triggers free spins
 */
export const ROUND_RULES = { tiesGoToPlayer: true, greenReplays: true, anySlotWin: true };
export const STRICT_RULES = { tiesGoToPlayer: false, greenReplays: false, anySlotWin: false };

/**
 * Judge one Walk Out round from the engine's events: 'win', 'loss' or 'replay'.
 * Blackjack: the settle event. Roulette: the spin event. Slots: the pull's events.
 */
export function judgeRound(game, events, rules = ROUND_RULES) {
  if (game === 'blackjack') {
    const { net } = events.find((e) => e.type === 'settle');
    if (net > 0) return 'win';
    if (net < 0) return 'loss';
    return rules.tiesGoToPlayer ? 'win' : 'replay';
  }
  if (game === 'roulette') {
    const spin = events.find((e) => e.type === 'spin');
    const covered = spin.results.some((r) => r.result === 'win');
    const green = spin.pocket === 0 || spin.pocket === '00';
    if (rules.greenReplays && green && !covered) return 'replay';
    return spin.net > 0 ? 'win' : 'loss';
  }
  if (game === 'slots') {
    const settle = events.find((e) => e.type === 'settle');
    if (rules.anySlotWin) return settle.wins.length > 0 || events.some((e) => e.type === 'freeSpins') ? 'win' : 'loss';
    return settle.net >= 0 ? 'win' : 'loss';
  }
  throw new Error(`No Walk Out rules for ${game}`);
}

/** Index of Sal's mood for an amount, before Turn Backs. Each band includes its top: 1.5× is still Annoyed. */
const moodIndex = (amount, housePrice) => {
  const i = MOODS.findIndex((m) => amount <= housePrice * m.upTo);
  return i < 0 ? MOODS.length - 1 : i;
};

/**
 * Sal's mood from what you carry out over the house price, moved by `steps`: each earlier
 * Turn Back is +1 (worse), Sal's Pen is -1 (calmer). Clamped to Annoyed and Calls Gaetano.
 */
export function moodFor(netWorth, housePrice, steps = 0) {
  return MOODS[Math.max(0, Math.min(MOODS.length - 1, moodIndex(netWorth, housePrice) + steps))];
}

/**
 * How much to carry out (docs/02-run-structure.md, "Take-home"). One option per mood at or
 * below the one your net worth earns: the top of each lower band, then everything. The rest
 * stays with the casino if you get out. Sorted from the smallest amount (easiest Sal) up.
 */
export function takeHomeOptions(netWorth, housePrice, steps = 0) {
  const top = moodIndex(netWorth, housePrice);
  const out = [];
  for (let i = 0; i <= top; i++) {
    const amount = i === top ? netWorth : Math.floor(housePrice * MOODS[i].upTo);
    const option = { amount, leave: netWorth - amount, mood: moodFor(amount, housePrice, steps) };
    // When steps clamp two amounts to the same mood, keep only the larger one.
    if (out.at(-1)?.mood === option.mood) out.pop();
    out.push(option);
  }
  return out;
}

/** Chance to get W more wins before L more losses with per-round win chance p. */
export function walkOutChance(p, winsNeeded, lossesLeft) {
  if (winsNeeded <= 0) return 1;
  if (lossesLeft <= 0) return 0;
  // Sum over the number of losses k taken before the final win.
  let total = 0;
  for (let k = 0; k < lossesLeft; k++) total += binom(winsNeeded - 1 + k, k) * p ** winsNeeded * (1 - p) ** k;
  return total;
}

/**
 * Chance to get out playing the best game each round when slots can use a limited number of
 * nudges. pOther: best non-slots round. slotBase: a slot pull wins as it lands. slotSaved: it
 * lands losing but a nudge turns it into a win (spends the charge). Exact over (wins, losses, nudges).
 */
export function walkOutChanceWithNudges(pOther, slotBase, slotSaved, winsNeeded, lossesLeft, nudges) {
  const memo = new Map();
  const f = (w, l, n) => {
    if (w <= 0) return 1;
    if (l <= 0) return 0;
    const key = `${w},${l},${n}`;
    if (memo.has(key)) return memo.get(key);
    const other = pOther * f(w - 1, l, n) + (1 - pOther) * f(w, l - 1, n);
    const saved = n > 0 ? slotSaved : 0;
    const slots = slotBase * f(w - 1, l, n) + saved * f(w - 1, l, n - 1) + (1 - slotBase - saved) * f(w, l - 1, n);
    const v = Math.max(other, slots);
    memo.set(key, v);
    return v;
  };
  return f(winsNeeded, lossesLeft, nudges);
}

function binom(n, k) {
  let r = 1;
  for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i;
  return r;
}

export function createWalkOut(mood) {
  return { mood: mood.id, wins: 0, losses: 0, need: mood.wins, limit: mood.losses, phase: 'play', result: null };
}

/** Record a round result: 'win' or 'loss'. */
export function record(w, result) {
  if (w.phase !== 'play') throw new Error('Walk Out is over');
  if (result === 'win') w.wins++;
  else w.losses++;
  if (w.wins >= w.need) {
    w.phase = 'over';
    w.result = 'out';
  } else if (w.losses >= w.limit) {
    w.phase = 'over';
    w.result = 'cutOff';
  }
  return w;
}

/** Give up between rounds: back to the floor with the money, +15 Heat, Sal one step worse next time. */
export function turnBack(w) {
  if (w.phase !== 'play') throw new Error('Walk Out is over');
  w.phase = 'over';
  w.result = 'turnedBack';
  return { heat: 15 };
}
