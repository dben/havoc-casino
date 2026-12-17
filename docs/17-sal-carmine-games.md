# 17 — Sal Deals In-Between, Carmine Deals Three Card Poker

> **Status:** steps 1 and 2 built: Sal's Walk Out is In-Between, Carmine's Back Office is Three Card Poker. Step 3 (poker on the floor) is planned.
> **Why:** the Walk Out's mini-rounds (one blackjack hand, one roulette spin, one slot pull) are one of the weaker devices in the game. In-Between already has the Walk Out's shape ("win W before losing L"), so it can replace them. Carmine gets Three Card Poker, which also starts poker as a game for the floor.

## Who plays what

| Character | Now | Planned |
|-----------|-----|---------|
| Sal, Act 1 boss table | Blackjack | Blackjack (unchanged) |
| Sal, the Walk Out | Pick a game each round: blackjack, roulette or slots | In-Between |
| Carmine, the Back Office | In-Between | Three Card Poker |
| The floor (later) | — | Three Card Poker tables |

Sal's boss table stays blackjack. Act 1 is blackjack-heavy, his reshuffle rule is built around the shoe, and Sal's Marked Queen and the Ex-Dealer unlock both depend on it. Sal dealing blackjack at his table and In-Between at the door also reads well: he's the pit boss everywhere, and the door is his side game.

## The Walk Out as In-Between

### The catch: In-Between is an easy game per call

With Call Outside, the better of the two calls wins about **70%** of the time (fresh deck, no Passes). Dropped into today's formats, escaping becomes close to automatic:

| Mood | Format | Today (unrigged, 50% rounds) | In-Between, same format, no Passes | 3 Passes |
|------|--------|------------------|------------------|----------|
| Annoyed | W2 L3 | 69% | 91% | 96% |
| Sore | W3 L3 | 50% | 83% | 91% |
| Furious | W3 L2 | 31% | 65% | 78% |
| Calls upstairs | W4 L2 | 19% | 52% | 67% |
| Calls Gaetano | W5 L2 | 11% | 41% | 57% |

Between-only calls go too far the other way (the M0 problem: about 3.5% at W5 L2). So the formats need new numbers. The levers are wins needed, losses allowed and Sal's Passes.

### Proposed ladder

Exact odds from the In-Between solver (`src/games/inbetween/policies.js`). "Careless" never passes and takes the call that covers more ranks; "careful" plays the solver's best line.

| Mood | Format | Sal's Passes | Careless | Careful | Today, Skilled bot (no rig) |
|------|--------|-------------|----------|---------|------------------|
| Annoyed | Win 3 before losing 2 | 2 | 65% | 75% | 72% |
| Sore | Win 5 before losing 2 | 2 | 41% | 52% | 54% |
| Furious | Win 4 before losing 1 | 2 | 24% | 33% | 35% |
| Calls upstairs | Win 5 before losing 1 | 1 | 16% | 21% | 21% |
| Calls Gaetano | Win 6 before losing 1 | 0 | 11% | 11% | 13% |

- The careful column lands within 3 points of today's at every mood, so the headline win rates should barely move. The sim confirms once it's built.
- From Furious up, one miss ends it. Turn Back between calls still works, so every loss stays the player's own choice to push on.
- Calls take one click each, so even a 6-win Walk Out is short.
- The odds on screen become exact (the solver gives them), with no per-game estimates.
- Today's extras change: Furious loses Sal's "ties to you" rule, which In-Between doesn't have. Fewer Passes stand in for the quirk and the disabled charm, and at Calls Gaetano, Gaetano deals.

### What your build does at the door

Today "your rig and charms work as usual" at the exit: a Magnet under your roulette bet, Shoe Cards in the hand, a Nudge on the exit machine. The sim doesn't measure that part on its own. In-Between drops it, so a build stops mattering at the door unless a few items carry over. A short list of exit items keeps some reason to build for it:

| Item | At the Walk Out |
|------|-----------------|
| Stan's Medal (exists) | +1 Pass (moves here from the Back Office) |
| House Key (exists) | Starts with one win counted |
| Sal's Pen (exists) | One mood calmer |
| Peek (blackjack Move) with Card Mechanic | Once per Walk Out: see the next card before you call (about one extra win). Both are needed |
| Count Book | Shows the call odds from the cards left in Sal's deck (the Expert bot's edge) |

