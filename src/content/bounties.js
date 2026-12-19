// Table bounties (docs/02-run-structure.md): one optional goal per table.
// check(track, events, session) reads one action's engine events and returns
// true once the goal is met. `track` is the bounty's saved scratch state.
// Meeting a bounty pays BOUNTY_PAY × the table minimum when the session ends.

export const BOUNTY_PAY = 3;

const settled = (events) => events.find((e) => e.type === 'settle' || e.type === 'spin');

/** Count consecutive winning rounds. */
function streak(n) {
  return (track, events) => {
    const e = settled(events);
    if (!e) return false;
    track.run = e.net > 0 ? (track.run ?? 0) + 1 : 0;
    return track.run >= n;
  };
}

export const bounties = [
  { id: 'bj_streak', game: 'blackjack', text: 'Win 3 hands in a row', check: streak(3) },
  {
    id: 'bj_natural', game: 'blackjack', text: 'Get a blackjack',
    check: (t, events) => events.some((e) => e.type === 'settle' && e.hands.some((x) => x.result === 'blackjack')),
  },
  {
    id: 'bj_double', game: 'blackjack', text: 'Win a doubled hand',
    check: (t, events, s) => events.some((e) => e.type === 'settle' && e.hands.some((x) => x.result === 'win' && x.bet > s.lastBet)),
  },
  { id: 'rl_streak', game: 'roulette', text: 'Win 3 spins in a row', check: streak(3) },
  {
    id: 'rl_straight', game: 'roulette', text: 'Hit a straight-up number',
    check: (t, events) => events.some((e) => e.type === 'spin' && e.results.some((r) => r.result === 'win' && r.id.startsWith('straight:'))),
  },
  {
    id: 'rl_dozen', game: 'roulette', text: 'Win a dozen bet twice',
    check: (t, events) => {
      const e = events.find((x) => x.type === 'spin');
      if (e?.results.some((r) => r.result === 'win' && r.id.startsWith('dozen:'))) t.n = (t.n ?? 0) + 1;
      return (t.n ?? 0) >= 2;
    },
  },
  {
    id: 'sl_free', game: 'slots', text: 'Trigger free spins',
    check: (t, events) => events.some((e) => e.type === 'freeSpins'),
  },
  {
    id: 'sl_big', game: 'slots', text: 'A pull that pays 10× its bet',
    check: (t, events, s) => events.some((e) => e.type === 'settle' && e.paid >= s.lineBet * s.lines.length * 10),
  },
  { id: 'sl_streak', game: 'slots', text: 'Win 3 pulls in a row', check: (t, events) => {
    const e = events.find((x) => x.type === 'settle');
    if (!e) return false;
    t.run = e.paid > 0 ? (t.run ?? 0) + 1 : 0;
    return t.run >= 3;
  } },
  { id: 'pk_streak', game: 'poker', text: 'Win 3 hands in a row', check: streak(3) },
  {
    id: 'pk_straight', game: 'poker', text: 'Play a straight or better',
    check: (t, events) => events.some((e) => e.type === 'settle' && e.result !== 'fold' && ['straight', 'trips', 'straightFlush'].includes(e.category)),
  },
  {
    id: 'pk_pairplus', game: 'poker', text: 'Win Pair Plus with a flush or better',
    check: (t, events) => events.some((e) => e.type === 'settle' && e.pairPlusWon > 0 && e.category !== 'pair'),
  },
  {
    id: 'cr_points', game: 'craps', text: 'Make 2 points',
    check: (t, events) => {
      for (const e of events) if (e.type === 'settle' && e.pointMade) t.n = (t.n ?? 0) + 1;
      return (t.n ?? 0) >= 2;
    },
  },
  {
    id: 'cr_hard', game: 'craps', text: 'Win a hardway bet',
    check: (t, events) => events.some((e) => e.type === 'settle' && e.results.some((r) => r.spot.startsWith('hard') && r.result === 'win')),
  },
  {
    id: 'cr_long', game: 'craps', text: 'Throw 8 rolls without sevening out',
    check: (t, events) => events.some((e) => e.type === 'settle' && e.rolls >= 8),
  },
];

export const BOUNTY_BY_ID = Object.fromEntries(bounties.map((b) => [b.id, b]));
