# 03 — Economy

> **Scope**
> - **MVP:** everything in this doc at tier 1 stakes: bankroll, minimums, seat fees, payout pipeline, comps, markers, Heat, the Cage, shops.
> - **Later:** tier stake multipliers, Family-branch credit and vig modifiers, Terms that change the numbers.
> - **Expands via:** all values live in one tuning file so they can change without code changes. See [14](14-expansion-points.md).
>
> **Built in M2 (Act 1):** bankroll, minimums, seat fees, session caps, comps, rewards, markers, Heat and its thresholds, the Bar, Gift Shop and Booth. Numbers live in `src/run/economy.js`.
>
> **Built in M3:** Acts 2–3 minimums, vig, Collection, the Cage. Not built yet: Favors.
>
> **M3 tuning** (details in [15](15-balance-report.md)): cash rewards are 1–4× the table minimum (they were 10–30×), bounties pay 3× (they paid 10×), and the payout pipeline at slots works on the part of a pull's return above its stake, like the table games. The ropes are 8% and 40% of the house price (the Act 3 rope was 50% until the Act 2–3 tuning pass).
>
> **P1 tuning:** shorter sessions ([02](02-run-structure.md#table-sessions)), comp tiers at 5×, 15× and 35× the minimum (were 10×, 25×, 60×), cash rewards 2–6× the minimum (were 1–4×) at 13% per eligible roll (was 15%), the Act 3 rope at 35% of the house price (was 40%), and active cheats with Heat costs (below).

## In-run resources

| Resource | Range | Role |
|----------|-------|------|
| Bankroll | $0 + | Money and health. Also used in shops |
| Markers | $0 + | Debt owed to Gaetano |
| Heat | 0–100 | Security attention. At 100 you face the Back Office |
| Drink slots | 3 | One-use consumables |
| Charm slots | 6 | Passive items (expandable) |
| Time | 8 PM → dawn | Map progress; drives minimums |

All money is whole dollars stored as integers. No floats.

## Stakes curve (tier 1)

Table minimums for each band of rows. Maximum bet is 50× the row's table minimum. M2 uses the same cap at slots (200× the slots minimum); the earlier plan of 20× the slots minimum is an open question in [13](13-open-questions.md).

| Act | Rows 1–3 | Rows 4–6 | Rows 7–10 | Boss |
|-----|----------|----------|-----------|------|
| 1 Main Floor | $100 | $250 | $500 | $1,000 |
| 2 High Limit | $1,000 | $2,500 | $5,000 | $10,000 |
| 3 Back Room | $5,000 | $7,500 | $10,000 | $25,000 |
| 4 Penthouse | $25,000 | $50,000 | $50,000 | $100,000 |

The Penthouse has 5 rows: rows 1–3 at $25,000 and rows 4–5 at $50,000 (×2.5 at the Estate: $62,500 and $125,000, boss floor $250,000).

- Multiply by the house tier's stake multiplier.
- Slots minimums are 25% of the row's table minimum.
- Bosses use `max(boss minimum, 10% of bankroll at entry)`.

### Target bankroll curve

These are the numbers the sim should aim for in an "average good run" by the Skilled bot (see [11](11-tech-architecture.md)), used for tuning:

| Point | Tier 1 bankroll |
|-------|-----------------|
| Start | $10,000 |
| End of Act 1 | $30,000 |
| End of Act 2 | $110,000 |
| Dawn | $260,000 |

Minimums sit around 1–5% of the expected bankroll, so a typical bet is a meaningful but survivable chunk of your stack.

## The house edge problem

Every base game loses money over time. Turning $10k into $250k needs roughly a 25× return over ~20 table sessions. Players get there through:

1. **Rule upgrades** that shrink the house edge (European wheel, 3:2 blackjack, surrender).
2. **Rig items** that tilt specific outcomes (magnets, gilded cards, extra wilds).
3. **Charms** that add payouts or multipliers across games.
4. **Variance**: big bets at the right moment.

Design target for player edge, measured by the sim:

| Build quality | Edge on main game |
|---------------|-------------------|
| Start of run | −1% to −5% (house wins) |
| Decent mid-run build | +3% to +8% |
| Strong late build | +10% to +25% |
| Broken (rare, celebrated) | +40% or more |

Player edge always shows on the table HUD as a number (once the "Odds Calculator" charm or Black Book node is owned) so players can see their rigging work.

## Payout pipeline

Every win in every game runs through the same pipeline. This lets cross-game charms work anywhere.

```
base payout (game rules)
  → flat bonuses        (+$X, e.g. "+$50 on any blackjack")
  → +Mult               (added together: +0.5, +1, ...)
  → ×Mult               (multiplied in order: ×2, ×1.5, ...)
  → caps                (table max payout, if any)
  = final payout
```

`final = (base + flat) × (1 + Σ +Mult) × Π ×Mult`

- Losses have a matching pipeline (refunds, insurance effects).
- At slots, pays are "for one" (stake included). Since M3 the pipeline applies only to the profit part, so a ×2 on a pull that returns $60 on a $50 stake adds $10, not $60.
- The UI shows the pipeline as a short animated tally on big wins, Balatro-style.
- Items fire per bet, per round or per session. A round's result is its net before item effects. Proposal and roulette details in [05](05-roulette.md#rounds-bets-and-triggers).

## Comps

Casinos reward action regardless of results. So does this game.

- **Action** = total amount wagered during a session.
- **Comp rating** at the end of a session:

| Rating | Action vs. table minimum |
|--------|--------------------------|
| None | < 5× |
| Bronze | ≥ 5× |
| Silver | ≥ 15× |
| Gold | ≥ 35× |

The thresholds came down with the shorter P1 sessions (they were 10×, 25× and 60×). Whale Watch counts action at 1.5×; the table rail converts the next tier back into real dollars.

Each reward roll has a 13% chance to be cash (at most one cash option per pick) worth 2–6× the table minimum, rounded to $10.

Comp rating sets the reward choice quality:

| Rating | Reward pick | Rarity odds (C / U / R / Legendary) |
|--------|-------------|-------------------------------------|
| None | 1 of 2 | 80 / 18 / 2 / 0 |
| Bronze | 1 of 3 | 65 / 28 / 7 / 0 |
| Silver | 1 of 3 | 45 / 38 / 15 / 2 |
| Gold | 1 of 4 | 30 / 40 / 25 / 5 |

This softens bad luck: a player who bet big and lost still walks away with a good item.

## Markers (debt)

Gaetano lends money at his Booth, at Velvet Ropes, and in some encounters.

- **Credit line**: starts at $10,000 × tier multiplier. Rises with Respect (see [10](10-gaetano-and-story.md)) and Black Book nodes.
- **Vig**: 25% added to the balance at the start of each new act. A marker taken at a Velvet Rope skips the vig at the act it opens.
- **Repay** at any Booth or Cage, any amount.
- **At dawn** the balance is deducted automatically.
- Owing more than your credit line at an act start triggers a **Collection** encounter (lose a charm, take Heat, or run an errand for him).

Markers are the main comeback tool and the main trap.

## Heat

Heat measures how much security is watching you.

### Sources

| Source | Heat |
|--------|------|
| Single win ≥ 20× table minimum | +3 |
| Using an item tagged **Cheat** (per trigger) | +1 to +5 (listed on item) |
| Active cheats at the table (P1) | +5 to +18, see below |
| Betting more than 8× your previous bet in blackjack (looks like counting) | +2 |
| One more hand: each blackjack hand past the session's count (up to 12) | +2 |
| Turning Back from Sal's Walk Out | +15 |
| Certain encounter choices | varies |

### Decay and removal

- −2 per node moved.
- The Bar: pay Stan to drop 15 (cheaper than Gaetano).
- Gaetano's Booth: pay (scales with act) to drop to 0.
- Some charms and drinks.

### Thresholds

| Heat | State | Effect |
|------|-------|--------|
| 0–24 | Clear | — |
| 25–49 | Watched | Pit boss hovers. Cheat items have 10% chance to fizzle |
| 50–74 | Backed Off | Table max halved. Blackjack tables may refuse you |
| 75–99 | Marked | Security encounter at every Encounter node. Cheat fizzle 30% |
| 100 | The Back Office | Play In-Between against Carmine. Each lost call costs 15% of bankroll; losing the game costs one Cheat item of your choice, or a marker for 25% of the bankroll you walked in with. Heat returns to 40 (see [02](02-run-structure.md)) |

Heat is the price for powerful cheat items. A build of all cheats wins big and burns hot; a clean build is slower and safer.

### Cheating at the table

Built in P1. Every run table offers four active cheats, paid in Heat rather than charges. They're off in the tutorial and in Free Play.

| Cheat | Game | What it does | Heat | Limit |
|-------|------|--------------|-----:|-------|
| Peek | Blackjack | See the dealer's hole card | +5 | Once per round. Peek charges from items are spent first, for free |
| Sleight of Hand | Blackjack | Replace your last card with the next card from the shoe. You can bust | +15 | Once per round |
| Kick the Machine | Slots | After a pull, shift one or two different random reels by one stop, each up or down at random | +8 | Repeatable until you collect |
| Bump | Roulette | After seeing where the ball lands, jostle the table: it stays put 60% of the time, moves one pocket either way 10% each, or two pockets either way 10% each | +18 | Once per session |

Rules that keep them honest:

- **Heat modifiers apply.** Pit Pass halves each cost; the button shows the cost after modifiers.
- **Back Office.** A cheat is allowed while Heat is under 100, so the last one can carry you over. The Back Office starts after the round settles, as for any other Heat.
- **Mirror Shades.** Heat is clamped at 74, so a cheat is only allowed if its full cost fits under the clamp. Otherwise a player at 73 could cheat forever, losing the Heat to the clamp.
- **Bump isn't a sure thing.** On both wheels the pockets mostly alternate colors, so a bump that always moved one pocket would turn every lost red or black bet into a win. With the 60/10/10/10/10 odds, only the two next-door pockets flip the color: a lost even-money bet is rescued 20% of the time (a little more or less next to 0 and 00), and a lost straight-up bet only if its number is one or two pockets away.
- **Kick is not Nudge.** Nudge stays a precise, charge-based item control. Kick is random and costs Heat. Kicks never touch Nudge charges or the stake.
- **Getting caught.** Every paid cheat has a chance of being seen, which sends you to the Back Office after the round even below Heat 100. The chance comes from the Heat you'd be at after paying for the cheat: 0.15% per point above 20, so about 1.5% at 30, 4.5% at 50, 8% at 74 and 12% at 100 (P1 started at 0.25% per point; softened so a risk-taking player can come out ahead). Free Peek charges never roll. Cheat buttons show the chance under their Heat cost. Getting caught costs more than reaching Heat 100: the house takes back the table's winnings (the session net, if it's up), the bounty and comps are void, a boss win doesn't count, and Gaetano fines you 10% of your bankroll. Then you go to the Back Office as usual. If you're pulled aside below Heat 40, Heat stays where it is afterward instead of being set to 40.
- **Pending decisions survive a reload.** A spin waiting for Keep or Bump and a pull waiting for Kick or Collect are saved with the session. Cheat rolls use their own `cheats` RNG stream, so reloading can't change a bump or a kick.
- **No machine hopping.** You can't switch machines while a pull is waiting to be collected.

## Seat fees

Every table session costs 1× its table minimum to sit down, paid on entry and never refunded. With the session caps in [02](02-run-structure.md), this keeps table-hopping and cheap-table grinding from being free.

| Act | Typical seat fee (tier 1) |
|-----|---------------------------|
| 1 | $100 – $500 |
| 2 | $1,000 – $5,000 |
| 3 | $5,000 – $10,000 |

Slots seat fees follow the lower slots minimum. Some charms waive or refund seat fees.

## The Cage (safe deposit)

At the Cage you can lock money in a safe deposit box.

- Locked money can't be bet or lost, and counts toward your final total.
- Fee: 10% of the amount deposited.
- Withdraw only at another Cage, fee 5%.
- Locked money still counts for the Velvet Rope.

Useful for protecting a lead before a scary boss. The fee keeps it from being free.

## Shops

Gift Shop prices (tier 1, scale ×1.6 per act):

| Item | Price |
|------|-------|
| Common charm | $600 |
| Uncommon charm | $1,200 |
| Rare charm | $2,500 |
| Rig item | $300–$2,000 by rarity |
| Drink | $150–$600 |
| Remove a rig item | $500 (rises $250 each use) |
| Reroll stock | $200 (rises $100 each use) |

Buying in shops is the "safe" way to spend bankroll on power, at the cost of having less to bet.

## Meta currency

See [09](09-meta-progression.md). In short:

- **Clout**: earned every run, spent in the Black Book tree.
- **Deeds**: earned for first wins at each tier, used for keystone nodes.
- **Respect**: Gaetano's opinion, carried across every sucker. Opens story and the Family branch.

Nothing else carries between runs. Each run is a fresh sucker with fresh debts.
