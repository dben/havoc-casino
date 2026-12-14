// Sal's Walk Out (docs/02-run-structure.md, "Scram"). Win W rounds before
// losing L. No money changes hands; the whole stack rides on the result.

export const MOODS = [
  { id: 'annoyed', name: 'Annoyed', upTo: 1.5, wins: 2, losses: 3 },
  { id: 'sore', name: 'Sore', upTo: 2, wins: 3, losses: 3 },
  { id: 'furious', name: 'Furious', upTo: 4, wins: 3, losses: 2, extra: 'quirk' },
  { id: 'upstairs', name: 'Calls upstairs', upTo: 8, wins: 4, losses: 2, extra: 'charmDisabled' },
  { id: 'gaetano', name: 'Calls Gaetano', upTo: Infinity, wins: 5, losses: 2, extra: 'gaetanoDeals' },
];

/** Sal's mood from net worth over the house price; each earlier Turn Back makes him one step worse. */
export function moodFor(netWorth, housePrice, turnBacks = 0) {
  const ratio = netWorth / housePrice;
  const base = MOODS.findIndex((m) => ratio < m.upTo);
  return MOODS[Math.min(MOODS.length - 1, (base < 0 ? MOODS.length - 1 : base) + turnBacks)];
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
