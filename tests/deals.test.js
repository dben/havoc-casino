// Gaetano's rope deals (docs/deals.md): a once-a-night rescue at the Act 1/2 rope.
import { describe, it, expect } from 'vitest';
import { createRun, DEAL_HEAT } from '../src/run/run.js';
import { BOSS_MINIMUM, ropeFor } from '../src/run/economy.js';
import { BOUNTY_BY_ID, BOUNTY_PAY } from '../src/content/bounties.js';
import { GAMES } from '../src/run/map.js';

function memoryStorage() {
  const data = new Map();
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, String(v)), removeItem: (k) => data.delete(k) };
}

/** A regular night at the Act 1 rope: $20k needed, `bankroll` in hand, no markers, no Heat. */
function atRope(seed = 'DEAL-1', { bankroll = 8000, storage = null } = {}) {
  const run = createRun(storage);
  run.start(seed, { games: GAMES });
  run.lightCandle();
  run.takeOffer(run.state.offers.find((o) => o !== 'wheel_remembers') ?? run.state.offers[0]);
  run.toFloor();
  Object.assign(run.state, { archetype: 'regular', items: [], effects: {}, bankroll, markers: 0, screen: 'actEnd' });
  run.state.safe.amount = 0;
  run.state.run.heat = 0;
  return run;
}

/** Seat at a non-slot table of the current map and end the session with `net`. */
function playTable(run, net, { caught = false, bounty = false } = {}) {
  const S = run.state;
  const nodes = Object.values(S.map.nodes);
  const target = nodes.find((n) => n.type === 'table' && n.game !== 'slots');
  S.at = nodes.find((n) => n.next.includes(target.id))?.id ?? null;
  S.screen = 'map';
  S.node = null;
  run.enter(target.id);
  const s = S.session;
  if (bounty) S.node.bounty = { id: Object.keys(BOUNTY_BY_ID)[0], track: {}, met: true };
  else S.node.bounty = null;
  s.net = net;
  s.bankroll += net;
  s.roundsPlayed = s.minRounds;
  s.phase = 'bet';
  if (caught) S.run.caught = true;
  const progress = run.ctl.tableProgress();
  const before = S.bankroll;
  const summary = run.ctl.leave(s.game);
  return { progress, summary, before };
}

