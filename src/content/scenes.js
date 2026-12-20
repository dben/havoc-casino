// Character scenes: short click-through dialogue the first time you meet someone
// (docs/10-gaetano-and-story.md). Each scene is a few pages; a page is narration
// (no `by`) or a line from a character. Text can be a function of the context:
//   { name, first, job, house, cause, where, stage }
// `where` is the screen the scene plays on, for scenes that can start in more than one place.
//
// Seen scenes are kept in the profile (scenes: [ids]). Carmine's scenes play on every
// visit to the Back Office: his first one once, then one of the short ones.

export const SPEAKERS = {
  frankie: { name: 'Frankie Russo', portrait: 'portrait.frankie' },
  gaetano: { name: 'Gaetano', portrait: 'portrait.gaetano' },
  stan: { name: 'Stan', portrait: 'portrait.stan' },
  sal: { name: 'Sal', portrait: 'portrait.sal' },
  valentina: { name: 'Countess Valentina', portrait: 'portrait.valentina' },
  carmine: { name: 'Carmine', portrait: 'portrait.carmine' },
};

const article = (job) => (/^(a|an) /.test(job) ? job : `${/^[aeiou]/i.test(job) ? 'an' : 'a'} ${job}`);
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

export const scenes = [
  {
    id: 'arrival', title: 'Frankie\'s Night', cast: 'frankie',
    pages: [
      { text: 'Frankie Russo drove a forklift for nineteen years and spent most weekends at the dog track. This morning the bank put a padlock on the trailer.' },
      { text: 'Forty thousand dollars buys it back. Frankie has ten: the savings account, the truck\'s resale value, and a coffee can that used to be for a vacation.' },
      { by: 'frankie', text: '"The Havoc\'s open till dawn. I just need one good night. Everybody gets one good night, right?"' },
      { text: 'It\'s a little before eight. The neon over the door buzzes like it knows something.' },
    ],
  },
  {
    id: 'gaetano', title: 'Gaetano', cast: 'gaetano',
    pages: [
      { text: ({ name, where }) => (where === 'shrine'
        ? `A small shrine stands by the Havoc's side door: a plaster saint, a rack of candles, a coin slot. ${name} lights one. When ${name.split(' ')[0]} looks up, a man in a charcoal suit is standing there.`
        : `A man in a charcoal suit waves ${name} over to a quiet booth by the door, as if they'd arranged to meet.`) },
      { by: 'gaetano', text: '"San Gaetano is the patron saint of gamblers. People light candles to him when things get bad." He smiles. "Same name as me. Gaetano."' },
      { by: 'gaetano', text: ({ first, job, house, cause }) => `"And you're ${first}. ${cap(article(job))}. You lost ${house} this morning, to ${cause}. I'm sorry. Truly."` },
      { by: 'gaetano', text: '"The Havoc is open until dawn, and I know the place very well. A little money, a favor, a word with the right people. You pay me back when it suits you, and we stay friends."' },
      { text: ({ stage }) => (stage >= 1
        ? 'He doesn\'t say what happens if you don\'t. Behind him, every candle on the rack leans his way, as if there\'s a draft.'
        : 'He doesn\'t say what happens if you don\'t, and somehow you don\'t think to ask.') },
    ],
  },
  {
    id: 'stan', title: 'Stan', cast: 'stan',
    pages: [
      { text: ({ stage }) => `Stan's Bar sits in the middle of the floor like a lifeboat. The bartender is older than the carpet, and his name tag ${stage >= 5 ? 'is unfolded. It reads S. GAETANO' : stage >= 3 ? 'is folded over, though the fold has slipped. It reads S.TANO' : 'is folded over so it reads S.TAN'}.` },
      { by: 'stan', text: ({ first }) => `"Sit down, ${first}. No, I don't know you. I just know the look."` },
      { by: 'stan', text: '"Water\'s free, coffee\'s cheap, and nobody can take your money while you\'re on that stool. I\'ve poured here longer than anybody\'s been counting."' },
      { by: 'stan', text: '"Ask me about any table on the floor and I\'ll tell you the truth. Mostly the truth is that the house wins. If you get ahead tonight, walk out the door."' },
      { text: 'He doesn\'t ask what brought you in. When Gaetano\'s name comes up, Stan wipes the same spot on the bar for a long time.' },
    ],
  },
  {
    id: 'sal', title: 'Sal', cast: 'sal',
    pages: [
      { text: 'Sal runs the pit on the Main Floor. He\'s sweating through a good shirt, and he\'s been working the same toothpick since the Carter administration.' },
      { by: 'sal', text: '"I know who you came in with. Everybody who talks to Gaetano ends up at my table sooner or later."' },
      { by: 'sal', text: ({ where }) => (where === 'walkout'
        ? '"You want to walk out with all that? Fine. You know In-Between? I deal two, you call the third: between them or outside. Win enough calls and you go. Miss too many and the money stays."'
        : '"My table, my rules. I shuffle every hand, so don\'t bother counting, and the dealer hits soft seventeen. Play eight hands, finish ahead, and you get something from the drawer."') },
      { by: 'sal', text: '"And if you try to leave with real money, I\'ll be standing in the door with a deck of cards. Nothing personal. I just hate watching it go."' },
    ],
  },
  {
    id: 'valentina', title: 'Countess Valentina', cast: 'valentina',
    pages: [
      { text: 'The High Limit Salon is quieter: velvet ropes, real crystal, and a woman in black at the end of the roulette table who may or may not be a countess.' },
      { by: 'valentina', text: '"Countess Valentina. Of somewhere you have not heard of. Sit."' },
      { by: 'valentina', text: '"Before every spin I name a number. If the ball finds it, the wheel pays no one. It is my wheel. I am allowed to be greedy."' },
      { by: 'valentina', text: '"Gaetano says you are interesting. He says this about everyone, and he is usually wrong. Show me."' },
    ],
  },
  {
    id: 'gaetano_dawn', title: 'Gaetano\'s Table', cast: 'gaetano',
    pages: [
      { text: 'The Back Room has no windows, but you can tell it\'s nearly dawn. Gaetano sits alone at a small table with a deck of Italian cards and two espressos.' },
      { by: 'gaetano', text: '"Sette e Mezzo. My father taught me, and his father taught him. Closest to seven and a half without going over."' },
      { by: 'gaetano', text: '"Every hand, I hold on to one of your little charms. Only for the hand. Call it a family custom."' },
      { by: 'gaetano', text: ({ first }) => `"You've done well tonight, ${first}. Better than most. Let's find out whether it was you, or whether it was me."` },
    ],
  },
  {
    id: 'carmine_table', title: "Carmine's Game", cast: 'carmine',
    pages: [
      { text: 'At the far end of the Back Room, past the private games, Carmine has a felt table and a fresh deck. The ledger sits closed by his elbow.' },
      { by: 'carmine', text: '"Mr. Gaetano don\'t take just anybody upstairs. He asked me to see what you\'re made of first."' },
      { by: 'carmine', text: '"Three Card Poker. Eight hands. My dealer don\'t need a Queen. My dealer always plays."' },
      { by: 'carmine', text: '"Finish ahead and you can take something from my desk. Then the elevator."' },
    ],
  },
  {
    id: 'gaetano_penthouse', title: 'Gaetano\'s Table', cast: 'gaetano',
    pages: [
      { text: 'The Penthouse has windows on three sides, and the sky over the desert is already going grey. Gaetano has a small table by the glass, a deck of Italian cards and two espressos.' },
      { by: 'gaetano', text: '"Not many people see this room. Fewer see it at this hour with money still in their pockets."' },
      { by: 'gaetano', text: '"Sette e Mezzo, as always. Every hand, I hold on to one of your charms. Only for the hand."' },
      { by: 'gaetano', text: ({ first }) => `"The sun comes up in a few minutes, ${first}. Let\'s see who it comes up on."` },
    ],
  },
  {
    id: 'carmine', title: 'Carmine', cast: 'carmine',
    pages: [
      { text: ({ name }) => `Two large men walk ${name} through a door marked EMPLOYEES ONLY, down a hall, and into an office that smells like cigars and carpet glue.` },
      { text: 'Behind the desk sits Carmine: big hands, a ledger, and a cigar he isn\'t smoking. He looks you over the way a butcher checks a delivery.' },
      { by: 'carmine', text: '"Mr. Gaetano asked me to have a word. Mr. Gaetano don\'t like it when his guests get too much attention from upstairs."' },
      { by: 'carmine', text: '"So we play a little poker. Three cards each. You like yours, you play them. You don\'t, you fold. Win three before you lose two and you go back out. You don\'t, we talk about what you owe."' },
    ],
  },
  // Carmine's return visits: one of these each time after the first.
  {
    id: 'carmine_again', title: 'Carmine', cast: 'carmine', repeat: true,
    pages: [
      { text: 'The same hallway, the same office. Carmine doesn\'t look up from the ledger.' },
      { by: 'carmine', text: '"You again. I\'m starting to think you like it back here."' },
      { by: 'carmine', text: '"Sit. You know how it goes."' },
    ],
  },
  {
    id: 'carmine_sandwich', title: 'Carmine', cast: 'carmine', repeat: true,
    pages: [
      { text: ({ first }) => `Carmine is eating a sandwich over the ledger when they bring ${first} in. He finishes it before he says anything.` },
      { by: 'carmine', text: '"Mr. Gaetano says you\'re a friend. Friends don\'t make this much noise on his floor."' },
      { by: 'carmine', text: '"Cards. Let\'s go."' },
    ],
  },
  {
    id: 'carmine_gina', title: 'Carmine', cast: 'carmine', repeat: true,
    pages: [
      { text: 'One of the large men pulls out the chair for you. It\'s a polite thing to do, and somehow that makes it worse.' },
      { by: 'carmine', text: '"My daughter wants to be a dealer. I tell her, Gina, the cards are fine. It\'s the people."' },
      { by: 'carmine', text: '"No offense. Sit down."' },
    ],
  },
  {
    id: 'carmine_warm', title: 'Carmine', cast: 'carmine', repeat: true, stage: 1,
    pages: [
      { text: 'The office is warmer than you remember. Carmine has his jacket off and his sleeves rolled up, and the ledger is open to a page with your name on it.' },
      { by: 'carmine', text: '"Air conditioning\'s broke. Been broke since the renovations. Mr. Gaetano says he likes it this way."' },
      { by: 'carmine', text: '"Sit. Let\'s get you back out there before you cook."' },
    ],
  },
  {
    id: 'carmine_devil', title: 'Carmine', cast: 'carmine', repeat: true, stage: 4,
    pages: [
      { text: 'The Back Office is three floors lower than it used to be. The desk is on fire, and Carmine sits behind it with his feet up, horns and all.' },
      { by: 'carmine', text: '"Don\'t stare. It\'s rude. I been like this the whole time, you just never looked."' },
      { by: 'carmine', text: '"Three Card Brimstone. Same rules as poker. My dealer still always plays. Sit."' },
    ],
  },
];

