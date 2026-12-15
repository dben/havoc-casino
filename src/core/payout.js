// The shared payout pipeline used by every game (docs/03-economy.md):
//
//   final = (base + Σ flat) × (1 + Σ plusMult) × Π timesMult, then capped
//
// All money is whole dollars.

export function createPayout(base) {
  return { base, flat: [], plus: [], times: [], cap: Infinity, sources: [] };
}

/** Items call these from payout:* hooks. `source` is a label for the UI tally. */
export function addFlat(p, amount, source) {
  p.flat.push(amount);
  p.sources.push({ kind: 'flat', amount, source });
}
export function addMult(p, amount, source) {
  p.plus.push(amount);
  p.sources.push({ kind: 'plus', amount, source });
}
export function timesMult(p, factor, source) {
  p.times.push(factor);
  p.sources.push({ kind: 'times', amount: factor, source });
}
export function capPayout(p, cap) {
  p.cap = Math.min(p.cap, cap);
}

export function resolvePayout(p) {
  const subtotal = p.base + p.flat.reduce((a, b) => a + b, 0);
  const plus = 1 + p.plus.reduce((a, b) => a + b, 0);
  const times = p.times.reduce((a, b) => a * b, 1);
  const raw = Math.round(subtotal * plus * times);
  return { total: Math.max(0, Math.min(raw, p.cap)), subtotal, plus, times, sources: p.sources };
}
