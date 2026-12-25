// M3: the full night. Acts 2–3, the Cage, Valentina and Gaetano, dawn, milestones and feats,
// item slots, and Frankie's tutorial.
import { describe, it, expect } from 'vitest';
import { createRun, TUTORIAL_SEED } from '../src/run/run.js';
import { ENGINES, nodeMinimum, rowClock, CHARM_SLOTS, ACTIVE_SLOTS } from '../src/run/economy.js';
import { ITEMS } from '../src/content/items/index.js';
import { isBlackjack } from '../src/games/blackjack/cards.js';
import { createRng } from '../src/core/rng.js';
import { GAMES } from '../src/run/map.js';

/** A run on the floor, Offer taken, with a clean $10k. */
function onFloor(seed, opts = {}) {
  const run = createRun(null);
  run.start(seed, { games: GAMES, twists: {}, ...opts });
  run.lightCandle();
  run.takeOffer(run.state.offers.find((o) => o !== 'wheel_remembers') ?? run.state.offers[0]);
  Object.assign(run.state, { bankroll: 10000, markers: 0 });
  run.state.run.heat = 0;
  run.toFloor();
  return run;
}

/** Step past the rope until the run reaches act n. */
function toAct(run, n, bankroll = 1_000_000) {
  while (run.state.run.act < n) {
    run.state.screen = 'actEnd';
    run.state.bankroll = bankroll;
    run.rope();
  }
  return run;
}

/** Enter the first node of a type, from the node that leads to it. */
function enterType(run, type) {
  const S = run.state;
  const nodes = Object.values(S.map.nodes);
  const target = nodes.find((x) => x.type === type);
  if (!target) return null;
  S.at = nodes.find((x) => x.next.includes(target.id))?.id ?? null;
  S.screen = 'map';
  S.node = null;
  run.enter(target.id);
  return target;
}

const charmIds = ITEMS.filter((it) => it.family === 'charm').map((it) => it.id);

describe('acts', () => {
  it('the rope opens Act 2 with a new map, higher minimums, a later clock and vig on markers', () => {
    const run = onFloor('ACT-1');
    run.state.markers = 2000;
    toAct(run, 2);
    const S = run.state;
    expect(S.run.act).toBe(2);
    expect(S.markers).toBe(2500);
    expect(S.stats.vig).toBe(500);
    expect(S.clock).toBe(180);
    expect(rowClock(1, 2)).toBe(180);
    const table = Object.values(S.map.nodes).find((x) => x.row === 1 && x.type === 'table' && x.game !== 'slots');
    expect(nodeMinimum(table, S.bankroll, 2)).toBe(1000);
    const boss = Object.values(S.map.nodes).find((x) => x.type === 'boss');
    expect(boss.game).toBe('roulette');
    expect(boss.boss).toBe('valentina');
  });

  it('the rope counts the safe deposit box and refuses a short bankroll', () => {
    const run = onFloor('ACT-2');
    toAct(run, 2);
    run.state.screen = 'actEnd';
    run.state.bankroll = 80000;
    run.state.safe.amount = 30000;
    expect(run.ropeNeeded()).toBe(100000); // 40% of the Starter Home
    expect(run.ropeHave()).toBe(110000);
    run.rope();
    expect(run.state.run.act).toBe(3);
    const short = onFloor('ACT-2b');
    Object.assign(short.state, { screen: 'actEnd', bankroll: 10000, credit: 0 });
    expect(() => short.rope({ borrowGap: true })).toThrow();
    short.rope();
    expect(short.state.ending.id).toBe('rope');
  });

  it('a rope loan skips its first vig, so a full-credit loan brings no Collection', () => {
    const run = onFloor('ACT-4');
    Object.assign(run.state, { screen: 'actEnd', bankroll: 10000, markers: 0 });
    run.rope({ borrowGap: true }); // $20k rope, $10k short: the whole credit line
    expect(run.state.run.act).toBe(2);
    expect(run.state.markers).toBe(10000);
    expect(run.state.stats.vig).toBe(0);
    expect(run.state.screen).toBe('map');
    // Older markers still pay vig.
    const old = onFloor('ACT-4b');
    Object.assign(old.state, { screen: 'actEnd', bankroll: 16000, markers: 4000 });
    old.rope({ borrowGap: true });
    expect(old.state.markers).toBe(4000 + 1000 + 4000);
    expect(old.state.stats.vig).toBe(1000);
  });

  it('sends Carmine when markers pass the credit line at an act start', () => {
    const run = onFloor('ACT-3');
    run.state.markers = run.state.credit;
    toAct(run, 2);
    expect(run.state.screen).toBe('encounter');
    expect(run.state.node.event).toBe('collection');
    run.choose(1);
    expect(run.state.run.heat).toBe(30);
    run.leaveNode();
    expect(run.state.screen).toBe('map');
  });
});