Roulette and slot builds lose their exit help. Exit slots go away entirely: the shared exit machine, Nudge and Hold at the door, and the Nudge cap.

### Cost

About a day. The engine exists, and its rules are already data (wins, losses, passes, Call Outside). Work: the mood table, `walkRound`/`walkAct` in `src/run/run.js` on the In-Between engine, the Walk Out screen built from the Back Office panel, odds from the solver, bots and sim, tests. Text for Sal's Walk Out scene, his lines and docs 02 and 07. The corruption Stage 4 rename ("Between the Horns") moves with the game to Sal.

## The Back Office as Three Card Poker

### Rules at Carmine's table

- You ante; you and Carmine each get three cards. You see yours, then **Play** or **Fold**.
- Carmine qualifies with Queen-high. Higher hand wins; straights rank above flushes, as in real Three Card Poker.
- **Win 3 hands before losing 2.** Carmine not qualifying counts as a win; ties replay.
- **3 Folds** for the whole game. A Fold throws the hand away and costs nothing else. Out of Folds, you must play whatever you're dealt (the In-Between Pass, renamed).
- **Each lost hand costs 15% of your bankroll.** Losing the game: Carmine keeps one Cheat item, or you owe Gaetano 25% of what you walked in with. Heat drops to 40.
- Rig and charms don't apply. Stan's Medal now goes to the Walk Out; a new Bar item could give +1 Fold here.

### Odds (1.5 million dealt hands)

| | Careless (always plays) | Careful (spends Folds well) | In-Between today |
|-|----------|---------|------|
| Beat Carmine | 39% | 63% | 41% / 57% |

The skill moves from "which call, and when to Pass" to "which hands to fold, given the score". With "dealer doesn't qualify" as a replay instead of a win, odds drop to 13–32%, too harsh.

### Cost

About a day. A three-card evaluator, deal, Play/Fold, the qualify rule, the contest wrapper, a policy (Queen-6-4 plus the fold solver), the office screen, sim and tests. Carmine's scenes keep their text apart from the line that names the game.

## Three Card Poker on the floor

### The table game

- **Ante** and optional **Pair Plus** (pair 1:1, flush 3:1, straight 6:1, trips 30:1, straight flush 40:1).
- **Play** (match the ante) or **Fold**. Carmine's rules: Queen-high qualifies; if he doesn't, the ante pays 1:1 and Play pushes.
- **Ante Bonus** pays on straights and better whatever the dealer has.
- Best play (Play with Queen-6-4 or better) loses about 3.4% of the ante; Pair Plus about 7%. That's between blackjack (about 0.5%) and roulette (5.3%), with the swingy side bet for builds to push on.
- Session: 10 hands, must play 5, cap 15 (doc 07).

Measured here: with Queen-6-4, 32% of hands fold, 24% win, 21% win the ante when the dealer doesn't qualify, 22% lose.

### One deck or two?

**Recommendation: one deck.** Shoe Cards go into every 52-card game: the blackjack shoe and the poker deck. Most of them describe a hand holding the card ("winning hands holding it get ×1.5 Mult"), and that reads the same in both games. The twins already set the pattern of one item with game-specific text where it needs it. Two decks would double the cards to find and split a card build in half.

The risk is balance: a card build would work at two table types out of four, so card builds might crowd out roulette and slots builds. Poker would need its own share of map nodes, and the sim would watch card builds against the others.

### Every blackjack item, at the poker table

**Works as is (8):**

| Item | Note |
|------|------|
| Gilded Ace, Silver Ten, Golden King | "Winning hands holding it" |
| Iron Queen | "A losing hand holding it": only hands you play, not folds |
| The Devil's Ace | ×2 Mult on a win |
| Valentina's Black Queen | First losing hand per table |
| Peek (Move) | See one of the dealer's three cards before Play/Fold |
| Card Mechanic | +1 use on each Move |

**Works with a poker version (8):**

