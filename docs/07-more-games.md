# 07 — More Games

The three base games ship first. Additional games join the map pool as collection unlocks, which adds variety and gives long-term players new rigs to build. Each new game needs an engine, a rig concept, rig items, and table bounties.

Two special games exist only for specific moments: **Sette e Mezzo** (Gaetano's Act 3 table) and **In-Between** (Sal's Walk Out). **Three Card Poker** is both: Carmine deals it in the Back Office at Heat 100, and since doc 17 step 3 it is also a fourth floor game.

> **Scope**
> - **MVP:** In-Between (the Back Office; Sal's Walk Out since doc 17). Sette e Mezzo if time allows; otherwise Gaetano's dawn table uses blackjack with his house rules.
> - **Built:** Three Card Poker on the floor (doc 17, step 3).
> - **Built (M5):** Craps.
> - **Later:** the rest in the order at the bottom of this doc.
> - **Expands via:** the game module contract in [14](14-expansion-points.md).

## The Back Office: Three Card Poker with Carmine

Played only when Heat reaches 100, against Carmine, Gaetano's enforcer. Built as doc 17's step 2; until then Carmine dealt In-Between (below).

- You and Carmine get three cards each. You see yours, then **Play** or **Fold**.
- Carmine qualifies with Queen-high. If he doesn't, the hand is yours. Otherwise the higher hand wins; a straight beats a flush. Ties replay.
- **Win 3 hands before losing 2.**
- **3 Folds** for the whole game. A Fold throws the hand away and costs nothing else. Out of Folds, you play whatever you're dealt.
- **Each lost hand costs 15% of your bankroll**, whatever the final result.
- **Win:** keep everything. **Lose:** Carmine takes one Cheat item of your choice, or you owe Gaetano 25% of the bankroll you walked in with. Either way, Heat drops to 40 and the run continues.
- Your rig and charms don't apply at his table.
- **On screen:** your hand's exact chance to win and lose if you play it (over all 18,424 hands he could hold), and your chance to beat him from here.

The skill is in spending Folds: junk is worth folding early and playing late. Playing every hand beats Carmine about 38% of the time; folding by the solver about 61%. In-Between here was 41% / 57%. Numbers in [15](15-balance-report.md).

`src/games/threecard/`: the engine, a fold solver (`policies.js`), and an exact odds table (`table.js`, written by `tools/sim/threecard-table.js`: every hand against every hand, in 100 buckets). The floor version, with Pair Plus and the Ante Bonus, is step 3 of doc 17.

## In-Between

Based on the old casino game In-Between (also called Acey-Deucey or Red Dog). Carmine dealt it in the Back Office until doc 17; now **Sal deals it at the Walk Out** ([02](02-run-structure.md#scram-sals-walk-out)), with no money on it and his own formats by mood. It keeps the plain name to avoid spoilers.

- Two cards face up.
- **Call Between** (the third card will land strictly between them), **Call Outside** (it will land outside them), or **Pass** (skip this pair). A third card matching either card loses both calls.
- Wide spreads favor Between, narrow spreads and pairs favor Outside. The middle spreads (around 5 and 6 ranks apart) are close to a coin flip, and those are the pairs worth passing.
- Peek (the blackjack Move, with Card Mechanic) shows the next card before you call, at the Walk Out only.

In Carmine's old format (win 5 calls before losing 2, 3 Passes, 15% per lost call), the M0 sim measured about 41% for a player who never passes and about 57% for optimal play. Call Outside was added after that sim: with Call Between only, even perfect play won about 3.5% of the time.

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
- Those are his usual rules. Some nights a twist changes one of them ([02](02-run-structure.md#boss-twists)).
- The King of Coins takes the best value it can: ½ or 1–7.
- The deck is reshuffled every hand, so there's nothing to count. Peek (a cheat, +Heat) shows his card.
- Any-game charms apply; under his original rule he pockets one of them each hand. He never pockets cards.
- **The Mazzo rig:** each Shoe Card you own adds its Italian twin to the deck, and the five legendary cards have mazzo faces ([16](16-italian-cards.md)). The Respect exemption waits.

Standing on 5 returns about +0.9% with no items, and finishes 8 hands ahead about 42% of the time (boss blackjack: 45%). The traditional rules (ties to the banker, naturals 2 to 1) cost about 13% a hand. Numbers in [15](15-balance-report.md).

## Craps — Back Alley Dice

- Simplified table: Pass, Don't Pass, Come, Field, Place 6/8, Hardways, Any 7.
- The player is the shooter.
- **Rig:** the Dice. Weighted faces, extra faces, sticky dice.
  - Loaded Die: one face gets +1 weight (Cheat)
  - Golden Pip: rolls containing a 6 get +1 Mult
  - Snake Charmer: rolling 2 pays your Field bet ×5
- Session: one shooter turn, must play 6 rolls, hard cap 20.

**As built (M5).** `src/games/craps/`. Craps tables join the map at ×0.75 weight, at least one a map, like poker.

- **Bets.** Pass Line, Don't Pass (bar 12), Odds behind the Pass Line (2×, true odds), Come, Field (2 and 12 pay 2 to 1), Place 6 and 8 (7 to 6), the four Hardways (9 to 1 and 7 to 1) and Any 7 (4 to 1). Place bets and Hardways ride after a win and are off on the come-out. Come bets carry their own points; there are no Odds on them.
- **A roll is a round.** You set a layout (what each spot should hold), then throw. Every winning bet of a roll goes through the payout pipeline once, as one payout, so an item fires once per roll; lost stakes fire `bet:lost` once, and refunds are capped by the roll's loss, as at roulette. A bet that stays on the felt isn't a loss: a round's net is what it won or lost.
- **Session.** One shooter's turn: it ends at the seven-out once 6 rolls are thrown (before that the dice come back to you), at 20 rolls, or when you Color Up. You can't leave while a Pass or Come bet rides a point. Chips on the felt come back when the session ends.
- **The Dice rig.** A Shaved Die favors a face you choose at the table, between points; Matched Pair shaves the second die the same way. Dice Control sets one die before a throw; Sticky Die throws a seven-out again. Paytable charms change the Field, the hardways, Place 6 and 8, the come-out 11 and the Odds limit. Items in [08](08-run-items.md#craps).
- **Hooks.** `craps:weights` before a throw, `craps:roll` after it, `craps:resolve` after it settles.
- **Bots.** `betValues(rules)` gives every bet's exact value for the rules and dice; Skilled bets the Pass Line with full Odds plus any spot items make positive (Don't Pass when it's clearly better), Expert also throws Dice Control. Plain craps loses about 0.6% of action for Skilled.
- **Art.** `bg.craps` with its five corruption stages, the venue icon and the printed layout decal (`table.craps`) came from Codex ImageGen (prompts in `tools/art/prompts/`). The decal is ink only, made against a geometry guide (`art/source/guides/craps-layout-guide.png`) so its borders sit on the live spots; labels, payouts, dice and chips are drawn live.

## Three Card Poker on the floor (built)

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

**As built.** `src/games/poker/engine.js`, scored with Carmine's hand ranks. A fresh 52-card deck each hand, plus your Shoe Cards. Pair Plus is the size of the Ante or off. Every winning bet of a hand goes through the payout pipeline as one payout, so an item fires once per hand. Hands you play and lose fire `bet:lost` with the Ante and Play; folds and Pair Plus losses don't. Item versions and the new poker items are listed in [17](17-sal-carmine-games.md#as-built-step-3).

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
| M5 (built) | Craps | Fresh mechanic (dice), big fan appeal |
| Built | Three Card Poker | On the floor since doc 17; also Carmine's Back Office game |
| 3 | Baccarat | Easy engine, novel rig |
| 4 | Big Six | Small scope, Act 1 variety |
| 5 | Keno | Small scope |
| 6 | Video Poker | Only if Three Card Poker leaves room |
