// What the regulars say. Each situation holds a few lines; say() picks one from a key,
// so a line stays put while its screen redraws and changes from visit to visit and night
// to night. Lines are display-ready (quotes and any narration included). A line can be a
// function of the values the situation passes in, such as an amount of money.
//
// No Math.random(): the pick is a hash of the key, so runs stay deterministic.

import { hashSeed } from '../core/rng.js';

export const LINES = {
  gaetano: {
    shrine: [
      '"Lovely night for it. You look like someone who could use a friend."',
      '"There you are. I had a feeling you\'d come tonight."',
      '"Light a candle. It can\'t hurt. Then come see me before you go in."',
      '"They light candles to San Gaetano when the money runs out. Funny how often I happen to be nearby."',
      '"You have the look of somebody about to win it all back. I like that look."',
    ],
    offer: [
      '"Before you go in. Nobody should walk into the Havoc empty-handed. Choose one."',
      '"I put a few things aside for you. Take whichever one speaks to you."',
      '"Three little favors. Pick one, and we\'ll call it a gift."',
      '"Nobody walks in there cold on my watch. Go on, choose."',
      '"These are on me. Mostly."',
    ],
    builds: [
      '"Or tell me what kind of night you want, and I\'ll set you up for it."',
      '"Some people like a plan. Tell me how you want to play, and I\'ll get you started."',
      '"Some people pray for luck. I prefer to know what table they\'ll be sitting at."',
      '"You know what kind of player you are. Show me, and I\'ll help."',
    ],
    offerTaken: [
      '"Good. Now go in and have some fun. I\'ll be around."',
      '"Smart choice. Go on, the tables are waiting."',
      '"That\'s settled, then. Enjoy yourself, and remember who helped."',
      '"Go on. What kind of friend would I be if I didn\'t see how you got on?"',
    ],
    buildTaken: [
      '"Now that\'s a plan. Go on in. I\'ll find you when it\'s time."',
      '"I like a player with a direction. The rest will come to you."',
      '"Keep that close. When your luck turns, I\'ll come find you."',
      '"Good. Play it the way it wants to be played, and come back to me."',
    ],
    boothOwed: [
      '"You remember what you owe. Good. I remember too."',
      '"Sit down. We\'re friends, and friends keep track of these things."',
      '"How\'s the money? Mine, I mean."',
      '"You look like you came to pay me. Or to borrow more. Either way, sit."',
      '"My accountant asks about you. I tell him you\'re good for it."',
    ],
    boothClear: [
      '"Sit, sit. How is my casino treating you?"',
      '"My favorite guest. Sit a minute. Something tells me I can make your night a little easier."',
      '"You don\'t owe me a dime. I find that a little sad."',
      '"Have a seat. The booth is always open for you."',
    ],
    lend: [
      '"I hear you\'re a little short. Nobody leaves my casino early on account of money."',
      '"Out of chips already? That\'s no way to end a night. Let me help."',
      '"A friend of mine says you\'re stuck. Friends don\'t let friends sit out."',
      '"The night\'s still young. Take a little something and get back out there."',
    ],
    ropeDeal: [
      (m) => `"I'll wave you past for the last ${m}. Just this once."`,
      (m) => `"The bouncer owes me. I can make the last ${m} go away."`,
      (m) => `"You're ${m} light. I can fix that with one phone call."`,
      (m) => `"Don't worry about the last ${m}. Worry about what I'll want for it."`,
    ],
    dawnWalk: [
      '"You have the money. Sal will walk you out. If he wants to."',
      '"You didn\'t beat me, but you have enough. Let\'s see if Sal agrees."',
      '"The money\'s there. The door\'s over there. Sal is standing in front of it."',
      '"Go on. Sal has been waiting all night for you."',
    ],
    dawnSettle: [
      '"The sun is coming up. Let\'s settle what you owe, and see what\'s left."',
      '"Morning already. Let\'s do the paperwork, you and me."',
      '"Before you go, there\'s the small matter of my money."',
      '"Breakfast is on me. The markers are on you."',
    ],
    coverGap: [
      '"I\'ll cover it. You can sign right here."',
      '"What\'s a few thousand between friends? Go on."',
      '"Don\'t let a little gap stop you. I\'ll put it on your tab."',
    ],
    scrammed: [
      '"Leaving already? Come back soon. Everyone does."',
      '"Go on, enjoy the house. I\'ll keep a light on for you."',
      '"Lucky night. Tell your friends where you had it."',
      '"Smart, leaving while you\'re ahead. Nobody ever does it twice."',
    ],
    dawnWin: [
      '"Well played. Truly. I\'ll see you again."',
      '"Nobody beats me at my own table. Now somebody has. Don\'t make a habit of it."',
      '"Take your money. Take your house. I\'ll be thinking about you."',
      '"First time in a long time. Come back, I want a rematch."',
    ],
    busted: [
      '"Nobody\'s luck lasts all night. Mine does."',
      '"That\'s how it goes. Next time, come see me before it gets this bad."',
      '"It happens to everybody. It happens to some people more."',
      '"Go home and get some sleep. The tables will still be here."',
    ],
    rope: [
      '"Next time, ask me first. I always have something for a friend."',
      '"You should have come to me. I\'d have put in a word with the bouncer."',
      '"The rope doesn\'t move for anybody. Except my friends."',
      '"Too proud to borrow? That\'s a shame. That\'s a real shame."',
    ],
  },

  sal: {
    reward: [
      'Sal slides something across the felt without looking at you. "Take one. Then get out of my pit."',
      'Sal counts the chips twice, then opens a drawer. "Pick one. The pit doesn\'t like owing anybody."',
      'Sal has to tug twice to get the drawer open. "Of course. Take something before I shut it."',
      'Sal drops a box on the felt. "Comps. Don\'t let it go to your head."',
    ],
    door: [
      '"Leaving so soon? One for the road. House insists."',
      '"Hey. I said wait. Put the rack down and pull up a chair."',
      '"Where are you going with all that? Sit. One for the road."',
      '"The door\'s right there. You just have to get past me first."',
    ],
    takeHome: [
      '"You came in here for a house. I\'m offering you a house. Now you\'re telling me you want a swimming pool?"',
      '"Take a little less and I\'ll go easy on you. Take it all and we\'ll see."',
      '"Look at me when I\'m talking to you. How much are you planning to walk out with?"',
      '"How much do you really need? Think about it before you answer."',
    ],
    standOffer: [
      '"You\'re light. You also beat the house tonight, so I\'ll play you for it. Not for free."',
      '"The bouncer says no. I say sit down. What have you got for me?"',
      '"I like that charm of yours. Put it on the table and I\'ll deal."',
    ],
    standOpen: [
      '"One miss and you go home. Ready?"',
      '"No second chances at this table. Look at the cards."',
      '"Everybody behind the rope is watching. Take your time."',
    ],
    standWon: [
      '"Fine. Gaetano will cover you. You\'ll be paying him back, though."',
      '"Unhook the rope. This one\'s going in."',
      '"I don\'t believe it. Go on, before I change my mind."',
    ],
    standLost: [
      '"That\'s the night. The charm stays with me."',
      '"Close. Close doesn\'t get you past the rope."',
      '"Go home. Get some sleep."',
    ],
    win: ['"Again."', '"Lucky."', '"Don\'t grin at me."', '"Fine. That one\'s yours."'],
    loss: ['"House insists."', '"That\'s how it goes."', '"Told you."', '"Sit back down."'],
    cutOff: [
      '"House rules. Nothing personal."',
      '"You should have left when you had the chance."',
      '"Everybody thinks they\'re the one who walks out."',
      '"Hands off the rack. I said hands off."',
    ],
  },

  valentina: {
    reward: [
      'The Countess opens a velvet case. "You play like someone with nothing to lose. Choose something to lose next."',
      'Valentina snaps her fan shut. "My number never came for you. How rude. Take something to remember me by."',
      'The Countess holds out a velvet case without standing up. "Choose quickly. I\'ve already started to forget you."',
      'Valentina smiles with half her mouth. "Beautiful luck. It won\'t last, but it\'s beautiful. Pick one."',
    ],
  },

  stan: {
    greeting: [
      '"Sooner or later, the house wins. If you\'re ahead, there\'s no shame in going home."',
      '"What can I get you? Water\'s free, by the way. Most people forget that."',
      '"Pull up a stool. You look like you\'ve been at it a while."',
      '"Twenty years I\'ve poured here. I like seeing people leave early. Usually means they\'ve got somewhere better to be."',
      '"Take a breather. Your money can\'t get lost while you\'re sitting on this stool."',
    ],
    gift: [
      '"Here. I keep a few of these for folks who are new to blackjack. Take your time with it."',
      '"You look new. Take this card to the blackjack tables, and do what it says."',
      '"On the house. It\'s a cheat sheet for blackjack, and it\'s perfectly legal."',
    ],
    haveHouse: [
      '"You have the house money. Most people who stay past that point leave with less."',
      '"You have enough for the house. If it were me, I\'d be walking to the door right now."',
      '"That\'s the house, right there in your pocket. Every bet from here is a bet with it."',
    ],
    needMore: [
      (m) => `"You're ${m} short. I know how that feels. It doesn't all have to come out of the next hand."`,
      (m) => `"${m} to go. If you're staying, look for a table that gives you a fair shake."`,
      (m) => `"You're ${m} short of the house. That's a hard spot to be in. Take a minute before you go back out."`,
    ],
    heat: [
      '"The floor man\'s been following you with his eyes. Give him a chance to get bored."',
      '"Security keeps looking this way. Whatever you\'ve been doing at the tables, give it a rest."',
      '"See that camera over the cage? It\'s been pointing this way since you sat down."',
    ],
    markers: [
      (m) => `"You owe Gaetano ${m}. If you can pay any of it down now, do it. He charges for waiting."`,
      (m) => `"Gaetano has ${m} of your paper. I've seen that kind of debt get away from people."`,
      (m) => `"${m} to Gaetano. Pay it down when you can. That vig adds up fast."`,
    ],
    friendly: [
      (game) => `"The ${game} table past here is a friendly one."`,
      (game) => `"Word is the ${game} table up ahead plays soft tonight."`,
      (game) => `"If you're going on, the ${game} table next door has decent rules."`,
    ],
    dawnShort: [
      '"You made it to morning. That\'s more than most. Go get some breakfast."',
      '"The diner across the street does a good omelet. Go, before you change your mind."',
      '"No house, but you\'re walking out on your own feet. That counts for something."',
      '"Sun\'s up. Go home, sleep, and stay away for a while."',
    ],
    restoration: [
      '"Thank you. I mean it. Now go home, and don\'t come back for a long, long time."',
      '"He\'ll start again. He always does. But tonight the candles are mine."',
    ],
    short: [
      '"I\'m glad you\'re going. Is there somebody you can call for a ride?"',
      '"Going home is the hardest bet in the building. You just won it."',
      '"I know you wanted the house back. I\'m glad you kept enough to get home."',
    ],
  },

  carmine: {
    caught: [
      '"The eye in the sky saw your hands. Mr. Gaetano don\'t like cheats in his house. Sit. We play a little poker."',
      '"Camera three caught you. Mr. Gaetano asked me to have a talk with you. We talk with cards."',
      '"You got caught, my friend. Sit. Three cards each, and then we see."',
    ],
    open: [
      '"Mr. Gaetano don\'t like cheats in his house. Sit. We play a little poker."',
      '"My guys have been taking turns watching you. Sit down. You can look at me now."',
      '"Everybody upstairs is talking about you. Sit. Three cards, you and me."',
      '"Relax. It\'s just cards. Mostly."',
    ],
    handWin: ['"Huh. Lucky."', '"Okay. That one\'s yours."', '"Don\'t smile. It\'s not over."', '"Huh."'],
    noQualify: ['"Nothing. Garbage. Okay, that one\'s yours."', '"I got nothing. Take it."', '"Not even a Queen. Fine."'],
    push: ['"Same hand. That\'s funny. Again."', '"Tie. Nobody wins a tie. Deal."'],
    handLoss: [
      (m) => `"That's ${m} you don't have anymore."`,
      (m) => `"${m}. Mr. Gaetano thanks you."`,
      (m) => `"There goes ${m}."`,
      () => '"Bad card. It happens."',
    ],
    fold: ['"Fold. Sure. You got a few of those."', '"Scared of that one? Okay."', '"Fine. New cards."'],
    won: [
      '"Fine. Go. I\'ll tell the boys to find somebody else to watch."',
      '"You win. Don\'t come back here tonight."',
      '"Go on. I\'ll tell Mr. Gaetano you were polite."',
    ],
    penalty: [
      '"One of the toys stays here. Or you owe Mr. Gaetano. Your pick."',
      '"You lost, so something stays with me. A toy, or a marker. Choose."',
    ],
    paidMarker: [
      '"Mr. Gaetano will be glad to hear it. Go on, back to your fun."',
      '"Good. I\'ll write it down. Go on."',
    ],
    tookItem: [
      '"The toy stays here. Go on, back to your fun."',
      '"I\'ll take good care of it. Go."',
    ],
    collected: [
      '"Gaetano says no hard feelings. I have some, though."',
      '"Get in the car. We\'re going to talk about a payment plan."',
      '"Nothing personal. Mr. Gaetano just likes his money where he can see it."',
    ],
  },
  // Gaetano once corruption reaches Renovations (stage 1): his first odd tells.
  stage1: {
    shrine: [
      'The candles on the shrine all lean toward him, though there\'s no wind. "Lovely night for it."',
      '"There you are." Nobody saw him walk up. "I had a feeling you\'d come tonight."',
      'He lights a candle off his fingertip, or a lighter you didn\'t see. "It can\'t hurt. Then come see me."',
      '"You look like somebody about to win it all back." The neon behind him dims while he talks.',
    ],
    offer: [
      'He signs the marker pad without looking. The ink is a little too red. "Choose one."',
      '"I put a few things aside for you." His reading glasses don\'t seem to have lenses.',
      '"These are on me. Mostly." The dealers behind him are all wearing his pinky ring.',
    ],
  },
  // Stage 2, Under New Management: red and gold, candles in the sconces. Stan gets more direct.
  stage2: {
    shrine: [
      '"Under new management," he says, tapping the brass plate by the door. It has his name on it now. "Come in, come in."',
      'Every candle on the rack is already lit. "I lit one for you. I hope you don\'t mind. I had a feeling."',
      '"They put candles in the sconces upstairs. My idea." He looks pleased. "It\'s warmer."',
    ],
    offer: [
      '"Something from my own collection, if you like. Not for sale anywhere else."',
      'He writes your name on the marker pad before you\'ve told him which one you want. "Choose. Take your time."',
      '"Every dealer on this floor works for me now. Did I tell you? They\'ll take good care of you."',
    ],
    stan: {
      greeting: [
        '"Listen to me. Whatever he offered you, it isn\'t a gift. Sit down and drink some water."',
        '"They changed the sign out front. New management. You know whose name is on it."',
        '"The house always wins, and the house has a new owner. Go home while you can still walk out."',
        '"I\'ll say it plain: if you\'re ahead, leave. If you\'re behind, leave anyway."',
      ],
    },
    carmine: {
      open: [
        '"Hot in here, huh? Sit. Don\'t touch the desk."',
        '"Mr. Gaetano owns the whole building now. Including this chair. Sit in it."',
        'The room is too warm, and Carmine\'s shadow on the wall is a beat behind him. "Three cards. You know how it goes."',
      ],
    },
  },
  // Stage 3, Hot Streak: gold leaf and heat shimmer. Stan's tag slips to S.TANO.
  stage3: {
    shrine: [
      'The plaster saint on the shrine has been painted over in gold leaf. Gaetano admires it. "Doesn\'t he look prosperous?"',
      '"You look warm. Everyone looks warm lately." The air around him shimmers like a parking lot in July.',
      'He\'s lighting the candles with his thumb now, and doesn\'t bother to hide it. "Come in. I saved you a seat."',
    ],
    offer: [
      '"I found some things downstairs I think you\'ll like. Older stock."',
      'His pinky ring is warm when he shakes your hand. Too warm. "Choose."',
      '"Don\'t worry about the price. You never worry about the price. That\'s why I like you."',
    ],
    stan: {
      greeting: [
        '"Did you see the blackjack dealer\'s forehead? Don\'t look again. Sit down."',
        'His tag has slipped. It reads S.TANO now, and he doesn\'t fix it. "Water. Drink it."',
        '"He gets stronger every time somebody wins his way. I\'m asking you not to help him."',
      ],
    },
  },
  // Stage 4, The Lower Floors: flames behind the glass, red felt, smoking chips.
  stage4: {
    shrine: [
      'The shrine\'s candles burn upside down. Gaetano doesn\'t seem to notice. "Lovely night. Hot, but lovely."',
      '"Most of the old staff left. I brought in family." Something behind the glass doors moves like a flame.',
      'For a moment his shadow has horns. Then it\'s just a man in a good suit. "Shall we?"',
    ],
    offer: [
      '"These came up from the lower floors. Mind your fingers."',
      'The marker pad smokes a little where he signs it. "Choose. Quickly, before it catches."',
      '"You keep coming back. I keep the light on."',
    ],
    stan: {
      greeting: [
        '"It\'s nearly his now. Every win you take out that door is another brick for him."',
        '"I keep this bar cool. It\'s the last cool place in the building. Sit as long as you need."',
        '"Don\'t let him walk you to the door. Ever."',
      ],
    },
    carmine: {
      open: [
        'The desk is on fire. Carmine rests his elbows on it anyway. "Three Card Brimstone. Same game. Hotter."',
        'Carmine\'s eyes reflect a light that isn\'t in the room. "Sit, sit. The chair don\'t bite. I do."',
        '"Mr. Gaetano says I can be myself down here now." He grins with too many teeth. "Deal."',
      ],
    },
  },
  // Stage 5, Hell Itself. Stan unfolds his tag.
  stage5: {
    shrine: [
      'The shrine is a furnace. Gaetano stands in it, perfectly comfortable. "It\'s all mine now. Nearly. Come in."',
      '"Every winner signed for me. Every one." He smiles. "Let\'s see what you sign tonight."',
    ],
    offer: [
      '"Take anything you like. It all comes back to me in the end."',
      '"I\'ve stopped pretending. It\'s more comfortable for both of us. Choose."',
    ],
    stan: {
      greeting: [
        'Stan has unfolded his name tag. It reads S. GAETANO. "I should have done this a long time ago. Sit down. We need to talk about dawn."',
        '"The real one. Yes. Win your house tonight, and I\'ll stake you for the one game that matters."',
        '"He took the casino one winner at a time. We can take it back the same way."',
      ],
    },
  },
  luckyLady: {
    slots: [
      '"This little guy is my secret charm!"',
      '"One more pull, and then a nap."',
      '"Grandma is going to win big tonight!"',
      '"He likes the bells. Don\'t you, sweetheart?"',
      '"My granddaughter thinks he\'s ugly. What does she know?"',
      '"I told my daughter I\'d be home by supper. Oops!"',
      '"Oh, listen to those reels sing!"',
    ],
  },
  // Past suckers (docs/10-gaetano-and-story.md, "Former players"), by how their night ended.
  former: {
    busted: [
      '"I may live under a bridge now, but my big break is coming up any day."',
      '"Went broke before midnight. Came back to see if the money missed me."',
      '"I had a system. The system had me."',
    ],
    cutOff: [
      '"I had it. I was at the door. I could see the parking lot."',
      '"Sal. Ten feet from the door. I still dream about his tie."',
      '"Never walk out on a hot table. Or do. I don\'t know anymore."',
    ],
    collected: [
      '(staring at nothing) "He said it was a loan. It\'s always a loan."',
      '"Don\'t sign anything Gaetano hands you. Don\'t even look at the pen."',
      '"Carmine drove me home. Took the scenic route. Through the desert."',
    ],
    rope: [
      '"They wouldn\'t let me past the rope. I wasn\'t dressed for losing that much."',
      '"Bouncer looked at my chips and laughed. Laughed!"',
    ],
    dawnShort: [
      '"Made it to sunrise. Didn\'t make it to the house."',
      '"Played Gaetano at dawn. Lost the house by a few chips. A few chips!"',
    ],
    short: [
      '"Didn\'t get the trailer back. Got a nice tan in the parking lot, though."',
      '"Frankie said quit while you\'re ahead. I was never ahead."',
    ],
    scrammed: [
      '"Got the house back. Bought a boat. Came back to win a bigger boat."',
      '"Walked right past Sal. Felt like a movie. Back for the sequel."',
      '"I won, so I\'m playing with the house\'s money now. That\'s how it works, right?"',
    ],
    dawnWin: [
      '"Beat him at his own table. Don\'t know why I came back."',
      '"Gaetano shook my hand at sunrise. My hand\'s been cold ever since."',
    ],
    restoration: [
      '"I beat the devil at cards once. Nobody believes me. I don\'t blame them."',
      '"There\'s a plaque at the shrine with my name on it. Go look. I\'ll wait."',
    ],
  },
};

/** The pool at a dotted path such as 'gaetano.booth', or undefined. */
export const pool = (path) => path.split('.').reduce((o, k) => o?.[k], LINES);

/**
 * One line from the pool at `path`, picked by `key`. The same key always gives the same
 * line. `args` go to function lines. Unknown paths give ''.
 */
export function say(path, key = '', ...args) {
  return pickFrom(pool(path), `${path}|${key}`, ...args);
}

/** One line from any list, picked by `key` the same way. */
export function pickFrom(list, key = '', ...args) {
  if (!list?.length) return '';
  const line = list[hashSeed(String(key))[0] % list.length];
  return typeof line === 'function' ? line(...args) : line;
}
