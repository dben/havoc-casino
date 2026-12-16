# 04 — Blackjack

Blackjack is the skill game: low base edge, many decisions, and a deckbuilding layer through the **Shoe**.

> **Scope**
> - **MVP:** base rules and quirks, about 15 Shoe Cards (common to rare), the Loyal enhancement, 5 Moves, the basic rule upgrades (surrender, double after split, re-split aces), blunder warnings and the Strategy Card.
> - **Later:** legendary Shoe Cards, the other enhancements, Count Book, The Professor, the big rule upgrades (5-card Charlie, Soft Bust, Open Hand).
> - **Expands via:** Shoe Cards, enhancements, Moves, rule upgrades, quirks. See [14](14-expansion-points.md).

## Base rules (Main Floor default)

| Rule | Value |
|------|-------|
| Decks | 6 |
| Dealer soft 17 | Stands |
| Blackjack pays | 3:2 |
| Double | Any first two cards |
| Double after split | No |
| Split | Up to 2 hands, aces get one card each |
| Surrender | No |
| Insurance | Yes, pays 2:1 |
| Penetration | 75%, then reshuffle |

Approximate house edge with perfect basic strategy: 0.6%.

Later acts and quirks worsen rules: dealer hits soft 17, blackjack pays 6:5, 8 decks, shallow penetration. High Limit and Back Room defaults are listed in the content data, not here.

## Session flow

1. Sit down; table minimum, maximum, quirk and bounty shown.
2. Place a bet each hand: any amount from the table minimum to the max. Stack chips from the tray (denominations based on the table minimum) or use a preset: Min, 2×, 5×, 10%, 25%, All in.
3. Optional: use a **Move** before or during the hand.
4. Play the hand: Hit, Stand, Double, Split, (Surrender if unlocked).
5. Resolve through the payout pipeline.
6. After 8 hands (or Color Up after hand 4), comps and rewards. Items can extend a session to at most 12 hands.

## The Shoe (your blackjack rig)

You own a set of **Shoe Cards**: special cards shuffled into every blackjack shoe you play. They can come to you or to the dealer.

- Start: 0 Shoe Cards (characters may start with some).
- Gain them from rewards, shops and events.
- Your Shoe Cards are shuffled into the top 40% of each new shoe so you see them during a session.
- **Marked** Shoe Cards show a small glint when they're the next card out. You know when one is coming.

### Sample Shoe Cards

Built in M3: Gilded Ace, Silver Ten, Lucky Seven, Iron Queen and Golden King, with the numbers below. The rest are planned.

| Card | Rarity | Effect |
|------|--------|--------|
| Gilded Ace | Common | Ace. Winning hands containing it get +0.5 Mult |
| Silver Ten | Common | Ten. Winning hands containing it get +$ equal to the table minimum |
| Lucky Seven | Common | 7. Three 7s in a hand pays 7:1 |
| Iron Queen | Common | Queen. A losing hand holding it refunds half the bet |
| Marked Card | Common | A random 10-value card that is Marked |
| Ghost Card | Uncommon | Worth 0. Lets you take a "free" card |
| Golden King | Uncommon | King. Winning hands holding it get ×1.5 Mult |
| Mirror | Uncommon | Copies the value of the dealer's up card |
| Rubber Card | Uncommon | If it would bust you, it's discarded and you draw again. Once per shoe |
| Joker | Rare | Wild. Counts as whatever value 1–11 gives your hand the best total |
| Dealer's Bane | Rare | If dealt to the dealer, the dealer busts. If dealt to you, it's a 2 |
| Double Down Dollar | Rare | 5. If you double on this card, the double pays ×3 |
| Gaetano's Ace | Legendary | Ace that always comes to you. Blackjacks with it pay 3:1 |
| Phantom Shoe | Legendary | All your Shoe Cards are Marked |

Shoe Cards tagged **Cheat** (Marked Card, Dealer's Bane, Gaetano's Ace, Phantom Shoe) add Heat when they trigger.

### Shoe Card upgrades

At the Bar you can **upgrade** one rig item. Upgraded Shoe Cards get a + version (Gilded Ace+ gives +1 Mult, Rubber Card+ works twice per shoe).

### Enhancements (Balatro-style stickers)

Some rewards add an enhancement to a Shoe Card instead of giving a new one. Only **Loyal** is available from the start (it answers the frustration of your own cards going to the dealer). The rest come from feats.

| Enhancement | Effect |
|-------------|--------|
| Gold edge | +$ when drawn |
| Marked | Shows when next |
| Loyal | Never goes to the dealer (burned instead) |
| Lucky | 1 in 4 chance of +2 Mult when in a winning hand |
| Glass | ×2 Mult when in a winning hand, 1 in 6 chance to shatter |

## Moves (active abilities)

Moves have charges that refill at the start of each blackjack session. You hold up to 3 Moves.

