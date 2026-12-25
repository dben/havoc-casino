// Boss twists (docs/02-run-structure.md, "Boss twists"). Each boss rolls one house rule
// for the night. All of them show from 8 PM, so you can draft for them.
// The first of each boss's list is the original rule: the tutorial, older saves and a
// boss with no roll use it.
//
//   id, boss, text (starts a sentence), sub (nameplate), quote (first meeting),
//   setup?(config)  runs before the items' setup, so an item can still change it

export const twists = [
  // ---------- Sal: blackjack ----------
  {
    id: 'sal_shuffle', boss: 'sal', sub: 'Reshuffles every hand',
    text: 'Reshuffles every hand and hits soft 17.',
    quote: '"My table, my rules. I shuffle every hand, so don\'t bother counting, and the dealer hits soft seventeen.',
    setup: (cfg) => { Object.assign(cfg.rules, { decks: 6, hitSoft17: true, penetration: 0 }); },
  },
  {
    id: 'sal_even', boss: 'sal', sub: 'Blackjack pays 1 to 1',
    text: 'Blackjack pays 1 to 1.',
    quote: '"My table, my rules. A blackjack pays even money here. You want three to two, go find a nicer casino.',
    setup: (cfg) => { cfg.rules.blackjackPays = 1; },
  },
  {
    id: 'sal_nodouble', boss: 'sal', sub: 'No doubling',
    text: 'No doubling down.',
    quote: '"My table, my rules. Nobody doubles. One bet a hand, and you live with it.',
    setup: (cfg) => { cfg.rules.noDouble = true; },
  },

  // ---------- Countess Valentina: roulette ----------
  {
    id: 'val_number', boss: 'valentina', sub: 'Names a number',
    text: 'Names a number before each spin. If the ball lands there, nothing pays.',
    quote: '"Before every spin I name a number. If the ball finds it, the wheel pays no one. It is my wheel. I am allowed to be greedy."',
  },
  {
    id: 'val_red', boss: 'valentina', sub: 'Red pays nothing',
    text: 'Red numbers pay nothing.',
    quote: '"Tonight I do not care for red. If the ball lands on it, the wheel pays no one. It is my wheel. I am allowed to be greedy."',
    setup: (cfg) => { cfg.rules.deadColor = 'red'; },
  },
  {
    id: 'val_black', boss: 'valentina', sub: 'Black pays nothing',
    text: 'Black numbers pay nothing.',
    quote: '"Tonight black belongs to me. If the ball lands on it, the wheel pays no one. It is my wheel. I am allowed to be greedy."',
    setup: (cfg) => { cfg.rules.deadColor = 'black'; },
  },

  // ---------- Gaetano: Sette e Mezzo ----------
  {
    id: 'gae_charm', boss: 'gaetano', sub: 'Takes a charm each hand',
    text: 'Pockets one of your charms each hand.',
    quote: '"Every hand, I hold on to one of your little charms. Only for the hand. Call it a family custom."',
  },
  {
    id: 'gae_natural', boss: 'gaetano', sub: 'Two-card 7½ pays 2 to 1',
    text: 'A two-card 7½ pays 2 to 1, down from 3 to 1.',
    quote: '"Two cards, seven and a half: tonight it pays two for one, where my father paid three. He was a generous man. He died broke."',
    setup: (cfg) => { cfg.rules.naturalPays = 2; },
  },
  {
    id: 'gae_stand', boss: 'gaetano', sub: 'Stands on 5½',
    text: 'Draws until he has 5½, up from 5.',
    quote: '"I used to stop at five. I am older now, and I would like to win more. Tonight I draw until five and a half."',
    setup: (cfg) => { cfg.rules.bankerStands = 5.5; },
  },

  // ---------- Carmine: Three Card Poker (the Estate) ----------
  // His dealer always qualifies, whatever he rolls (configFor in src/run/run.js).
  {
    id: 'car_qualify', boss: 'carmine', sub: 'Dealer always qualifies',
    text: 'His dealer always qualifies.',
    quote: '"Three Card Poker. Eight hands. My dealer don\'t need a Queen. My dealer always plays."',
  },
  {
    id: 'car_nofold', boss: 'carmine', sub: 'No folding',
    text: 'His dealer always qualifies, and you can\'t fold.',
    quote: '"Three Card Poker. Eight hands. My dealer always plays, and nobody folds at my table. You sit down, you see it through."',
    setup: (cfg) => { cfg.rules.noFold = true; },
  },
  {
    id: 'car_nobonus', boss: 'carmine', sub: 'No Ante Bonus',
    text: 'His dealer always qualifies, and the Ante Bonus is off.',
    quote: '"Three Card Poker. Eight hands. My dealer always plays. And you want a bonus? Win. That\'s the bonus."',
    setup: (cfg) => { cfg.rules.anteBonus = { straight: 0, trips: 0, straightFlush: 0 }; },
  },
];

export const TWIST_BY_ID = Object.fromEntries(twists.map((t) => [t.id, t]));
export const twistsFor = (boss) => twists.filter((t) => t.boss === boss);

/** One twist per boss: { sal: id, valentina: id, ... }. Every boss rolls, so the house doesn't change the others. */
export function rollTwists(stream) {
  return Object.fromEntries(['sal', 'valentina', 'gaetano', 'carmine'].map((b) => [b, stream.pick(twistsFor(b)).id]));
}

/** A boss's twist on a night (S), or their original rule when the night has none. */
export const twistOf = (S, boss) => TWIST_BY_ID[S?.twists?.[boss]] ?? twistsFor(boss)[0];
