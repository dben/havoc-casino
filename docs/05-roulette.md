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
| Lucky Charm Pocket | Uncommon | Pocket pays +$ equal to table minimum to any bet covering it |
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
