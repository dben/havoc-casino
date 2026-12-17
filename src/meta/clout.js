// What a finished night pays toward the meta layer (docs/09-meta-progression.md):
// Clout for the Black Book, and Gaetano's Respect. Pure: reads the run state only.

/** Clout earnings. Peak and surplus are per this many dollars. */
export const CLOUT = { node: 2, boss: 25, peakPer: 10000, feat: 10, win: 150, surplusPer: 20000, skip: 3 };
const BOSS_ACT = { sal: 1, valentina: 2, gaetano: 3 };

/**
 * Clout for one night, line by line.
 * @param S      the run state, with S.ending set
 * @param tier   the house tier (1 for now)
 * @returns      { lines: [{ label, amount }], total }
 */
export function cloutFor(S, tier = 1) {
  const e = S.ending;
  const lines = [];
  const add = (label, amount) => { if (amount > 0) lines.push({ label, amount }); };
  const nodes = S.stats.nodes ?? 0;
  add(`${nodes} stop${nodes === 1 ? '' : 's'} cleared`, nodes * CLOUT.node);
  for (const [id, b] of Object.entries(S.bosses ?? {})) {
    if (b.beaten) add(`Beat ${id === 'sal' ? 'Sal' : id === 'valentina' ? 'Countess Valentina' : 'Gaetano'}`, CLOUT.boss * (BOSS_ACT[id] ?? 1));
  }
  add('Peak bankroll', Math.floor(S.stats.peak / CLOUT.peakPer));
  const feats = e.feats?.length ?? 0;
  add(`${feats} new feat${feats === 1 ? '' : 's'}`, feats * CLOUT.feat);
  if (e.won) {
    add('Got the house back', CLOUT.win * tier);
    add('Surplus over the house', Math.floor(Math.max(0, e.netWorth - e.house) / CLOUT.surplusPer));
  }
  const skips = S.stats.skips ?? 0;
  add(`${skips} reward${skips === 1 ? '' : 's'} skipped`, skips * CLOUT.skip);
  return { lines, total: lines.reduce((a, l) => a + l.amount, 0) };
}

/**
 * Gaetano's Respect for one night (docs/10-gaetano-and-story.md): bosses beaten and markers
 * paid in full earn it; losing to Carmine, getting Collected and stiffing a Favor cost it.
 */
export function respectFor(S) {
  const e = S.ending;
  let r = 0;
  r += 2 * Object.values(S.bosses ?? {}).filter((b) => b.beaten).length;
  if (S.stats.borrowed && !e.markers && e.id !== 'collected') r += 3; // borrowed and paid it all back
  r -= 2 * (S.stats.officeLosses ?? 0);
  if (e.id === 'collected') r -= 5;
  r += S.stats.respectAdj ?? 0; // Favors that came due
  return r;
}