describe('the Cage', () => {
  it('banks money for a 10% fee and pays it out at a different Cage for 5%', () => {
    const run = onFloor('CAGE-1');
    const S = run.state;
    S.screen = 'cage';
    S.node = { id: 'c1', type: 'cage' };
    expect(run.deposit(5000)).toBe(500);
    expect(S.safe.amount).toBe(4500);
    expect(run.netWorth()).toBe(5000 + 4500);
    expect(() => run.withdraw(1000)).toThrow();
    S.node = { id: 'c2', type: 'cage' };
    expect(run.withdraw(2000)).toBe(100);
    expect(S.bankroll).toBe(5000 + 1900);
    expect(S.safe.amount).toBe(2500);
  });
});

describe('bosses', () => {
  it('Countess Valentina names a pocket, and the ball landing there pays nothing', () => {
    const run = toAct(onFloor('VAL-1'), 2);
    run.state.bankroll = 100000;
    enterType(run, 'boss');
    const s = run.state.session;
    expect(s.game).toBe('roulette');
    expect(s.minimum).toBe(10000);
    const hers = run.state.node.bossState.pocket;
    expect(hers).toBeDefined();
    expect(run.ctl.dealer().sub).toBe(`Her number: ${hers}`);
    for (const p of s.wheel) p.weight = String(p.pocket) === String(hers) ? 1 : 0;
    const r = run.ctl.act('roulette', { type: 'spin', bets: [{ id: `straight:${hers}`, amount: 10000 }] });
    expect(r.events.find((e) => e.type === 'spin').pocket).toEqual(hers);
    expect(run.state.session?.net ?? r.summary.net).toBe(-10000);
  });

  it('Gaetano deals Sette e Mezzo, holds one of your charms each hand, and his table leads to dawn', () => {
    const run = toAct(onFloor('GAE-1'), 3);
    run.state.items = [{ id: 'lucky_penny', state: {} }];
    run.state.bankroll = 100000;
    enterType(run, 'boss');
    expect(run.state.session.game).toBe('settemezzo');
    expect(run.state.node.bossState.taken).toBe('lucky_penny');
    expect(run.ctl.dealer().sub).toBe('Holding your Lucky Penny');
    // A held item adds nothing: play out and check no Lucky Penny payout shows.
    const sources = [];
    let r;
    do {
      const ses = run.state.session;
      const a = ses.phase === 'bet' ? { type: 'bet', amount: ses.minimum } : { type: 'stand' };
      r = run.ctl.act('settemezzo', a);
      for (const e of r.log ?? []) if (e.source) sources.push(e.source);
    } while (!r.over);
    expect(sources).not.toContain('Lucky Penny');
    run.collect();
    while (run.state.screen === 'reward') run.takeReward(null);
    expect(run.state.screen).toBe('dawn');
  });
});

