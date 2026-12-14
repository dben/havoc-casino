// Shared settlement for every game engine.
//
// Convention: the payout pipeline works on winnings (profit). The stake is
// returned separately, so a 1:1 win on $100 has base 100 and returns 200.
// Engines call these with an optional env: { hooks, run, table }. With no
// hook bus (the sim's fast path) the base amount is returned untouched.

import { createPayout, resolvePayout } from '../../core/payout.js';

const STAGES = ['payout:base', 'payout:flat', 'payout:mult', 'payout:xmult'];

/** Run a win through the payout pipeline. Returns the final winnings. */
export function settleWin(env, base, ctx = {}) {
  if (!env?.hooks) return base;
  const payout = createPayout(base);
  const c = { ...ctx, payout, run: env.run, table: env.table };
  for (const stage of STAGES) env.hooks.fire(stage, c);
  return resolvePayout(payout).total;
}

/** Fire a result hook (bet:won / bet:lost / bet:push). Returns any refund items granted. */
export function fireResult(env, name, ctx = {}) {
  if (!env?.hooks) return 0;
  let refunded = 0;
  env.hooks.fire(name, { ...ctx, run: env.run, table: env.table, refund: (amount) => { refunded += amount; } });
  return refunded;
}

export const fire = (env, name, ctx = {}) => env?.hooks?.fire(name, { ...ctx, run: env.run, table: env.table });
