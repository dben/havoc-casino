# 06 — Slots

Slots are the volume and variance game: low minimums, fast pulls, lots of comps, and the only place to hit a run-saving jackpot. The rig layer combines a symbol deckbuilder, Balatro-style multipliers, and a grid that grows from a humble 3×3 to as large as 8×5.

> **Scope**
> - **MVP:** a 3×3 grid growing to 5 reels × 3 rows, base symbols, about 6 new symbols, rows and diagonals plus the V line, Nudge and Hold, the multiplier items, free spins, the Havoc Jackpot, 3 machines.
> - **Later:** grids up to 8×5 (Extra Row, more reels), extra pattern lines, the rest of the machines, Respin and Kick the Machine.
> - **Expands via:** symbols, machines, pattern lines, grid items, controls. See [14](14-expansion-points.md).

## The grid

- **Start:** 3 reels × 3 rows, like an old three-reel machine.
- **Growth:** Reel Kit items add columns (**Extra Reel**) and rows (**Extra Row**) during a run. Meta unlocks add those items to the pool and let some archetypes start bigger.
- **Maximum:** 8 reels × 5 rows.
- Each reel spins a **strip** of symbols (15–30 stops). A spin picks a random stop per reel; the visible window is that stop and the ones below it.

### Lines

- Every row is a payline.
- Pattern lines (V, inverted V, zigzag, diagonal) are Reel Kit items. Patterns are defined by shape so they stretch to any width.
- 3×3 starts with 5 lines: 3 rows and 2 diagonals.
- **Bet** = line bet × active lines. More rows and patterns mean more lines, so each pull costs more. That keeps a big grid from being free value.

### Wins

- A win is a run of matching symbols on a line, starting from the leftmost reel, at least 3 long.
- Longer runs pay much more. On an 8-wide grid, 3-in-a-row still pays, and 8-in-a-row is a huge win.

| Symbol | Count per strip (base) | 3 | 4 | 5 | 6 | 7 | 8 |
|--------|------------------------|---|---|---|---|---|---|
| Cherry | 5 | 6 | 8 | 15 | 30 | 60 | 120 |
| Lemon | 4 | 7 | 10 | 20 | 40 | 80 | 160 |
| Bell | 3 | 15 | 25 | 50 | 100 | 250 | 500 |
| Bar | 3 | 25 | 40 | 80 | 160 | 400 | 1,000 |
| Double Bar | 2 | 40 | 70 | 150 | 300 | 750 | 2,000 |
| Seven | 1 | 100 | 200 | 1,000 | 3,000 | 10,000 | 50,000 |
| Wild | 1 | Substitutes for any paying symbol. A run of only Wilds pays as Sevens |
| Scatter (Gaetano Coin) | 1 | 3+ on the first three reels: free spins |

Pays are × line bet and include the stake. Cherries also pay 1× for 2 from the left on a 3×3 grid only, to soften early machines. Values tuned in the M0 sim ([15](15-balance-report.md)); they were about 3× lower before.

### Balance note on growth

- **Extra Reel** adds no cost per pull and only adds chances for longer runs, so it's a straight return boost. It needs to be rare and expensive, and the sim has to watch it.
- **Extra Row** adds a line, so it raises the cost per pull along with the chances to win.
- Base return on a 3×3 should sit around 88–90%. Each grid size needs its own RTP check in the sim.
- Measured (exact, base strip): 3×3 89.4%, 4×3 91.7%, 5×3 97.9%, 3×4 92.0%. Free spins count Scatters on the first three reels only, so a wider grid doesn't trigger them more often.
- **Wilds are expensive.** On this paytable one extra Wild on every reel takes a 3×3 machine from 89% to about 150% (136% on Fruit Stand), and two take it past 200%. One extra Wild on the middle reel is about 106% (103% on Fruit Stand). Wild Card and the Loose wilds quirk add theirs to the middle reel only (the center reel on wider grids).

## Machines

A slot node offers a choice of 2–3 machines. The grid comes from your rig; the machine adds a twist and its own base strip:

| Machine | Twist |
|---------|-------|
| Lucky Sevens | Two Sevens on each strip, fewer Cherries, more Lemons and Bells. Same return, more variance |
| Fruit Stand | Fruit symbols pay double, no Sevens or Wilds. The low-variance machine |
| Diamond Mine | Adds Diamond symbol (feeds the jackpot) |
| Gaetano's Gold | Free spins bonus gives 10 spins instead of 6 |
| Night Owl | Pays ×1.5 after 2 AM |
| Wide Body | +1 reel while you play it |

## The Reels (your slots rig)

### Symbol edits

Like Luck be a Landlord, you change what's on the strips:

- **Add** a symbol to every strip (from rewards).
- **Remove** a symbol from every strip (Bar service or rewards). Removing dead weight such as Lemons raises the hit rate of everything else.
- Strip length stays between 15 and 30 stops.

### New symbols (sample)

