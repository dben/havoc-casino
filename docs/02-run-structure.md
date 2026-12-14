# 02 — Run Structure

## Overview of a run

1. **Pick a character and house tier** at the motel (the hub).
2. **8:00 PM — Gaetano's Offer.** Choose one of three opening deals (see [10](10-gaetano-and-story.md)).
3. **Play through the acts.** Each act is a branching map. You pick a path from the bottom to the boss at the top.
4. **Velvet Rope** between acts: show enough bankroll to enter the next room.
5. **Dawn.** Beat the final table, repay Gaetano's markers, and count what's left.
6. **Result.** Win if `cash − unpaid markers ≥ house price`. Either way you earn Clout and any feats you completed.

Target length: 45 to 75 minutes for a full 3-act run.

## House tiers (difficulty)

Before each run you choose which house you're buying back. Higher tiers open up after you win the one below it, separately for each character (see [09](09-meta-progression.md)).

| Tier | House | Target | Acts | Stake multiplier |
|------|-------|--------|------|------------------|
| 1 | The Starter Home | $250,000 | 3 | ×1.0 |
| 2 | The Colonial | $500,000 | 3 | ×1.5 |
| 3 | The Lake House | $750,000 | 3 | ×2.0 |
| 4 | The Estate | $1,000,000 | 4 | ×2.5 |

Beyond tier 4, **Gaetano's Terms** add stacking difficulty modifiers (see [09](09-meta-progression.md)).

## Acts

| Act | Room | Clock | Vibe |
|-----|------|-------|------|
| 1 | The Main Floor | 8 PM – 11 PM | Tourists, cheap tables, forgiving rules |
| 2 | The High Limit Salon | 11 PM – 2 AM | Velvet, whales, worse rules, bigger comps |
| 3 | The Back Room | 2 AM – 5 AM | Gaetano's territory. Strange tables, private games |
| 4 | The Penthouse (tier 4 only) | 5 AM – 6 AM | Short, brutal, enormous stakes |

Each act map has **10 rows plus a boss**. Each row advances the clock about 18 minutes. The clock is shown at all times and drives music, lighting and table minimums.

## Velvet Rope

Between acts a bouncer checks your bankroll.

| Rope | Default (tiers 1–3) | Tier 4 |
|------|---------------------|--------|
| Into Act 2 | 10% of target | 5% |
| Into Act 3 | 40% of target | 20% |
| Into Act 4 | — | 50% |

Short of the rope? Gaetano offers a marker to cover the gap at a steep rate. Refuse and the night ends.

## Node types

| Icon | Node | What happens |
|------|------|--------------|
| 🂡 | Blackjack Table | A blackjack session |
| ◎ | Roulette Table | A roulette session |
| 🎰 | Slot Bank | A slots session (pick one of 2–3 machines) |
| ★ | High Roller Table | Elite table: harsh rule, higher minimum, rare reward |
| ? | Encounter | Story event with choices |
| 🍸 | The Bar | Rest stop: buy drinks, lower Heat, or upgrade a rig item |
| 🛍 | Gift Shop | Buy charms, rig items, drinks |
| 💵 | The Cage | Cashier: store money in a safe deposit box, pay markers, buy chip upgrades |
| 🎩 | Gaetano's Booth | Take or repay markers, ask for a Favor, clear Heat |
| ♛ | Boss | Showdown table that ends the act |

Later unlocks add more node types: Craps, Baccarat, Video Poker, the Pawn Shop, the Wedding Chapel, and others (see [07](07-more-games.md) and [09](09-meta-progression.md)).

### Table sessions

A table node is a fixed-length session.

- **Length**: blackjack 8 hands, roulette 8 spins, slots 20 pulls. Items can change this.
- **Seat rule**: you must play at least the first half. After that you can **Color Up** (leave) at any point.
- **Table bounty**: each table shows one optional goal, such as "Win 3 hands in a row" or "Hit a straight-up number". Meeting it adds a bonus reward. Leaving early forfeits an unmet bounty.
- **Rewards**: at the end you get comps based on how much you wagered (see [03](03-economy.md)), then pick 1 of 3 rewards.

Each table also rolls a **table quirk** from a pool, shown on the map when hovered. Examples: "Dealer hits soft 17", "No double after split", "La Partage", "Hot machine (+5% RTP)", "Rookie dealer (shows hole card 10% of the time)".

### High Roller tables (elites)

- Unavailable before row 4.
- Minimum bet ×3. One harsh quirk guaranteed.
- Reward: guaranteed charm, plus a rare-or-better rig item choice.

### Bosses

A boss is a table with a personality, a special rule set, and a minimum bet tied to your stack: **minimum = the higher of the act's boss minimum or 10% of your bankroll at entry.** Big stacks face big bets.

| Act | Boss | Game | Signature rule |
|-----|------|------|----------------|
| 1 | Sal, the Pit Boss | Blackjack | Reshuffles every hand; hits soft 17 |
| 2 | Countess Valentina | Roulette | Chooses one pocket each spin that pays nothing |
| 3 | Gaetano | Sette e Mezzo | His game, his rules (see [07](07-more-games.md)) |
| 4 | The Chairman | Dealer's choice | Rotates games every 3 rounds |

Bosses rotate from a pool once more are made; the list above is the starting set. Beating a boss gives a boss charm (choose 1 of 3) and a large Clout bonus.

## Map generation

Modeled on Slay the Spire's approach, with rules tuned for a casino.

### Grid

- 7 columns × 10 rows per act, boss above row 10.
- Generate 6 paths. Each path starts at a random column on row 1 and moves up one row at a time, to the same column or a neighbor.
- Paths may share nodes. Edges may not cross.
- Remove nodes no path reaches.

### Fixed rows

| Row | Rule |
|-----|------|
| 1 | Tables only (one of each base game where possible) |
| 5 | Gaetano's Booth on every node |
| 10 | The Bar on every node |

### Weights for other rows

| Node | Weight |
|------|--------|
| Table (any game) | 45 |
| Encounter | 20 |
| High Roller | 10 (rows 4+) |
| The Bar | 9 |
| Gift Shop | 8 |
| The Cage | 5 |
| Gaetano's Booth | 3 |

### Constraints

- No two Bars, Shops or Booths in a row on the same path.
- Each path has at least 4 table nodes.
- Each base game appears at least twice per act.
- Two nodes branching from the same parent must differ in type (or in game, if both are tables).

### Game weighting

Table nodes pick a game with these weights:

- Base weight 1 per unlocked game.
- +0.15 per rig item you own for that game, capped at +0.6.

The light bias means a heavy blackjack build will see a few more blackjack tables, but every map still offers variety and a reason to diversify.

## Losing

The night ends early if any of these happen:

- **Busted**: your bankroll is below the minimum of every reachable next node and Gaetano won't lend more.
- **Thrown out**: Heat reaches 100 and you fail the security encounter (see [03](03-economy.md)).
- **Rope refused**: you can't meet the Velvet Rope and decline (or can't get) a marker.

Slots always have the lowest minimum (25% of the row's table minimum), so they act as a last-chance option before a bust.

## Winning

At dawn, after the final boss:

- Markers are repaid automatically from your cash.
- If `cash ≥ house price`, you win. Any surplus converts to bonus Clout.
- If cash can't cover the markers, you get the "Lake Mead" ending (comedic, off-screen) and a small Clout payout.

### Walking away early (proposal)

Once your bankroll passes the house price at any Velvet Rope, you may **walk away** and take a smaller win (fewer Clout, no boss charm feats). Or you can **let it ride** into the next act for the full reward. This puts the classic gambler's dilemma at the center of the game. See [13](13-open-questions.md).