describe('dawn', () => {
  /** Put the run at dawn with a bankroll, markers and a Gaetano result. */
  function atDawn(seed, { bankroll, markers = 0, safe = 0, beaten }) {
    const run = toAct(onFloor(seed), 3);
    Object.assign(run.state, { bankroll, markers, screen: 'dawn' });
    run.state.safe.amount = safe;
    run.state.dawn = { beaten, net: beaten ? 5000 : -5000, repaid: 0, mustWalk: false, settled: false };
    return run;
  }

  it('Collected when cash and the safe cannot cover the markers', () => {
    const run = atDawn('DAWN-1', { bankroll: 1000, markers: 5000, safe: 2000, beaten: true });
    run.settleDawn();
    expect(run.state.ending.id).toBe('collected');
  });

  it('repays markers from cash, then the safe; short of the house is a Dawn short', () => {
    const run = atDawn('DAWN-2', { bankroll: 100000, markers: 120000, safe: 50000, beaten: true });
    run.settleDawn();
    expect(run.state.dawn.repaid).toBe(120000);
    expect(run.state.ending.id).toBe('dawnShort');
    expect(run.state.ending.netWorth).toBe(30000);
  });

  it('beating Gaetano with the price in hand wins at dawn', () => {
    const run = atDawn('DAWN-3', { bankroll: 300000, beaten: true });
    run.settleDawn();
    expect(run.state.ending.id).toBe('dawnWin');
    expect(run.state.ending.won).toBe(true);
  });

  it('losing to Gaetano with the price in hand means a Walk Out with no Turn Back', () => {
    const run = atDawn('DAWN-4', { bankroll: 300000, beaten: false });
    run.settleDawn();
    expect(run.state.dawn.mustWalk).toBe(true);
    run.scram();
    expect(run.state.walkout.final).toBe(true);
    expect(() => run.turnBack()).toThrow();
  });

  it('a Turn Back lock never blocks the dawn Walk Out', () => {
    const run = atDawn('DAWN-5', { bankroll: 300000, beaten: false });
    run.state.scramLock = true;
    run.settleDawn();
    expect(run.state.dawn.mustWalk).toBe(true);
    run.scram();
    expect(run.state.walkout.final).toBe(true);
  });
});

describe('High Water and feats', () => {
  it('records milestones at the peak and keeps them only on a win', () => {
    const win = onFloor('HW-1');
    win.state.bankroll = 600000;
    win.save();
    expect(win.state.milestones.map((m) => m.id)).toEqual(['x2']);
    expect(win.end('scrammed').milestones[0].awarded).toBe(true);
    const lose = onFloor('HW-2');
    lose.state.bankroll = 600000;
    lose.save();
    expect(lose.end('busted').milestones[0].awarded).toBe(false);
  });

  it('Icarus: reach $1M (or 4× the house), then crash', () => {
    const run = onFloor('HW-3');
    run.state.bankroll = 1_100_000;
    run.save();
    run.state.bankroll = 0;
    expect(run.end('busted').feats).toContain('icarus');
    const safe = onFloor('HW-4');
    safe.state.bankroll = 1_100_000;
    safe.save();
    expect(safe.end('scrammed').feats).not.toContain('icarus');
  });
});

describe('item slots', () => {
  it(`holds ${CHARM_SLOTS} charms; a seventh replaces one you name`, () => {
    const run = onFloor('SLOT-1');
    const S = run.state;
    S.items = charmIds.slice(0, CHARM_SLOTS).map((id) => ({ id, state: {} }));
    const incoming = charmIds[CHARM_SLOTS];
    expect(run.slotClash(incoming)).toHaveLength(CHARM_SLOTS);
    S.screen = 'reward';
    S.node = { id: null, stage: 'pick', rewards: [{ kind: 'item', id: incoming }] };
    expect(() => run.takeReward(0)).toThrow(/charm slots are full/);
    run.takeReward(0, { replace: 2 });
    expect(S.items.map((e) => e.id)).toContain(incoming);
    expect(S.items.map((e) => e.id)).not.toContain(charmIds[2]);
    expect(S.items).toHaveLength(CHARM_SLOTS);
  });

  it(`holds ${ACTIVE_SLOTS} active items per game`, () => {
    const run = onFloor('SLOT-2');
    const active = (game) => ITEMS.filter((it) => it.game === game && ['move', 'chip', 'control', 'mult'].includes(it.family));
    const sl = active('slots');
    run.state.items = sl.slice(0, ACTIVE_SLOTS).map((it) => ({ id: it.id, state: {} }));
    expect(run.slotClash(sl[ACTIVE_SLOTS].id)).toHaveLength(ACTIVE_SLOTS);
    expect(run.slotClash(active('roulette')[0].id)).toBeNull();
    expect(run.slotClash(charmIds[0])).toBeNull();
  });
});