describe("Gaetano's deals", () => {
  it('leaves the normal rope alone when credit covers the gap or the gap is too wide', () => {
    const covered = atRope('DEAL-A', { bankroll: 10000 }); // $10k short, $10k credit
    expect(covered.dealOffer()).toBeNull();
    covered.rope({ borrowGap: true });
    expect(covered.state.run.act).toBe(2);
    expect(covered.state.markers).toBe(10000);

    const wide = atRope('DEAL-B', { bankroll: 8000 - 1 }); // $1 past twice Sal's $1k base minimum
    expect(wide.dealOffer()).toBeNull();
    expect(() => wide.takeDeal('partnership')).toThrow();
    wide.rope();
    expect(wide.state.ending.id).toBe('rope');
  });

  it('offers two distinct valid deals at the edge, the same pair every time', () => {
    const run = atRope('DEAL-C');
    const offer = run.dealOffer();
    expect(offer).toMatchObject({ short: 12000, credit: 10000, waived: 2 * BOSS_MINIMUM[1] });
    const ids = offer.options.map((o) => o.id);
    // No boss charm owned, so the Pawn isn't valid: the other two.
    expect(new Set(ids)).toEqual(new Set(['favor', 'partnership']));
    expect(offer.options.every((o) => o.cost)).toBe(true);
    expect(run.dealOffer().options.map((o) => o.id)).toEqual(ids);
    expect(atRope('DEAL-C').dealOffer().options.map((o) => o.id)).toEqual(ids);
  });

  it('spends all available credit on normal terms and waives the rest, with no extra cash', () => {
    const run = atRope('DEAL-D', { bankroll: 9000 });
    run.state.markers = 1000; // $9k credit left, $11k short, $2k waived
    run.takeDeal('partnership');
    const S = run.state;
    expect(S.run.act).toBe(2);
    expect(S.bankroll).toBe(18000);
    expect(S.markers).toBe(1000 + 250 + 9000); // old marker pays vig; the rope marker skips it
    expect(S.deal).toMatchObject({ id: 'partnership', act: 1, credit: 9000, waived: 2000, until: 2, cut: 0 });
    // Normal terms: that vig puts you past the credit line, so Collection comes as usual.
    expect(S.node?.event).toBe('collection');
  });

  it('The Favor takes +40 Heat at once, only if it fits under 100 and the cap', () => {
    const run = atRope('DEAL-E');
    run.state.run.heat = 59;
    run.takeDeal('favor');
    expect(run.state.run.heat).toBe(59 + DEAL_HEAT);

    const hot = atRope('DEAL-F');
    hot.state.run.heat = 60;
    expect(hot.dealOffer().options.map((o) => o.id)).toEqual(['partnership']);
    expect(() => hot.takeDeal('favor')).toThrow();

    const shades = atRope('DEAL-G');
    shades.state.items.push({ id: 'mirror_shades', state: {}, up: 0 });
    shades.state.run.heat = 34; // 74 is the Mirror Shades cap
    expect(shades.dealOffer().options.some((o) => o.id === 'favor')).toBe(false);
  });

  it("The Pawn forfeits this act's boss charm only when you own one", () => {
    const run = atRope('DEAL-H');
    run.state.run.heat = 80; // no Favor
    run.state.items.push({ id: 'black_pearl', state: {}, up: 0 }); // Valentina's: not eligible at Sal's rope
    expect(run.dealOffer().options.map((o) => o.id)).toEqual(['partnership']);
    run.state.items.push({ id: 'pit_pass', state: {}, up: 0 });
    const pawn = run.dealOffer().options.find((o) => o.id === 'pawn');
    expect(pawn).toMatchObject({ charm: 'pit_pass' });
    expect(pawn.cost).toMatch(/Pit Pass/);
    run.takeDeal('pawn');
    expect(run.owns('pit_pass')).toBe(false);
    expect(run.owns('black_pearl')).toBe(true);
    expect(run.state.deal).toMatchObject({ id: 'pawn', charm: 'pit_pass' });
  });

  it('The Partnership takes 25% rounded up of winning tables next act, not losses, bounties or caught tables', () => {
    const run = atRope('DEAL-I');
    run.takeDeal('partnership');

    const win = playTable(run, 1001);
    expect(win.progress.partner).toMatchObject({ cut: 251, until: 2 });
    expect(win.progress.profit).toBe(1001 - win.summary.fee - 251);
    expect(win.summary.partnerCut).toBe(251);
    expect(run.state.bankroll).toBe(win.before + 1001 - 251);
    expect(run.state.deal.cut).toBe(251);

    const loss = playTable(run, -500);
    expect(loss.summary.partnerCut).toBe(0);

    const bounty = playTable(run, 400, { bounty: true });
    expect(bounty.summary.bounty).toBe(BOUNTY_PAY * run.state.node.minimum);
    expect(bounty.summary.partnerCut).toBe(100); // 25% of the $400 net; the bounty isn't shared

    const caught = playTable(run, 2000, { caught: true });
    expect(caught.progress.partner.cut).toBe(0);
    expect(caught.summary.partnerCut).toBe(0);
    expect(run.state.deal.cut).toBe(351);
  });

  it('The Partnership expires when the next act ends', () => {
    const run = atRope('DEAL-J');
    run.takeDeal('partnership');
    run.state.screen = 'actEnd';
    run.state.bankroll = 1_000_000;
    run.rope();
    expect(run.state.run.act).toBe(3);
    expect(playTable(run, 1000).summary.partnerCut).toBe(0);
  });

  it('comes once a night, for every archetype at Acts 1 and 2', () => {
    const run = atRope('DEAL-K');
    run.takeDeal('favor');
    run.state.run.heat = 0;
    Object.assign(run.state, { screen: 'actEnd', bankroll: ropeFor('starter', 3) - 10000 - 2 * BOSS_MINIMUM[2], markers: 0 });
    expect(run.dealOffer()).toBeNull();

    const fresh = atRope('DEAL-L');
    fresh.state.run.act = 2;
    Object.assign(fresh.state, { bankroll: ropeFor('starter', 3) - 10000 - 2 * BOSS_MINIMUM[2] });
    expect(fresh.dealOffer()?.waived).toBe(2 * BOSS_MINIMUM[2]);
    fresh.state.run.act = 3;
    expect(fresh.dealOffer()).toBeNull();

    const other = atRope('DEAL-M');
    for (const id of ['exdealer', 'nonna']) {
      other.state.archetype = id;
      expect(other.dealOffer()).toBeTruthy();
    }
    const tut = atRope('DEAL-N');
    tut.state.tutorial = true;
    expect(tut.dealOffer()).toBeNull();
  });

  it('survives a reload, and old saves without deal state still get one', () => {
    const storage = memoryStorage();
    const run = atRope('DEAL-O', { storage });
    delete run.state.deal;
    delete run.state.archetype; // an older save
    run.save();
    const old = createRun(storage);
    expect(old.dealOffer().options).toHaveLength(2);
    old.takeDeal('partnership');
    const again = createRun(storage);
    expect(again.state.deal).toMatchObject({ id: 'partnership', until: 2 });
    expect(playTable(again, 400).summary.partnerCut).toBe(100);
  });
});
