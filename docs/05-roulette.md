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
| Copper Pocket | Common | When the ball lands here, losing bets refund half (refunds never take a spin above $0) |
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
| Rubber Chip | 2 | If this bet loses, refund half (refunds never take a spin above $0) |
| Golden Chip | 1 | If this bet wins, ×2 Mult |
| Silver Chip | 3 | If this bet wins, +$ equal to the table minimum |
| Split Chip | 2 | Straight bet also counts as covering both wheel neighbors, paid at 11:1 |
| Echo Chip | 1 | If this bet wins, repeat it free on the next spin |
| Lead Chip | 1 | This bet can't lose more than 25% (Cheat, +3 Heat) |
| Late Chip | 1 | Place after the ball drops, before it lands (shows the sector) (Cheat, +5 Heat) |

**Bump (P1 active cheat).** In a run, once per session, you can see where the ball lands before the spin settles, and either **Keep** it (free) or **Bump** it (+18 Heat): the ball stays put 60% of the time, moves to a next-door pocket 10% each way, or two pockets over 10% each way. The layout is locked once you spin: you can't change bets, leave or drink while the result waits, and a reload shows the same pocket. Pockets mostly alternate colors, so only the next-door pockets flip red to black: a losing even-money bet is rescued 20% of the time, and a straight-up bet only when its number is within two pockets. Like every paid cheat, a Bump can also get you caught. See [03](03-economy.md#cheating-at-the-table).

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

> **Status: built (P1), without the reveal.** Croupier's Tell and Croupier's Wink are not built yet.

Every regular run roulette table (not bosses, the tutorial or Free Play) has a hidden **croupier habit**: a stretch of 5 neighboring pockets that each get +10 weight (pockets weigh 10), so each of those pockets comes up twice as often. The odds panel never shows it.

The table's board (**THIS WHEEL**) starts with the croupier's last 36 spins, then adds yours. It draws every spin as a bar in wheel order, so a habit shows up as a cluster. A board this short is noisy: from 30 spins the sim's Expert puts its first bet in the true sector about 80% of the time and wins about 1.4 table minimums per spin from it, betting straight-ups at the 1-minimum inside limit. The "Croupier's Tell" upgrade will reveal the habit outright.

Tuning lives in `CROUPIER` in `src/run/economy.js` (sector size, weight, board length).

### Sector bets (the racetrack)

A **sector bet** is a racetrack call bet: a number and its two neighbors either side on the wheel, five straight-ups in one bet. The stake splits evenly (it must be a multiple of $5), so the winning fifth pays 35:1 and the rest lose: the bet pays 31:5 overall. On a fair wheel it has the usual 5.3% house edge.

- **Placing it.** The board's wheel-order strip is the racetrack: click a pocket for a sector bet centered on it, right-click to take it back. The covered numbers are marked S on the layout.
- **Limit.** Its own: 6% of the table max per pocket (3 minimums at a 50× table), against 2% for a straight-up. `sectorMaxShare` in the roulette rules.
- **Items.** It isn't a straight-up: Gold Leaf, Déjà Vu, Neighbors and the "Hit a straight-up" bounty ignore it. Pocket weights (Magnets, Lucky 17, a croupier's habit) count as usual.
- **What it's for.** Betting a croupier's habit. With the sector bet the sim's Expert wins about 25% of nights (its target) instead of about 20% ([15](15-balance-report.md#expert-edges-card-counting-and-croupier-bias)). Skilled, Casual and Random don't change.

## Rounds, bets and triggers

> **Status: partly built.** Built: Zero Tolerance, generic payout bonuses on the spin (a version of rule 3) and the refund cap (rule 4). The rest is a proposal. Numbers below are for a $1,000 table with equal bets of 1 unit unless noted.

One spin settles several bets at once, so "a win" can mean a winning bet or a winning spin. M3 didn't separate the two consistently, and hedged layouts (a bet and its opposite) exploited the gap.

### How it works now

| Trigger | Counts | Items |
|---------|--------|-------|
| Streaks | The spin's net (won if > $0) | Grandma's Rosary, Hot Hand |
| Generic payout bonuses | Once per spin, only if the spin's net is above $0 (details below) | Any-game charms (Sal's Pen, Gold Cufflinks, Lucky Penny, Velvet Glove, Troll Doll, Four-Leaf Clover, Pinky Ring, Loaded Dice, The Big Score, Comeback Kid, Diamond Cufflinks, Black Pearl) and drinks (Martini, Long Island) |
| Winning bet | Each winning bet separately | Roulette's own items: Lucky Charm Pocket, Red Dress, Gold Leaf, Déjà Vu, chips |
| Refunds | Each losing bet can earn them, but together they never take the spin above $0 | Rabbit's Foot, Whiskey Sour, Copper Pocket, Rubber Chip |
| Losing bet, no money | Each losing bet separately | Cheap Cigar |
| Real payout on a lost bet | Paid in full, never capped | Neighbors |
| Comps | Every chip on the layout | — |

### What broke