describe("Frankie's tutorial", () => {
  it('is a short fixed map on the trailer house, dealing a natural on the first hand', () => {
    const run = createRun(null);
    run.startTutorial();
    const S = run.state;
    expect(S.seed).toBe(TUTORIAL_SEED);
    expect(S.tutorial).toBe(true);
    expect(run.house().price).toBe(40000);
    expect(S.map.rows).toBe(6);
    expect(S.screen).toBe('map');
    const first = run.choices().filter((c) => c.ok)[0];
    run.enter(first.id);
    expect(S.session.game).toBe('blackjack');
    expect(S.session.minimum).toBe(100);
    run.ctl.act('blackjack', { type: 'bet', amount: 100 });
    expect(isBlackjack(run.state.session.hands[0].cards)).toBe(true);
  });

  it('at the door, Gaetano covers the gap with a marker, and Sal walks you out', () => {
    const run = createRun(null);
    run.startTutorial();
    const S = run.state;
    S.bankroll = 15000;
    S.screen = 'door';
    expect(() => run.scram()).toThrow();
    run.coverGap();
    expect(S.markers).toBe(25000);
    expect(run.cash()).toBe(40000);
    run.scram();
    expect(S.walkout.final).toBe(true);
    expect(S.walkout.mood).toBe('annoyed');
  });

  it('going home short ends the night with no milestones', () => {
    const run = createRun(null);
    run.startTutorial();
    run.state.bankroll = 500000;
    run.save();
    run.state.screen = 'door';
    expect(run.end('short').milestones).toEqual([]);
  });
});

describe('engines', () => {
  it('a slot session that cannot afford a pull is over at once', () => {
    const s = ENGINES.slots.createSession({ bankroll: 10, minimum: 25 }, { rng: createRng('broke') });
    expect(ENGINES.slots.isOver(s)).toBe(true);
  });
});

describe('legendary cards from bosses', () => {
  const beat = (run, extra = {}) => {
    enterType(run, 'boss');
    Object.assign(run.state.node, { result: { beaten: true, net: 50000, tier: 2 }, ...extra });
    run.state.screen = 'table';
    run.collect();
    return run.state.node.bossCharms;
  };

  it("a clean win over Sal offers Sal's Marked Queen; a moved table doesn't", () => {
    expect(beat(onFloor('MQ-1'))).toContain('marked_queen');
    expect(beat(onFloor('MQ-2'), { moved: true })).not.toContain('marked_queen');
  });

  it("Valentina always offers Valentina's Black Queen", () => {
    const charms = beat(toAct(onFloor('BQ-1'), 2));
    expect(charms).toContain('black_queen');
    expect(charms).toHaveLength(3);
  });

  it('Gaetano never pockets a Shoe Card', () => {
    const run = toAct(onFloor('GAE-SHOE'), 3);
    run.state.items = [{ id: 'gilded_ace', state: {} }, { id: 'devils_ace', state: {} }, { id: 'iron_queen', state: {} }];
    run.state.bankroll = 100000;
    enterType(run, 'boss');
    const st = run.state.node.bossState;
    expect(st.taken).toBe(null);
  });
});
