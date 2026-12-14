// Roulette wheel basics. Pockets carry weights (docs/05-roulette.md);
// rig items such as Magnets change the weights.

export const RED = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);

/** Pocket order around an American wheel ('00' is a string). */
export const AMERICAN_ORDER = [
  0, 28, 9, 26, 30, 11, 7, 20, 32, 17, 5, 22, 34, 15, 3, 24, 36, 13, 1,
  '00', 27, 10, 25, 29, 12, 8, 19, 31, 18, 6, 21, 33, 16, 4, 23, 35, 14, 2,
];

export const BASE_WEIGHT = 10;
export const MAGNET_WEIGHT = 2;

export function colorOf(pocket) {
  if (pocket === 0 || pocket === '00') return 'green';
  return RED.has(pocket) ? 'red' : 'black';
}

/** The betting layout: 3 rows of 12, top row 3, 6, 9 ... 36 (as on a real table). */
export function layoutRows() {
  return [3, 2, 1].map((start) => Array.from({ length: 12 }, (_, i) => start + i * 3));
}

/** Fresh wheel: every pocket at base weight, no mods. */
export function createWheel(order = AMERICAN_ORDER) {
  return order.map((pocket) => ({ pocket, weight: BASE_WEIGHT, mods: [] }));
}

/** Spin using the 'wheel' RNG stream. */
export function spin(stream, wheel) {
  return wheel[stream.weighted(wheel.map((p) => p.weight))].pocket;
}
