# 06 — Slots

Slots are the volume and variance game: low minimums, fast pulls, lots of comps, and the only place to hit a run-saving jackpot. The rig layer works like a symbol deckbuilder with Balatro-style multipliers.

## Machine layout

- 5 reels × 3 rows.
- 5 paylines at the start (middle row, top row, bottom row, two V shapes). Up to 20 with upgrades.
- Each reel has a **strip** of 20 symbols. A spin picks a random stop on each reel; the 3 visible symbols are that stop and the two below it.
- **Bet** = line bet × active lines. Minimum and maximum apply to the total bet.
- Session: 20 pulls (must play 10, hard cap 30). Free spins don't count toward the cap. Autoplay available (stops on any bonus or big win).

## Base symbols

| Symbol | Count per strip | 3 / 4 / 5 on a line pays (× line bet) |
|--------|-----------------|---------------------------------------|
| Cherry | 5 | 2 / 5 / 10 (also pays 1× for 2 from left) |
| Lemon | 4 | 3 / 8 / 15 |
| Bell | 3 | 5 / 15 / 40 |
| Bar | 3 | 8 / 25 / 60 |
| Double Bar | 2 | 15 / 40 / 120 |
| Seven | 1 | 30 / 100 / 500 |
| Wild | 1 | Substitutes for any paying symbol |
| Scatter (Gaetano Coin) | 1 | 3+ anywhere: free spins bonus |

Lines pay left to right from reel 1. Base return to player (RTP): about 88–90%, confirmed by the sim.

## Machines

A slot node offers a choice of 2–3 machines, each with its own base strip and a twist:

| Machine | Twist |
|---------|-------|
| Lucky Sevens | Extra Seven on each strip, fewer Cherries |
| Fruit Stand | Fruit symbols pay double, no Sevens |
| Diamond Mine | Adds Diamond symbol (counts toward the jackpot) |
| Gaetano's Gold | Scatter bonus gives 10 free spins instead of 6 |
| Night Owl | Pays ×1.5 after 2 AM |
| Old One-Arm | 3×3 grid, 3 lines, cheap, high hit rate |

## The Reels (your slots rig)

Your rig is a set of **Reel Kit** items that change every machine you sit at.

### Symbol edits

Like Luck be a Landlord, you change what's on the strips:

- **Add** a symbol to every strip (from rewards).
- **Remove** a symbol from every strip (Bar service or rewards). Removing dead weight such as Lemons raises the hit rate of everything else.
- Strip length stays between 15 and 30 stops.

### New symbols (sample)

| Symbol | Rarity | Effect |
|--------|--------|--------|
| Clover | Common | Pays 2/6/20. Each Clover visible gives +0.2 Mult to all wins this pull |
| Horseshoe | Common | Acts as Wild for Bells and Bars only |
| Dice | Uncommon | Pays a random 1–6× line bet whenever visible |
| Martini | Uncommon | Visible Martinis refill one Drink charge |
| Expanding Wild | Rare | Fills its whole reel when it lands |
| Sticky Wild | Rare | Stays in place for the next 2 pulls |
| Gaetano's Ring | Legendary | ×3 Mult on any line it's part of |
| Golden Seven | Legendary | Pays like a Seven and counts for any Seven line |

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
| Payline Bonus | Line | +2 paylines |

## Player controls

Machines start with Spin only. Rig items add controls with charges per session:

| Control | Charges | Effect |
|---------|---------|--------|
| Nudge | 3 | After a spin, move one reel up or down one stop |
| Hold | 2 | Keep one or more reels in place for the next pull |
| Respin | 1 | Spin a single reel again |
| Kick the Machine | 1 | Respin every reel that isn't part of a win (Cheat, +3 Heat) |

Nudge and Hold turn slots into a light puzzle on the right build.

## Bonus rounds

### Free spins

3+ Scatters anywhere: 6 free spins at the triggering bet. Retrigger possible. Upgrades: more spins, ×Mult during free spins, extra Wilds during free spins.

### Progressive jackpot (per run)

- The **Havoc Jackpot** meter starts at $25,000 × tier multiplier.
- Every slot pull anywhere adds 2% of the bet to it.
- Triggered by 5 Sevens on a line at max bet, or by 5 Diamonds anywhere on a Diamond Mine machine.
- It carries across all slot sessions in the run, so the number grows into a visible temptation.

## Slots as a safety net

- Lowest minimums in any row (25% of table minimum).
- Comps from 20 fast pulls make Bronze/Silver easy.
- When bankroll is low, slots are the place to grind back or gamble on a jackpot.

## Table bounties (examples)

- Win on 3 different paylines in one pull
- Trigger free spins
- Land 5 of a kind
- Win 5 pulls in a row

## Balance notes

- The sim needs an exact RTP calculation for any strip setup (cheap: enumerate stops for 3×3, Monte Carlo for 5×3 with many lines).
- +Mult on high hit-rate lines snowballs quickly. Keep base line pays low and let Mult carry builds.
- Sim target: a mid-run slot build should reach RTP 103–110%. Jackpot excluded.
