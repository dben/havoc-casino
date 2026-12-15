# 05 — Roulette

Roulette is the bet-shaping game: no decisions mid-spin, but a huge range of bet layouts, and a wheel you can physically rig.

> **Scope**
> - **MVP:** American wheel with the European upgrade, all standard bets, pocket weights, Magnets, about 6 pocket mods, 4 special chips, croupier bias, La Partage.
> - **Later:** legendary pocket mods, the triple-zero wheel, En Prison, Big Board, more chips.
> - **Expands via:** pocket mods, special chips, wheel types, quirks. See [14](14-expansion-points.md).

## Base rules

| Rule | Value |
|------|-------|
| Wheel | American (0 and 00), 38 pockets |
| House edge | 5.26% |
| Spins per session | 8 (must play 4, hard cap 12) |
| Max per straight-up number | 2% of table max |
| Max per outside bet | Table max |

The European wheel (one zero, 2.7% edge) is a Black Book unlock and a common table quirk in later acts. Some Back Room tables and bosses use a triple-zero wheel (7.7% edge).

## Bets

| Bet | Covers | Pays |
|-----|--------|------|
| Straight | 1 number | 35:1 |
| Split | 2 adjacent | 17:1 |
| Street | 3 in a row | 11:1 |
| Corner | 4 | 8:1 |
| Six line | 6 | 5:1 |
| Dozen / Column | 12 | 2:1 |
| Red/Black, Odd/Even, 1–18/19–36 | 18 | 1:1 |

Players place any combination of chips on the layout, up to the table limits. A "Repeat bet" button re-places the last layout.

## The Wheel (your roulette rig)

Every pocket has a **weight**. The ball lands on a pocket with probability `weight / total weight`.

- Base weight per pocket: 10.
- Your rig items change weights and add properties to pockets.
- Your wheel mods apply to every roulette table you play (the croupier doesn't notice; that's the fantasy).
- A "wheel view" panel shows each pocket's effective chance and payout, once owned.

### Magnetic numbers

The signature roulette mechanic.

- A **Magnet** attaches to one pocket. Each Magnet level adds +2 weight (+20% relative chance).
- Magnet level caps at 5.
- Magnets are tagged **Cheat**: +1 Heat each spin the ball lands on a magnetized pocket.

Math check (American wheel, one Level 1 magnet): chance becomes 12/382 = 3.14%, straight-up EV goes from −5.3% to about +13%. The per-number straight-up max keeps this from breaking the run by itself; players combine magnets with splits, corners and payout charms to scale.

### Pocket mods

| Mod | Rarity | Effect |
|-----|--------|--------|
| Magnet | Common | +2 weight on one pocket (stacks to 5) |
| Gold Leaf | Common | Pocket pays +1 Mult on straight bets |
| Copper Pocket | Common | When the ball lands here, losing bets refund half |
| Lucky Charm Pocket | Uncommon | When the ball lands here, every winning bet gets +$ equal to the table minimum |
| Twin Pocket | Uncommon | Adds a duplicate of a chosen number elsewhere on the wheel |
| Painted Zero | Uncommon | 0 counts as the color of your largest outside bet |
| Lead Pocket | Uncommon | Ball bounces out of this pocket and spins again (removes a number) |
| Hot Sector | Rare | Magnet also gives +1 weight to both neighbors on the wheel |
| Velvet Lining | Rare | Even-money bets on this pocket's color pay ×1.5 |
| Black Hole | Rare | 00 becomes a pocket you choose a number for |
| Gaetano's Pocket | Legendary | A pocket that pays 100:1 straight up |
| Loaded Wheel | Legendary | All magnets get +1 level (Cheat, +2 Heat per spin) |

Pocket mods stack per pocket up to 3 different mods.

## Special chips

Chips are roulette's equivalent of blackjack Moves: you own a set, each with uses per session. Drop one onto the layout like a normal chip; its value matches the bet you assign.

| Chip | Uses | Effect |
|------|------|--------|
| Sticky Chip | 2 | If this bet loses, it stays on the layout for the next spin |
| Rubber Chip | 2 | If this bet loses, refund half |
| Golden Chip | 1 | If this bet wins, ×2 Mult |
| Silver Chip | 3 | If this bet wins, +$ equal to the table minimum |
| Split Chip | 2 | Straight bet also counts as covering both wheel neighbors, paid at 11:1 |
| Echo Chip | 1 | If this bet wins, repeat it free on the next spin |
| Lead Chip | 1 | This bet can't lose more than 25% (Cheat, +3 Heat) |
| Late Chip | 1 | Place after the ball drops, before it lands (shows the sector) (Cheat, +5 Heat) |

## Rule upgrades

| Upgrade | Effect |
|---------|--------|
| European Wheel | Removes 00 everywhere your rules apply |
| La Partage | Even-money bets lose only half on zero |
| En Prison | Even-money bets on zero are held for one more spin |
| Croupier's Tell | Shows which wheel sector the croupier tends to hit (each table has a hidden bias) |
| Extra Spin | Sessions last 10 spins |
| Big Board | Raises the straight-up max to 5% of table max |

## Croupier bias

Every roulette table has a hidden **croupier signature**: a sector of 5–9 neighboring pockets with +1 weight each. The board of recent results (shown at every table) hints at it. The "Croupier's Tell" upgrade reveals it. Observant players can find it by watching the board.

## Rounds, bets and triggers

> **Status: proposal.** Only the Zero Tolerance change is built. Sketched after the design review. Numbers below are for a $1,000 table with equal bets of 1 unit unless noted.