| Item | Blackjack | Poker |
|------|-----------|-------|
| Lucky Seven | Three 7s pays 7:1 | Three 7s (possible with the extra 7) pays Pair Plus ×2 |
| Stan's Lucky Seven | A bust gets the bet back | No busts in poker. A hand holding it that loses to a qualifying dealer gets the Play bet back |
| Sal's Marked Queen | Hole card face up | One dealer card face up when it's dealt |
| La Matta Nera | Wild, best total | Wild, best hand: at least a pair, so Pair Plus always pays when you hold it. Strong, but a legendary in 1 of 53 cards (about 6% of hands) |
| Dealer's Friend | Hole card shown on 10% of hands | One dealer card shown on 10% of hands |
| Burn (Move) | Throw away the top card | Swap one of your cards for the next card (doc 07's redraw) |
| Strategy Card / Cold Read | Basic strategy chart / Mult for cards you saw coming | Queen-6-4 rule plus Pair Plus odds / Mult for a dealer card you saw |

**Blackjack only (8):** Lazy Dealer, Count Book (poker reshuffles every hand), Natural Talent, Splitsville, Five-Card Charlie, White Flag (Fold already exists), Soft Touch, Marked Deck. They keep the `blackjack` tag and don't offer at poker tables.

Nothing is broken outright. Stan's Lucky Seven is the only card that would do nothing without a poker version, and La Matta Nera is the only one that gets noticeably stronger.

### New poker items (first set)

Built the way doc 07 suggests: deck edits and paytable charms.

| Item | Rarity | Effect |
|------|--------|--------|
| Pair Plus paytable charm | Common | Pairs pay 2:1 on Pair Plus |
| Flush charm | Uncommon | Flushes get ×2 Mult |
| Suit stripper | Uncommon | Remove one suit's 2–5 from the deck: more flushes and straights |
| Qualifier | Uncommon | Carmine's people need King-high to qualify (more ante wins) |
| Three of a kind charm | Rare | Trips pay 50:1 on Pair Plus |

### Cost

Two to three days: payouts and side bets on the shared pipeline, a table screen, the map node type and rewards, the item hooks generalized from `bj:*` to the card games, poker versions of the 8 items above, the 5 new items, card art reuse, then sim tuning. Carmine's Back Office engine is most of the game logic, so building the Back Office first makes this cheaper.

## As built (step 1)

- `src/run/walkout.js` holds the mood ladder above and a solver over (wins needed, losses left, Passes, Peeks) for the on-screen odds and the careful bots.
- The In-Between engine gained Peek (`config.peeks`): the next card shows, and the call is then certain unless it matches a post.
- Exit items as listed, plus the Strategy Card (highlights the best move). Stan's Medal left the Back Office.
- Old saves caught mid-Walk Out are dealt in at the same mood and score.
- Whole nights, full sim before → after: Skilled wins 17.4% → 17.3%, Expert 27.8% → 26.2% (its card counting no longer helps at the door), Cheater 19.2% → 18.4%.
- A Peek is worth about one win: Annoyed 75% → 87%, Calls Gaetano 11% → 18%. Since Peek is a common Move, the door Peek needs Card Mechanic too (a rare feat item), and there's only one.

## As built (step 2)

- `src/games/threecard/engine.js`: hand scores, Carmine's Queen-high qualifier, exact odds for a hand over all 18,424 hands he could hold, and the contest (win 3 before losing 2, 3 Folds, 15% per lost hand).
- `src/games/threecard/table.js` (generated by `tools/sim/threecard-table.js`): all 22,100 hands against every reply, in 100 buckets by win chance. The fold solver in `policies.js` builds its values from it.
- The office shows your hand's name, its chance to win and lose if you play, and your chance to beat Carmine from here. Carmine's cards stay down until a hand is played; the last hand is named under the felt.
- Sim: playing every hand wins 38%, the solver 61% (In-Between there was 41% / 57%).
- Old saves caught in the Back Office are dealt in at poker with the score carried over.
- Carmine's scene and lines name poker. The corruption Stage 4 name for his game needs choosing.

## Order

1. Sal's Walk Out on In-Between, retune the mood ladder in the sim.
2. Carmine's Back Office on Three Card Poker.
3. Poker tables on the floor, the shared deck and item versions, the new items, progression (feats that open poker items).

Steps 1 and 2 stand alone; step 3 can wait for playtests of the first two.

## Choices

| Question | Recommendation |
|----------|----------------|
| Sal's boss table: blackjack or In-Between? | Blackjack |
| Walk Out ladder | The one above (careful odds within 3 points of today) |
| Rig at the Walk Out | Only the exit items above |
| Carmine not qualifying in the Back Office | Counts as a win |
| One deck or two | One deck, with poker versions of 8 items |
| Poker on the floor | After steps 1 and 2 are playtested |
