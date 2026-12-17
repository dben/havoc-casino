// The tutorial night's notes (docs/02-run-structure.md, "Tutorial night").
// One short note per screen, shown in a box while Frankie plays. Keys are the
// run screen, or the table's game.

export const TUTORIAL_TIPS = {
  map: [
    'The night is a map. Each circle is a stop; you move up one row at a time, to a stop your current one connects to.',
    'Tables charge a seat fee (one table minimum) when you sit. Your net worth (cash minus markers) is what counts toward the house.',
  ],
  blackjack: [
    'Get closer to 21 than the dealer without going over. Hit to take a card, Stand to stop, Double to double the bet for one more card.',
    'Play at least 4 hands, then Color Up whenever you like. Tonight the Strategy hint shows the right play for every hand.',
  ],
  roulette: [
    'Click the layout to place chips. Inside bets (single numbers) pay up to 35:1 and rarely hit. Outside bets (red, odd, dozens) hit often and pay 1:1 or 2:1.',
    'This table has La Partage: even-money bets lose only half on 0 and 00.',
  ],
  offer: [
    'Gaetano always has a deal. Some come with a marker: debt he adds 25% to at the start of every act.',
    'Heat is how closely security watches you. Cheat items and big wins raise it; at 100 you go to the Back Office.',
  ],
  slots: [
    'Pull to spin. Three in a row on any line pays; Wilds stand in for anything. More lines cost more per pull.',
    'After a table you pick a reward. The more you bet (your action), the better the comps: Bronze, Silver, Gold. At roulette, bets that cancel out (Red against Black) don\'t count.',
  ],
  bar: [
    'Stan runs the Bar. Drinks are one-use boosts, Cool Off lowers Heat, and his advice is honest.',
    'He gave you a Strategy Card. Open it at any blackjack table.',
  ],
  door: [
    'Last stop. Frankie\'s night ends here, win or lose. A full night runs three acts, from 8 PM to dawn.',
    'To win, you walk out past Sal with the house price in hand. He deals a few hands of In-Between first.',
    'Short of the price? Gaetano will cover the gap. You still owe him.',
  ],
  walkout: [
    'Sal deals two cards. Call if the next one lands between them, or Call Outside. Win 3 calls before you lose 2. Pass skips a pair you don\'t like; the odds are on screen.',
  ],
  reward: [
    'Pick one reward or skip. Charms work at every table; rig items work at one game. You hold 6 charms.',
  ],
};