One spin settles several bets at once, so "a win" can mean a winning bet or a winning spin. M3 doesn't separate the two consistently, and hedged layouts (a bet and its opposite) exploit the gap.

### How M3 works today

| Trigger | Counts | Items |
|---------|--------|-------|
| Streaks | The spin's net (won if > $0) | Grandma's Rosary, Hot Hand |
| "Winning round" | Any winning bet, even if the spin lost money overall | Lucky Penny, Velvet Glove, Troll Doll, Four-Leaf Clover |
| Losing bet | Each losing bet separately | Rabbit's Foot, Cheap Cigar, Copper Pocket |
| Winning bet | Each winning bet separately | Lucky Charm Pocket, Red Dress, Gold Leaf, chips, Mults |
| Comps | Every chip on the layout | — |

Troll Doll and Four-Leaf Clover trigger once per spin but then apply their Mult to every winning bet that spin, so wide layouts multiply them.

### What breaks

| Layout | Item | Result |
|--------|------|--------|
| Red + Black | Zero Tolerance (before the fix) | $0 on 36 pockets, +2 units on 0 and 00. A +5.3% edge with no way to lose. **Fixed:** green now returns outside bets, so the hedge is $0 everywhere |
| Red + Black | Rabbit's Foot | The losing side is refunded, so the first spin of every session pays +1 unit on 36 of 38 pockets. At max bet that's up to 50 table minimums |
| Red + Black | Lucky Penny, Velvet Glove | Counts as a winning round on 36 of 38 pockets at no risk. Velvet Glove also adds +1 Heat per spin |
| 10 straight-ups at the minimum | Cheap Cigar | About −9.7 Heat per spin for the cost of the house edge on 10 units |
| Every bet that covers 17 | Lucky Charm Pocket | +1 table minimum per covering bet when 17 hits |
| Red + Black | Comps | Gold comps with almost no variance. Costs the same edge per dollar as any bet, so this one is minor |

### Proposed rules

1. **A round's result is its base net.** Settle every bet at its base payout first. Base net = base winnings − stakes lost, before any item effects. Won round: base net > $0. Lost round: < $0. Push: $0. This applies to every game: a blackjack round includes split and doubled hands, a slots round is one pull (free spins included).
2. **Every item names one scope.** The item text says which:

   | Scope | Wording on the card | Fires |
   |-------|---------------------|-------|
   | Per bet | "Bets on…", "This bet…" | Once for each qualifying bet |
   | Per round | "Winning round", "Losing round" | At most once per spin, from the base net |
   | Per session | "First … each session" | Once per session |

3. **Round-scope effects work on the round, not each bet.** A round-scope flat bonus is paid once. A round-scope Mult applies to the round's base net, shown as one line in the payout tally.
4. **Refunds can't make a round profitable.** All refunds in one round together can't lift its net above $0. Paying wins (Neighbors) aren't refunds and aren't capped.
5. **Opposing even-money bets cancel for comps.** Red against Black, Odd against Even, and 1–18 against 19–36 count only the difference between the two. Leave other hedges alone unless the sim finds a problem.

### Item changes

| Item | Today | Proposed |
|------|-------|----------|
| Rabbit's Foot | First losing bet each session is refunded | First losing round each session: refund that round's loss |
| Cheap Cigar | −1 Heat per losing bet | −1 Heat per losing round |
| Lucky Penny, Velvet Glove | Any winning bet makes it a winning round | Winning round = base net > $0 |
| Troll Doll | +1 Mult on every winning bet of the first spin with a win | +1 Mult on the first winning round's net |
| Four-Leaf Clover | ×1.5 on every winning bet of every third spin with a win | ×1.5 on every third winning round's net |
| Grandma's Rosary | ×1.5 on each winning bet of the next spin with a win | ×1.5 on the next winning round's net |
| Lucky Charm Pocket | +1 table minimum per winning bet when the ball lands here | +2 table minimums, once, when the ball lands here and the round wins |
| Copper Pocket | Refunds half of each losing bet | Same, under rule 4 |
| Zero Tolerance | ~~0 and 00 count as wins for outside bets~~ | **Built:** 0 and 00 return outside bets instead of losing them |

**Zero Tolerance (built).** On 0 and 00, outside bets are returned. That makes outside bets a 0% edge on their own; with Red Dress, Red reaches about +7%, a two-item combo in the "strong late build" band. A returned bet is neither a win nor a loss, so it doesn't fire win or loss triggers (Rabbit's Foot, Cheap Cigar, streaks), and in the Walk Out a green spin still replays. Valentina's pocket returns nothing. If the combo proves too strong, the fallback is to keep the win but apply it only to your largest outside bet.

Unchanged: per-bet Mults and flats (Red Dress, Gold Leaf, Déjà Vu, Pinky Ring, Loaded Dice, chips), Neighbors, and the streak charms, which already use the spin's net.

### Checking it

- Add an Optimizer bot to the sim that tries hedged layouts with each item above, plus Rabbit's Foot at max bet.
- Pass: with the same items, a hedged layout never beats the best plain layout, and no layout has a positive edge with no chance of losing money.

## Table bounties (examples)

- Hit a straight-up number
- Win 3 spins in a row on outside bets
- Win a corner bet
- Hit a magnetized number twice
- Cover zero and hit it

## Balance notes

- Roulette is the most "math visible" game. The wheel view should make magnet and pocket choices satisfying to plan.
- Straight-up caps and Heat are the main limiters. Tune those first in the sim before touching magnet strength.
- Sim target: a mid-run wheel (2 magnets, 2 pocket mods, 2 chips) should reach +5% to +10% with a sensible bet pattern.
