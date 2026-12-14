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
| Cherry | 5 | 2 | 4 | 8 | 15 | 30 | 60 |
| Lemon | 4 | 3 | 6 | 12 | 25 | 50 | 100 |
| Bell | 3 | 5 | 12 | 30 | 60 | 150 | 300 |
| Bar | 3 | 8 | 20 | 50 | 120 | 300 | 750 |
| Double Bar | 2 | 15 | 40 | 100 | 250 | 600 | 1,500 |
| Seven | 1 | 30 | 100 | 300 | 1,000 | 3,000 | 10,000 |
| Wild | 1 | Substitutes for any paying symbol |
| Scatter (Gaetano Coin) | 1 | 3+ anywhere: free spins |

Pays are × line bet. Cherries also pay 1× for 2 from the left on a 3×3 grid only, to soften early machines.

### Balance note on growth

- **Extra Reel** adds no cost per pull and only adds chances for longer runs, so it's a straight return boost. It needs to be rare and expensive, and the sim has to watch it.
- **Extra Row** adds a line, so it raises the cost per pull along with the chances to win.
- Base return on a 3×3 should sit around 88–90%. Each grid size needs its own RTP check in the sim.

## Machines

A slot node offers a choice of 2–3 machines. The grid comes from your rig; the machine adds a twist and its own base strip:

| Machine | Twist |
|---------|-------|
| Lucky Sevens | Extra Seven on each strip, fewer Cherries |
| Fruit Stand | Fruit symbols pay double, no Sevens |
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
| Cherry Picker | +Mult | +1 Mult on any line with Cherries |
| Top Shelf | +Mult | +2 Mult on the top row line |
| Hot Streak | +Mult | +0.5 Mult per consecutive winning pull (resets on a loss) |
| Tenth Pull | ×Mult | Every 10th pull, ×5 Mult |
| Last Call | ×Mult | Final 3 pulls of a session get ×2 Mult |
| Full House | ×Mult | If 3+ lines win in one pull, ×3 Mult |

## Player controls

Machines start with Spin only. Rig items add controls with charges per session:

| Control | Charges | Effect |
|---------|---------|--------|
| Nudge | 3 | After a spin, move one reel up or down one stop |
| Hold | 2 | Keep one or more reels in place for the next pull |
| Respin | 1 | Spin a single reel again |
| Kick the Machine | 1 | Respin every reel that isn't part of a win (Cheat, +3 Heat) |

Nudge and Hold turn slots into a light puzzle on the right build.

## Session

- 20 pulls, must play 10, hard cap 30. Free spins don't count toward the cap.
- Autoplay available (stops on any bonus or big win).

## Bonus rounds

### Free spins

3+ Scatters anywhere: 6 free spins at the triggering bet. Retrigger possible. Upgrades: more spins, ×Mult during free spins, extra Wilds during free spins.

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