| Symbol | Rarity | Effect |
|--------|--------|--------|
| Clover | Common | Pays like Lemon. Each Clover visible gives +0.2 Mult to all wins this pull |
| Horseshoe | Common | Acts as Wild for Bells and Bars only |
| Dice | Uncommon | Pays a random 1–6× line bet whenever visible |
| Martini | Uncommon | Visible Martinis refill one Drink charge |
| Expanding Wild | Rare | Fills its whole reel when it lands |
| Sticky Wild | Rare | Stays in place for the next 2 pulls |
| Gaetano's Ring | Legendary | ×3 Mult on any line it's part of |
| Golden Seven | Legendary | Pays like a Seven and counts for any Seven line |

### Grid items

| Item | Rarity | Effect |
|------|--------|--------|
| Extra Row | Uncommon | +1 row (adds a row line). Max 5 rows |
| Extra Reel | Rare | +1 reel. Max 8 reels |
| V Line | Common | Adds the V pattern line |
| Zigzag | Uncommon | Adds a zigzag pattern line |
| Long Haul | Rare | Runs of 6+ get +2 Mult |

### Odds multipliers

Multipliers plug straight into the payout pipeline ([03](03-economy.md)).

| Item | Type | Effect |
|------|------|--------|
| Cherry Picker | +Mult | +0.15 Mult on pulls that win on a Cherry line |
| Bell Ringer | +Mult | +0.25 Mult on pulls that win on a Bell line |
| Top Shelf | +Mult | +0.25 Mult on pulls where the top row wins |
| Hot Streak | +Mult | +0.1 Mult per winning pull in a row (resets on a pull that pays nothing) |
| One-Armed Bandit | +Mult | Each losing pull adds +0.05 Mult to the next pull that comes out ahead (rare) |
| Tenth Pull | ×Mult | Every 10th paid pull of a session, ×2 Mult |
| Full House | ×Mult | If 3+ lines win in one pull, ×1.5 Mult |
| Last Call † | ×Mult | Final 3 pulls of a session get ×2 Mult |

Numbers are the M3 values from `src/content/items/slots.js`, rescaled so one item adds about 3–10 points of return ([15](15-balance-report.md)). † is planned, not built.

## Player controls

Machines start with Spin only. Rig items add controls with charges per session:

| Control | Charges | Effect |
|---------|---------|--------|
| Nudge | 1 (+1 per upgrade) | After a spin, move one reel up or down one stop. Strong: one charge is worth about +4% to +22% return ([15](15-balance-report.md)) |
| Hold | 2 | Keep one or more reels in place for the next pull |
| Respin | 1 | Spin a single reel again |
| Kick the Machine | — | Built in P1 as an active cheat, not an item control (below) |

Nudge and Hold turn slots into a light puzzle on the right build.

**Kick the Machine (P1 active cheat).** In a run, a pull can pause before it pays ("Pause for kicks", on by default). Each kick shifts one or two different reels, picked at random, one stop up or down at random, for +8 Heat. Kick as often as Heat allows, then Collect, or press **Collect & Spin** (the orange key beside Bet Max, lit while a pull waits) to take the pay and pull again at the same bet. Nudge stays the precise, charge-based control: kicks don't use or refill Nudge charges. You can't switch machines while a pull is waiting. See [03](03-economy.md#cheating-at-the-table).

**At Sal's Walk Out** ([02](02-run-structure.md)) Nudge and Hold work too, with one session's charges for the whole attempt. Nudge is capped at 1 per attempt (Lever Arm and upgrades don't add more there), because any paying line wins the round, so a nudge is worth a lot. Measured chance an exit pull wins:

| Grid | No nudge | With a nudge |
|------|----------|--------------|
| 3×3 | 44% | 77% |
| 4×3 | 25% | 65% |
| 5×3 | 25% | 65% |

Wider grids lose the 2-Cherry pay, so without controls they exit worse than 3×3.

## Session

- 10 pulls, must play 5, hard cap 30 (P1; was 20, 10 and 30). Free spins don't count toward the cap.
- Autoplay available (stops on any bonus or big win).

## Bonus rounds

### Free spins

3+ Scatters on the first three reels: 6 free spins at the triggering bet. Retrigger possible. Upgrades: more spins, ×Mult during free spins, extra Wilds during free spins.

### Progressive jackpot (per run)

- The **Havoc Jackpot** meter starts at $25,000 × tier multiplier.
- Every slot pull anywhere adds 2% of the bet to it.
- Triggered by a full-width line of Sevens at max bet, or by 5 Diamonds anywhere on a Diamond Mine machine.
- Payout share grows with grid width: 3 wide pays 10% of the meter, 5 wide 40%, 8 wide 100%. Growing the grid is how you reach for the whole thing.

## Slots as a safety net

- Lowest minimums in any row (25% of table minimum).
- Comps from fast pulls make Bronze and Silver easy.
- When bankroll is low, slots are the place to grind back or gamble on a jackpot.

## Table bounties (examples)

- Win on 3 different lines in one pull
- Trigger free spins
- Land a run of 5 or more
- Win 5 pulls in a row

## Layout

- The machine view scales to the grid. 3×3 looks like a classic three-reel cabinet; 8×5 looks like a wide video slot.
- On phones, grids wider than 5 switch to a compact symbol size.
