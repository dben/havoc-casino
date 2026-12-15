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

/**
 * Run a win through the payout pipeline. Returns the final winnings.
 * `only(owner)` limits which items' payout handlers apply (see the roulette engine).
 */
export function settleWin(env, base, ctx = {}, only) {
  return settleParts(env, base, ctx, only).total;
}

/** Fire the payout stages and return the unresolved payout (null with no hook bus). */
export function collectPayout(env, base, ctx = {}, only) {
  if (!env?.hooks) return null;
  const payout = createPayout(base);
  const c = { ...baseCtx(env, ctx), payout };
  for (const stage of STAGES) env.hooks.fire(stage, c, only);
  return payout;
}

/** settleWin, also returning the pieces: { base, subtotal, plus, times, total }. */
export function settleParts(env, base, ctx = {}, only) {
  const payout = collectPayout(env, base, ctx, only);
  if (!payout) return { base, subtotal: base, plus: 1, times: 1, total: base };
  const r = resolvePayout(payout);
  if (env.log && r.sources.length) env.log.push({ type: 'payout', base: payout.base, total: r.total, plus: r.plus, times: r.times, sources: r.sources, label: ctx.label });
  return { base, subtotal: r.subtotal, plus: r.plus, times: r.times, total: r.total };
}

/**
 * Fire a result hook (bet:won / bet:lost / bet:push). Returns the money to hand back now.
 *
 * Handlers get two ways to give money back:
 *   refund(amount, source, onPaid?)  gives back part of a lost stake. `onPaid` runs only
 *     if the refund is actually paid, so one-use items (Rabbit's Foot, Whiskey Sour)
 *     mark themselves used there. A negative amount is an extra loss (Long Island).
 *   pay(amount, source)  a real payout on a lost bet (Neighbors). Never capped.
 *
 * With `deferred` (an array), positive refunds are queued there as
 * { amount, source, onPaid } instead of paid, for the engine to cap and pay with
 * settleRefunds(). Without it, everything is paid at once.
 */
export function fireResult(env, name, ctx = {}, deferred = null) {
  if (!env?.hooks) return 0;
  let now = 0;
  env.hooks.fire(name, {
    ...baseCtx(env, ctx),
    refund: (amount, source, onPaid) => {
      if (deferred && amount > 0) {
        deferred.push({ amount, source, onPaid });
        return;
      }
      now += amount;
      env.log?.push({ type: 'refund', amount, source });
      onPaid?.();
    },
    pay: (amount, source) => {
      now += amount;
      env.log?.push({ type: 'pay', amount, source });
    },
  });
  return now;
}

/**
 * Pay queued refunds, together never more than `room` (the round's loss before refunds),
 * so refunds can't make a round profitable (docs/05-roulette.md, rule 4). Refunds every
 * loss gets (chips, pocket mods) go first; one-use refunds (with onPaid) only fill what's
 * left, and stay unused when nothing is left. Returns the total paid.
 */
export function settleRefunds(env, deferred, room) {
  let paid = 0;
  const ordered = [...deferred.filter((r) => !r.onPaid), ...deferred.filter((r) => r.onPaid)];
  for (const r of ordered) {
    const amount = Math.min(r.amount, room - paid);
    if (amount <= 0) continue;
    paid += amount;
    env.log?.push({ type: 'refund', amount, source: r.source });
    r.onPaid?.();
  }
  return paid;
}

export const fire = (env, name, ctx = {}) => env?.hooks?.fire(name, baseCtx(env, ctx));
