// Shared settlement for every game engine.
//
// Convention: the payout pipeline works on winnings (profit). The stake is
// returned separately, so a 1:1 win on $100 has base 100 and returns 200.
// Engines call these with an optional env: { rng, hooks, run, table, log }.
// With no hook bus (the sim's fast path) the base amount is returned untouched.
//
// Every hook context gets `run`, `table`, `rng` and `note(text)`. When env.log
// is an array, payouts, refunds and notes are recorded there so the UI can
// show which items fired and what they added.

import { createPayout, resolvePayout } from '../../core/payout.js';

const STAGES = ['payout:base', 'payout:flat', 'payout:mult', 'payout:xmult'];

function baseCtx(env, ctx) {
  return {
    ...ctx,
    run: env.run,
    table: env.table,
    rng: env.rng,
    note: (text, source) => env.log?.push({ type: 'note', text, source }),
  };
}

/** Run a win through the payout pipeline. Returns the final winnings. */
export function settleWin(env, base, ctx = {}) {
  if (!env?.hooks) return base;
  const payout = createPayout(base);
  const c = { ...baseCtx(env, ctx), payout };
  for (const stage of STAGES) env.hooks.fire(stage, c);
  const r = resolvePayout(payout);
  if (env.log && r.sources.length) env.log.push({ type: 'payout', base: payout.base, total: r.total, plus: r.plus, times: r.times, sources: r.sources, label: ctx.label });
  return r.total;
}

/** Fire a result hook (bet:won / bet:lost / bet:push). Returns any refunds granted. */
export function fireResult(env, name, ctx = {}) {
  if (!env?.hooks) return 0;
  let refunded = 0;
  env.hooks.fire(name, {
    ...baseCtx(env, ctx),
    refund: (amount, source) => {
      refunded += amount;
      env.log?.push({ type: 'refund', amount, source });
    },
  });
  return refunded;
}

export const fire = (env, name, ctx = {}) => env?.hooks?.fire(name, baseCtx(env, ctx));