export const SCENE_BY_ID = Object.fromEntries(scenes.map((s) => [s.id, s]));

/** Context for a scene's text functions, from the run state. */
export function sceneContext(S, where) {
  const name = S?.sucker?.name ?? 'You';
  return {
    name, first: name.split(' ')[0], job: S?.sucker?.job ?? 'a regular', house: S?.sucker?.house ?? 'the house',
    cause: S?.sucker?.cause ?? 'bad luck', where, stage: S?.stage ?? 0,
  };
}

/** A page's text and speaker, resolved against the context. */
export function pageView(page, ctx) {
  const text = typeof page.text === 'function' ? page.text(ctx) : page.text;
  return { text, speaker: page.by ? SPEAKERS[page.by] : null };
}

/**
 * The scene a run screen should open with, or null. `seen` is a Set of scene ids already
 * played (the profile's, or tonight's when replays are on); `shown` is tonight's list of
 * scene keys, so a scene plays once per visit even across a reload.
 */
export function sceneFor(S, seen, shown = []) {
  if (!S) return null;
  const once = (id, key = id) => (!seen.has(id) && !shown.includes(key) ? { id, key } : null);
  const node = S.node;
  switch (S.screen) {
    case 'map':
      return S.tutorial ? once('arrival') : null;
    case 'shrine':
    case 'offer':
    case 'booth':
      return once('gaetano');
    case 'bar':
      return once('stan');
    case 'walkout':
      return once('sal');
    case 'table':
      if (node?.type !== 'boss') return null;
      // By the node's boss; older saves' boss nodes go by act.
      if (node.boss === 'gaetano' && S.run.act === 4) return once('gaetano_penthouse');
      return once({ sal: 'sal', valentina: 'valentina', gaetano: 'gaetano_dawn', carmine: 'carmine_table' }[node.boss ?? { 1: 'sal', 2: 'valentina', 3: 'gaetano' }[S.run.act]] ?? 'sal');
    case 'office': {
      // Every visit: his first scene once, then a short one, picked by visit number.
      const visit = S.stats?.offices ?? 0;
      const key = `office:${visit}`;
      if (shown.includes(key)) return null;
      if (!seen.has('carmine')) return { id: 'carmine', key };
      const pool = scenes.filter((s) => s.repeat && s.cast === 'carmine' && (s.stage ?? 0) <= (S.stage ?? 0));
      return { id: pool[visit % pool.length].id, key };
    }
    default:
      return null;
  }
}