| Move | Charges | Effect |
|------|---------|--------|
| Peek | 2 | See the dealer's hole card. Without charges, Peek is still available in a run as a cheat for +5 Heat (P1) |
| Burn | 2 | Discard the top card of the shoe |
| Second Thoughts | 1 | Undo your last Hit |
| Late Double | 1 | Double down on any total, any number of cards |
| Swap | 1 | Swap one of your cards with the dealer's up card (Cheat, +4 Heat) |
| Stack | 1 | Put one of your Shoe Cards on top of the shoe (Cheat, +3 Heat) |
| Insurance Fraud | 1 | Insurance pays 4:1 this hand |
| Walk Away | 1 | Surrender any hand at any point, lose half |

**Active cheats (P1).** Without any Move, every run blackjack table offers Peek (+5 Heat, free while you have Peek charges) and **Sleight of Hand** (+15 Heat): once per round, replace the last card of the hand you're playing with the next card from the shoe. It counts as a hit for busting and Five-Card Charlie, never makes a natural blackjack (naturals are only checked on the deal), and isn't offered on split aces. A two-card hand can still double, split or surrender afterward. See [03](03-economy.md#cheating-at-the-table).

## Rule upgrades

Permanent (Black Book) or in-run (House Rules items). Each improves the base game.

| Upgrade | Edge change (approx.) |
|---------|-----------------------|
| Late surrender | +0.07% |
| Double after split | +0.14% |
| Re-split aces | +0.08% |
| Dealer stands soft 17 everywhere | +0.2% |
| 5-card Charlie (5 cards without busting wins) | +1.5% |
| Blackjack pays 2:1 | +2.3% |
| Soft Bust (a player total of exactly 22 pushes instead of losing) | Large, sim to confirm |
| Open hand (both dealer cards face up) | +9% with correct play |

The last two are rare and late, meant to feel outrageous.

## Card counting

- **The pit shoe.** Each act's pit runs one 4-deck shoe cut at 85%, shared by every blackjack table on that act's map (Free Play and the tutorial keep a 6-deck shoe cut at 75%). Fewer decks and a deeper cut make the count swing further and last longer. It reshuffles at the cut card or a new act, not when you sit down. While you're elsewhere, other players are dealt from it (about 40 cards per map row), so the count drifts between your visits. Tables whose quirks change the deck count or penetration deal from their own fresh shoe.
- **Count Book** (uncommon blackjack aid; later also a Black Book node): shows a Hi-Lo running count and true count on the HUD, and the pit's true count on each blackjack table on the map, so you can pick when to sit down. Without it you can still count the cards you see, but not the ones dealt while you were away.
- **One more hand.** At a regular run table, once a blackjack session's hands are played you may stay on, one hand at a time, up to 12. Each extra hand costs +2 Heat. A counter stays on a hot shoe and colors up on a cold one (Color Up is open from hand 3). Bosses, the tutorial and Free Play don't offer it.
- **What counting is worth** (M0 sim, [15](15-balance-report.md)): with a fresh shoe every visit it barely helps. With the pit shoe, a counter who spreads 1–8 units and leaves cold shoes after hand 4 wins about 0.5% of money wagered. Sitting down only at a true count of +1 or better raises that to about 0.8%, and about 1.8% with Lazy Dealer's 90% penetration. Basic strategy alone still loses about 0.6%. Counting is a modest, steady edge; the rig is still what carries a run. With the run's 4-deck shoe cut at 85% the Expert wins about 1% of money wagered, and about 1.5% when it only sits down at +1 (see [15](15-balance-report.md) for the current numbers).
- Count changes include Shoe Cards using their face value.
- Raising your bet sharply between hands adds Heat (see [03](03-economy.md)). Counting works, but gets you watched.
- Penetration matters: charms like "Lazy Dealer" deepen penetration.

## Table bounties (examples)

- Win 3 hands in a row
- Get a blackjack
- Win a split hand
- Win with 5+ cards
- Beat a dealer 20
- Win a double down with a total under 15

## Strategy helper

On by default, but light after the tutorial so the player keeps thinking.

| Level | When | What it does |
|-------|------|--------------|
| Full hints | Tutorial only | Highlights the basic-strategy play every hand |
| Blunder warning | Default after the tutorial | Speaks up only for clear mistakes: hitting or doubling a hard 17+, doubling a hard 12+, standing on a hard 11 or less, splitting 10s or 5s. You can still go ahead. Off in Options |
| Strategy Card | Item: Stan gives one in the tutorial, the Gift Shop sells them | A pocket basic-strategy chart you can open any time, like the cards real casinos sell |
| Count Book | Uncommon item (P1) | Keeps the Hi-Lo count for you at the table and shows the pit shoe's count on the map |
| The Professor | Rare charm / late Black Book node | Best play including your rig and the true count |

None of these account for Shoe Cards except The Professor.

## Balance notes

- Shoe Card density: cap at 15 cards in the Shoe. Beyond that, new cards replace old ones (player chooses).
- Since special cards can go to the dealer, cards like Joker should help the dealer too when the dealer gets them. That risk is part of the fun; the Loyal enhancement removes it.
- Sim target: a 6-card "good" Shoe at Main Floor rules gives +4% to +8%.