| Layout | Item | Result |
|--------|------|--------|
| Red + Black | Zero Tolerance (before the fix) | $0 on 36 pockets, +2 units on 0 and 00. A +5.3% edge with no way to lose. **Fixed:** green now returns outside bets, so the hedge is $0 everywhere |
| Red + Black, plus 0 and 00 | Rabbit's Foot | The losing side was refunded: $10,000 Red + $10,000 Black + $500 each on 0 and 00 made a sure $7,000–$9,000 on the first spin of every session. **Fixed** by the refund cap |
| Red + Black | Lucky Penny, Velvet Glove | Counted as a winning round on 36 of 38 pockets at no risk; Velvet Glove also added +1 Heat per spin. **Fixed:** they need a spin that made money |
| All 38 straight-ups; three dozens + 0 + 00 | Sal's Pen | +0.1 Mult on each winning bet made a covered wheel a sure profit. **Fixed:** generic bonuses pay on the spin's net |
| 10 straight-ups at the minimum | Cheap Cigar | About −9.7 Heat per spin for the cost of the house edge on 10 units. Open |
| Every bet that covers 17 | Lucky Charm Pocket | +1 table minimum per covering bet when 17 hits. Open |
| Red + Black | Comps | Gold comps with almost no variance. Costs the same edge per dollar as any bet, so this one is minor. Open |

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
| Rabbit's Foot | ~~First losing bet each session is refunded~~ | **Built (narrower than first proposed):** the first spin each session that loses money gets its first losing bet back, up to that spin's loss. Not the whole loss |
| Cheap Cigar | −1 Heat per losing bet | −1 Heat per losing round |
| Lucky Penny, Velvet Glove | Any winning bet makes it a winning round | **Built:** winning round = spin's net > $0 (after roulette's own items) |
| Troll Doll | +1 Mult on every winning bet of the first spin with a win | **Built:** first spin with net > $0, on that net |
| Four-Leaf Clover | ×1.5 on every winning bet of every third spin with a win | **Built:** every third spin with net > $0, on that net |
| Grandma's Rosary | ×1.5 on each winning bet of the next spin with a win | ×1.5 on the next winning round's net |
| Lucky Charm Pocket | +1 table minimum per winning bet when the ball lands here | +2 table minimums, once, when the ball lands here and the round wins |
| Copper Pocket | Refunds half of each losing bet | **Built:** same, under rule 4 (also Rubber Chip) |
| Zero Tolerance | ~~0 and 00 count as wins for outside bets~~ | **Built:** 0 and 00 return outside bets instead of losing them |

**Zero Tolerance (built).** On 0 and 00, outside bets are returned. That makes outside bets a 0% edge on their own; with Red Dress, Red reaches about +7%, a two-item combo in the "strong late build" band. A returned bet is neither a win nor a loss, so it doesn't fire win or loss triggers (Rabbit's Foot, Cheap Cigar, streaks), and in the Walk Out a green spin still replays. Valentina's pocket returns nothing. If the combo proves too strong, the fallback is to keep the win but apply it only to your largest outside bet.

**Generic bonuses on the spin's net (built).** Sal's Pen (+0.1 Mult on every win) made $1,000 on all 38 straight-ups a sure +$1,500, and three $12,000 dozens plus $1,000 each on 0 and 00 a sure profit too. Now only roulette's own items (pocket mods, chips, Red Dress, Déjà Vu) pay per winning bet. Every other payout modifier fires once per spin, and only when the spin's net is above $0. That net is after losing bets, pushes, capped refunds and Neighbors.

- **How much it pays.** With one winning bet, flat bonuses and multipliers combine as before. With several winners, each bet keeps its own multipliers and the flat bonus receives only the generic multipliers once. This keeps the payout independent of placement order. The bonus scales down in proportion to the share of winnings left after losses.
- **Pinky Ring and Loaded Dice** look at the spin's base winnings (every winning bet at its plain odds, before any item), not at one bet. For a single bet that's the same as before.
- **The Big Score** looks at the whole layout's stake against your bankroll before the spin.
- **Neighbors** counts toward the net but earns no generic bonus, as before.

**Refund cap (built, rule 4).** Refunds are queued while the bets settle and paid after. Together they never pay more than the spin lost before refunds, so they can't make a spin profitable. Refunds every loss gets (Rubber Chip, Copper Pocket) go first. One-use refunds (Rabbit's Foot, Whiskey Sour) fill what's left and are spent only if they pay something, so an even, pushed or winning spin keeps them for a real loss. Rabbit's Foot still refunds at most the first losing bet of that spin, so a wide losing layout gets one bet back, not the wheel. Extra losses (Long Island) and real payouts (Neighbors) aren't refunds and aren't capped. Blackjack and slots pay refunds at once, as before.

**Neighbors: one designated straight-up (built).** Neighbors used to pay every losing straight-up next to the pocket, so $1,000 on all 38 straight-ups was a sure +$2,000 (one direct hit, two neighbor payouts). Now only one bet per spin is eligible: the first straight-up with a positive amount in layout order, which is the order you placed the bets. It is fixed before the spin and never depends on the result, so you choose it by placing it first. Covering the wheel now nets $0 when the ball lands next to that number and −$2,000 otherwise. Removing, undoing or clearing that bet moves the designation to the next straight-up still on the layout; Repeat Bet keeps the old order. If the same bet appears twice in a layout, only the first entry counts. When you own Neighbors, the layout marks the designated number **NB** and its two wheel neighbors **nb**, and the wheel panel names them.

Unchanged: the streak charms, which already use the spin's net.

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
