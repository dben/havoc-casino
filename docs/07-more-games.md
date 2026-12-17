# 07 — More Games

The three base games ship first. Additional games join the map pool as collection unlocks, which adds variety and gives long-term players new rigs to build. Each new game needs an engine, a rig concept, rig items, and table bounties.

Two special games exist only for specific moments: **Sette e Mezzo** (Gaetano's Act 3 table) and **In-Between** (the Back Office at Heat 100, and Sal's Walk Out).

> **Scope**
> - **MVP:** In-Between (the Back Office). Sette e Mezzo if time allows; otherwise Gaetano's dawn table uses blackjack with his house rules.
> - **Later:** Craps, then Three Card Poker, then the rest in the order at the bottom of this doc.
> - **Expands via:** the game module contract in [14](14-expansion-points.md).

## In-Between (the Back Office)

Played only when Heat reaches 100, against Carmine, Gaetano's enforcer. Based on the old casino game In-Between (also called Acey-Deucey or Red Dog). It keeps the plain name to avoid spoilers; at corruption stage 4+ it's renamed **Between the Horns**.

- Carmine deals two cards face up.
- You **Call Between** (the third card will land strictly between them), **Call Outside** (it will land outside them), or **Pass** (skip this pair). A third card matching either of Carmine's cards loses both calls.
- **Win 5 calls before losing 2.** Wide spreads favor Between, narrow spreads and pairs favor Outside. The middle spreads (around 5 and 6 ranks apart) are close to a coin flip, and those are the pairs worth passing.
- You get **3 Passes** for the whole game. Running out means you must call whatever comes.
- **Each lost call costs 15% of your bankroll**, whatever the final result.
- **Win:** keep everything. **Lose:** Carmine takes one Cheat item of your choice, or you owe Gaetano 25% of the bankroll you walked in with. Either way, Heat drops to 40 and the run continues.
- Your rig and charms don't apply at his table.

The skill is in deciding when to spend a Pass and which call to make. Target win rate: about 30% for a careless player and 50% or more for a careful one. The M0 sim measured about 41% for a player who never passes and about 57% for optimal play ([15](15-balance-report.md)). Call Outside was added after that sim: with Call Between only, even perfect play won about 3.5% of the time.

**At Sal's Walk Out (built).** Sal deals the same game at the door, with no money on it and his own formats by mood ([02](02-run-structure.md#scram-sals-walk-out)). Peek (the blackjack Move) shows the next card before you call. Carmine moves to Three Card Poker next ([17](17-sal-carmine-games.md)).

## Sette e Mezzo (Gaetano's game)

A traditional Italian card game, used for Gaetano's Act 3 boss table and later unlockable as a regular table.

- 40-card Italian deck (no 8s, 9s, 10s). Number cards 1–7 count face value, face cards count ½.
- Goal: get closer to 7½ than the banker without going over.
- Draw cards one at a time like blackjack, against Gaetano as banker.
- 7½ with two cards (a 7 and a face card) pays 2:1.
- **Il Re di Denari** (King of Coins) is wild: counts as any value.

**Rig:** the Mazzo (deck), with special Italian cards similar to Shoe Cards.

**Boss twist:** Gaetano knows your rig. Each round he steals one of your Shoe Card effects for himself unless your Respect is high.

**MVP note:** if Sette e Mezzo isn't ready for the MVP, Gaetano's table can use blackjack with his house rules as a stand-in.

**As built (M4).** `src/games/settemezzo/`. Gaetano's dawn table now deals Sette e Mezzo.

- You get one card face up; Gaetano gets one face down. Hit or stand; over 7½ busts before he plays.
- Gaetano draws below 5 and stands on 5 or more. Ties push. A two-card 7½ pays 3 to 1, unless he has one too (push).
- The King of Coins takes the best value it can: ½ or 1–7.
- The deck is reshuffled every hand, so there's nothing to count. Peek (a cheat, +Heat) shows his card.
- Any-game charms apply; each hand he pockets one of them. He never pockets cards.
- **The Mazzo rig:** each Shoe Card you own adds its Italian twin to the deck, and the five legendary cards have mazzo faces ([16](16-italian-cards.md)). The Respect exemption waits.

Standing on 5 returns about +0.9% with no items, and finishes 8 hands ahead about 42% of the time (boss blackjack: 45%). The traditional rules (ties to the banker, naturals 2 to 1) cost about 13% a hand. Numbers in [15](15-balance-report.md).

## Craps — "Back Alley Dice" (first post-MVP game)

- Simplified table: Pass, Don't Pass, Come, Field, Place 6/8, Hardways, Any 7.
- The player is the shooter.
- **Rig:** the Dice. Weighted faces, extra faces, sticky dice.
  - Loaded Die: one face gets +1 weight (Cheat)
  - Golden Pip: rolls containing a 6 get +1 Mult
  - Snake Charmer: rolling 2 pays your Field bet ×5
- Session: one shooter turn, must play 6 rolls, hard cap 20.

## Three Card Poker (the trimmed-down poker)

For the poker game I'd recommend Three Card Poker over head-to-head Texas Hold'em. It's a real casino game played against the house, so it fits the table and payout systems the other games already use. Heads-up Hold'em would need opponent AI and bluffing, which is a large project, and casinos don't play poker against you anyway.

- Ante, look at 3 cards, then Play (match the ante) or Fold.
- Dealer qualifies with Queen-high or better.
- **Pair Plus** side bet pays on your hand alone: pair 1:1, flush 3:1, straight 6:1, three of a kind 30:1, straight flush 40:1.
- **Ante Bonus** pays on straights and better regardless of the dealer.

**Rig:** the Deck and the Paytable.
- Deck edits like the Shoe (add suited cards, remove low cards, enhancements).
- Paytable upgrades: "Pairs pay 2:1", "Flushes pay ×2", which feed straight into the payout pipeline.
- Moves: Peek at one dealer card, redraw one card (Cheat).

Session: 10 hands, must play 5, hard cap 15.

Later option: a **Hold'em-flavored variant** against the house (such as Ultimate Texas Hold'em style), if the poker table proves popular.

## Baccarat

- Punto Banco rules, bet Player, Banker, or Tie.
- Very low edge and no decisions, so the rig carries the game.
- **Rig:** the Squeeze. Reveal cards slowly and use Squeeze charges to flip a card's value by ±1 before it's fully shown (Cheat).
- Side bets: Dragon Bonus, Pairs.

## Video Poker

- Jacks or Better, 9/6 paytable at best.
- Hold cards, draw once, paid from a paytable.
- **Rig:** the Deck and paytable upgrades. Overlaps with Three Card Poker, so it comes later, if at all.

## Big Six Wheel

- Vertical money wheel: $1, $2, $5, $10, $20, Joker, Logo.
- Fast and simple, filler for the Main Floor.
- **Rig:** wheel segments, shared code with roulette weights.

## Keno

- Pick up to 10 numbers of 80; 20 drawn.
- Slow, huge payouts, used as a quirky Encounter or lounge node.

## Order of addition

| Order | Game | Reason |
|-------|------|--------|
| MVP | In-Between | Needed for Heat 100. Small engine |
| M4 (built) | Sette e Mezzo | Gaetano's table at dawn |
| 1 | Craps | Fresh mechanic (dice), big fan appeal |
| 2 | Three Card Poker | Your poker ask; reuses deck code from blackjack |
| 3 | Baccarat | Easy engine, novel rig |
| 4 | Big Six | Small scope, Act 1 variety |
| 5 | Keno | Small scope |
| 6 | Video Poker | Only if Three Card Poker leaves room |
