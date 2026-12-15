# 15 — Balance report (M0–P1)

Results from the balance simulator in `tools/sim/`. It drives the real game engines with the four bots from [11](11-tech-architecture.md): Random, Casual, Skilled, Expert. Regenerate the tables with:

```
npm run sim -- --report docs/15-balance-report.md
```

It covers the games on their own, the Back Office, the Walk Out and whole nights played by run bots (`tools/sim/run-bot.js`): Act 1 only in M2, all three acts and the tutorial since M3.

## Findings and changes

| Area | Finding | Change |
|------|---------|--------|
| Blackjack | Basic strategy loses about 0.6% per hand, as expected. Casual (hit to 16) loses about 5.8%. A counting Expert wins about 0.4% of money wagered over a long shoe, but almost nothing in 8-hand sessions with a fresh shoe | **Pit shoe:** one shoe per act, shared by every blackjack table and moved on by other players between visits. The Expert now wins about 0.5%, about 0.8% when it only sits down at +1, and about 1.8% adding Lazy Dealer (90% penetration). The Count Book shows the pit count on the map |
| Roulette | The base wheel measures 5.26%. One Level 1 Magnet turns its straight-up bet into about +13%, but the 2% straight-up cap keeps the stake small | None |
| Slots pays | The pay table in the old docs returned only 35% on 3×3 | Pays raised about 3×: 3×3 is now 89.4%, 4×3 91.7%, 5×3 97.9%, 3×4 92.0%. Table in [06](06-slots.md) |
| Slots free spins | "3+ Scatters anywhere" triggered far more often on wider grids (137% RTP at 5×3 before the pays change) | Scatters count on the first three reels only |
| Slots machines | Lucky Sevens returned 105% and Fruit Stand 129% | Strips retuned: both now sit near 89%. Fruit Stand loses its Wild |
| Nudge | Nudge 3 per session is worth +34% for Skilled and +74% for Expert, far past the "strong late build" band of +10–25% in [03](03-economy.md) | Nudge starts at 1 charge per session (+1 per upgrade). Nudge 1 measures about +4% Skilled, +22% Expert. Hold 2 stays: about +1% Skilled, +4% Expert |
| In-Between | "Win 5 calls before losing 2" with only Call Between gives even perfect play about a 3.5% chance | Added **Call Outside** (the third card lands outside the pair; a card matching either post loses both calls). Same format, now about 41% careless and 57% optimal |
| Lucky Penny (M1) | "+$25 × act on every win" added about 10 points of return at a $100 table but 45 on a $25 slot pull, and fell to about 2 points in Act 2 where tables start at $1,000. Roulette layouts collected it once per winning bet | **A quarter of the table minimum, once per winning round.** About +10 to +12 points at minimum bets in every game, +2 at 5× the minimum, the same in every act. M3 halved it to an eighth |
| Act 1 nights (M2) | Bots end Act 1 with a median net worth of $18k (casual) to $22k (skilled), below the $30k target in [03](03-economy.md). 29–38% can't pay the $25k rope. Busted never happens: Gaetano's marker and the $25 slots keep everyone moving | M3: the rope into Act 2 is 8% of the house price ($20k) |
| Reward cash (M2) | Cash rewards bring in $9–11k a night, more than table play for casual and skilled bots. Reward items turn the tables from a loss into a gain: casual goes from −2.5% to +10.8% per $ wagered, skilled from +1.4% to +15.5% | M3: cash rewards are 1–4× the table minimum (were 10–30×), bounties 3× (were 10×) |
| Unlimited items (M3) | With no slot limits, every bot that took every reward kept stacking charms, and win rates ran far past the targets | Charm slots (6) and active slots (3 per game) are enforced. The Skilled bot scores rewards and swaps out its weakest item when full |
| Single items (M3) | Measured one at a time at minimum bets, several items added 10–57 points of return (Velvet Glove, Four-Leaf Clover, Tenth Pull ×5, Gilded Ace +1, Full House) | Rescaled so most items add 3–10 points: Lucky Penny an eighth of the minimum, Gilded Ace +0.5, Tenth Pull ×2, Four-Leaf ×1.5, Velvet Glove a third of the minimum, Sal's Pen +0.25, and others |
| Slots pipeline (M3) | Slot pays include the stake, so a ×2 on a pull doubled the stake as well as the win, and slots Mults were worth about twice their table equivalents | The pipeline at slots applies to the part of a pull's return above its stake |
| Ropes and acts (M3) | Once items were limited, the planned 10% rope into Act 2 stopped most nights at Act 1, and the 40% rope into Act 3 let too many weak bankrolls through to dawn | Ropes at 8% and 50%. Later acts roll harsh quirks on regular tables (40% in Act 2, 60% in Act 3) |
| Win rates (M3) | No unlocks: Random 0.4%, Casual 4.9%, Skilled 11.5%, Expert 11.9%, against targets of under 1%, about 2%, about 10% and about 15%. Skilled wins 29× as often as Random and averages 1.83 acts to Random's 1.06 | Accepted for M3. Casual is high and Expert low; see [13](13-open-questions.md) |
| Late slots (M3) | Skilled returns about 60% on action at slots in Acts 2–3, against about 21% at blackjack and roulette. Multipliers stack: Sal's Pen shows up in most of those sessions, and sessions with Wild Card return over 100% | None yet. Look at multiplier stacking in M4 before adding more |
| Walk Out | Unrigged, the best round odds were 47.4% (roulette even money) and 46–48% (blackjack, pushes replayed), so every mood sat a few points below the docs' "at 50%" column | **Sal's rules:** ties go to the player, 0 and 00 replay unless covered, any slot win counts. Rounds are now 50–52%: Casual matches the 50% column and Skilled gets out of Annoyed about 72% of the time |
| Zero Tolerance (design review) | Green counted as a win for outside bets, so Red + Black broke even on 36 pockets and paid on 0 and 00: a +5.3% edge with no way to lose | 0 and 00 return outside bets instead. The hedge is $0 on every pocket |
| Walk Out cliffs (design review) | One dollar past 1.5× the house price dropped the escape chance from about 69% to 50%, a reason to burn money before scramming | Bands include their top, and the player picks a take-home: the rest stays behind only on success, with the milestones above it. Bots, which scram at the price, barely change |
| Walk Out slots (design review) | Exit pulls won about 42% of rounds against 50–52% elsewhere, and 4- and 5-reel grids only about 25% | Nudge and Hold work at the exit, one session's charges per attempt, Nudge capped at 1. A nudge lifts an exit pull to about 77% on 3×3 and 65% on wider grids. Skilled wins 11.6% → 12.1% of nights, Expert 11.9% → 13.0% |
| Back Office (design review) | Losing to Carmine took every Cheat item: in M3, every Magnet and the Velvet Glove. No bot reached Heat 100 in 4,000 nights, so the sim can't size it yet | The player gives up one Cheat item, or owes Gaetano 25% of the bankroll they walked in with |
| Act 2–3 returns (tuning pass) | Credited per item over 800 Skilled nights, Sal's Pen added about 10 points of return at the tables and 15–17 at slots in Acts 2–3, and Diamond Cufflinks 7–8 in Act 3; other items 1–3. Skilled returned about 24% at Act 2 tables and 59–62% at slots. 41% of Skilled nights ended refused at the $125k Act 3 rope | Sal's Pen +0.1 Mult plus one mood calmer at the Walk Out, Diamond Cufflinks ×1.25, Act 3 rope 40%. Act 2 tables 13–16%, slots 46–49%. Won: Casual 4.8% → 3.6%, Skilled 12.0% → 11.0%, Expert 12.7% → 12.7%. Refused at the Act 3 rope 36%, Act 3 reached 15% → 20%. Slots stacking is next |
| Wilds (tuning pass) | Slots still returned 46–49% in Acts 2–3 after the first round. Measured per win, +Mult added about the same at slots as at the tables (21% of base winnings against 17–18%). The machines were the cause: before any payout item, the bots' machines returned 105–122% of the wager against 89% bare. One extra Wild on every reel (Wild Card, Loose wilds) takes a 3×3 to about 150%, both together past 200% | Both add their Wild to the middle reel only (about 106%), and Wild Card is rare. Skilled slots return 21% → 7% (Act 1), 49% → 25% (Act 2), 47% → 30% (Act 3). Won: Casual 3.4%, Skilled 9.2%, Expert 10.1%. Capping +Mult stacking isn't needed for now |
| Rope loans (design review) | With a $10k credit line, any rope loan over $8k passed the line once vig landed, so Collection followed on its own: 14% of nights. 41% of Skilled nights end refused at the $125k Act 3 rope | Rope loans skip their first vig. Collection falls to about 1% of nights and vig per night from about $800 to under $100. The Act 3 rope stays open in [13](13-open-questions.md) |

## P1: active cheats, session pacing and the table rail

P1 shortened the sessions, lowered the comp thresholds, retuned cash rewards and added four active cheats ([03](03-economy.md#cheating-at-the-table)). Win rates come from a separate pacing run: 2,500 nights per bot, seeds `PACE-0` to `PACE-2499`, Starter house, no unlocks. (The generated tables below use the "havoc" seeds and 1,000 nights, so their numbers differ a little.)

| Bot | Target | Won | Back Office (nights) | Cheats per night | Median rounds, all nights | Median rounds, won nights |
|-----|-------:|----:|---------------------:|-----------------:|--------------------------:|--------------------------:|
| Random | < 1% | 0.44% | 15.2% | 7.9 | 30 | 70 |
| Casual | ~5% | 5.68% | 0% | 2.9 | 72 | 144 |
| Skilled | ~15% | 14.32% | 0% | 4.1 | 96 | 138 |
| Expert | ~25% | 25.8% | 0.08% | 8.4 | 96 | 119 |
| Cheater (1,000 nights) | — | 23.2% | 59.6% | 19.9 | 90 | 113 |

Cheater plays like the Expert but cheats until Heat 99. It wins less often than the Expert and ends in the Back Office on most nights, so heavy cheating doesn't pay. Competent bots rarely see the Back Office because they stop cheating at a Heat budget ([11](11-tech-architecture.md#skill-levels)). That's bot policy as much as game design: see [13](13-open-questions.md).

These win rates match the handoff measurement from before the review fixes (0.48%, 5.68%, 14.32%, 25.88%). The Mirror Shades rule (a cheat must fit under 74) and the bots' per-cheat Heat checks moved Expert by less than 0.1 points.

### Rounds and estimated playtime

**Simulated rounds are not playtime.** The sim counts settled rounds and decisions; nobody has timed real nights yet. Median per night over 600 nights per bot, with an estimate built on assumed human pace: about 12 seconds a blackjack hand, 20 seconds a roulette spin (placing the layout), 5 seconds a slot pull, and 15 seconds per map, shop, reward or encounter screen.

| Bot | Nights | Hands | Spins | Pulls | Other screens | Estimated time |
|-----|--------|------:|------:|------:|--------------:|---------------:|
| Skilled | All | 32 | 23 | 40 | ~55 | ~31 min |
| Skilled | Won | 44 | 33 | 60 | ~75 | ~44 min |
| Expert | Won | 32 | 33 | 50 | ~70 | ~39 min |
| Casual | Won | 52 | 33 | 50 | ~87 | ~47 min |

A full winning night lands inside the 35–50 minute target under these assumptions. Nights that end early (refused at a rope, busted) are shorter. Time a few real nights to check the per-round assumptions, especially roulette layouts and the extra Keep and Collect clicks when cheats pause a round.

### What the review changed

- **Mirror Shades.** The first version blocked cheats only at Heat 74 exactly. Heat decays 2 per move, so a player at 72 could kick, lose 6 of the 8 Heat to the clamp, and repeat at every stop. A cheat now has to fit under the clamp in full.
- **Free Play rail.** `tableRail()` returned an array in Free Play, which `replaceChildren()` would turn into text. It now returns one fragment.
- **Comps on the rail.** "Action to the next tier" measured Whale Watch by name. It now measures every `run:comp` modifier the same way.
- **Reloads.** Blackjack reloaded mid-hand said "Place your bet."; it now says whose move it is. Roulette (Keep or Bump) and slots (Kick or Collect) already restored their pending decisions.

## Engine notes

- Engines share one contract: `createSession(config, env)`, `legalActions(session)`, `apply(session, action, env)`, `isOver(session)`. `apply` updates the session in place and returns events. Sessions are plain data, so a session plus `rng.save()` is a complete save.
- The payout pipeline works on winnings (profit). Slot pays are "for one": the amount returned, stake included, and since M3 the pipeline applies only to the part above the stake.
- Walk Out roulette is one spin on **a single bet**. With a full layout allowed, covering 35 numbers straight up would win the round 92% of the time.
- Roulette inside bets other than straight-up are capped at the straight-up limit times the numbers covered, so a corner can't dodge the straight-up cap.

<!-- sim:begin -->

_Generated by `npm run sim -- --report docs/15-balance-report.md` (seed "havoc", scale 1)._

### Blackjack: house edge (2,000,000 hands, endless 6-deck shoe)

| Bot | Edge per hand | ± (95%) | Edge per $ wagered | Avg bet (units) |
|---|---|---|---|---|
| random | 508.20% | 6.84% | 30.43% | 16.70 |
| casual | 5.83% | 0.14% | 5.83% | 1.00 |
| skilled | 0.63% | 0.16% | 0.57% | 1.12 |
| expert | -0.77% | 0.38% | -0.40% | 1.95 |

Target: about 0.6% with basic strategy (Skilled). Negative edge means the bot wins.

### Blackjack: 8-hand sessions at a $100 table, $10,000 bankroll (40,000 sessions)

| Bot | Mean net | Std dev | Sessions in profit |
|---|---|---|---|
| random | −$3,476 | $5,433 | 24.7% |
| casual | −$46 | $277 | 38.3% |
| skilled | −$3 | $320 | 45.0% |
| expert | −$3 | $337 | 45.5% |

### Blackjack: the pit shoe across a night (150,000 table visits)

| Shoe | Bot | Player edge per $ | Net per visit | Visits played | Hands per session |
|---|---|---|---|---|---|
| Fresh shoe every visit (old) | casual | -5.74% | −$46 | 100% | 8.0 |
| Fresh shoe every visit (old) | skilled | -0.64% | −$6 | 100% | 8.0 |
| Fresh shoe every visit (old) | expert | -0.44% | −$4 | 100% | 7.4 |
| Pit shoe | casual | -5.73% | −$46 | 100% | 8.0 |
| Pit shoe | skilled | -0.49% | −$4 | 100% | 8.0 |
| Pit shoe | expert | 0.46% | $6 | 100% | 6.5 |
| Pit shoe, sits down only at +1 | casual | -5.58% | −$45 | 100% | 8.0 |
| Pit shoe, sits down only at +1 | skilled | -0.58% | −$5 | 100% | 8.0 |
| Pit shoe, sits down only at +1 | expert | 0.79% | $5 | 21% | 7.8 |
| Pit shoe, 90% penetration (Lazy Dealer) | casual | -5.57% | −$45 | 100% | 8.0 |
| Pit shoe, 90% penetration (Lazy Dealer) | skilled | -0.54% | −$5 | 100% | 8.0 |
| Pit shoe, 90% penetration (Lazy Dealer) | expert | 0.73% | $11 | 100% | 6.4 |
| Pit shoe, 90%, sits down only at +1 | casual | -5.70% | −$46 | 100% | 8.0 |
| Pit shoe, 90%, sits down only at +1 | skilled | -0.72% | −$6 | 100% | 8.0 |
| Pit shoe, 90%, sits down only at +1 | expert | 1.84% | $13 | 23% | 7.7 |

One 6-deck shoe per act, shared by every blackjack table. Other players are dealt 40 cards between visits. Expert counts (Hi-Lo), spreads 1–8 units, leaves at a true count of −1 after hand 4 and, where noted, only sits down at +1 or better. Skipped visits count as $0.

### Roulette: edge per $ wagered (1,000,000 spins)

| Wheel | Bot | Edge | Avg stake (units) |
|---|---|---|---|
| Base wheel | random | 5.66% | 3.97 |
| Base wheel | casual | 5.27% | 1.00 |
| Base wheel | skilled | 5.10% | 1.00 |
| Base wheel | expert | 5.25% | 1.00 |
| Magnet L1 on 17 | random | 5.97% | 3.96 |
| Magnet L1 on 17 | casual | 5.32% | 1.00 |
| Magnet L1 on 17 | skilled | -13.65% | 1.00 |
| Magnet L1 on 17 | expert | -13.72% | 1.00 |
| Magnets L3 on 17 and 20 | random | 5.26% | 3.96 |
| Magnets L3 on 17 and 20 | casual | 5.12% | 1.00 |
| Magnets L3 on 17 and 20 | skilled | -46.83% | 2.00 |
| Magnets L3 on 17 and 20 | expert | -46.52% | 2.00 |
| La Partage | random | 5.51% | 3.97 |
| La Partage | casual | 2.62% | 1.00 |
| La Partage | skilled | 2.47% | 1.00 |
| La Partage | expert | 2.62% | 1.00 |

Target: 5.26% on the base American wheel. Skilled and Expert read the wheel and play every bet with a positive expected value.

### Slots: exact RTP by grid (every stop combination)

| Grid | Lines | RTP | Lines only | Hit rate | Free spins chance |
|---|---|---|---|---|---|
| 3×3 | 5 | 89.41% | 87.60% | 47.6% | 0.338% |
| 4×3 | 5 | 91.70% | 89.85% | 26.2% | 0.338% |
| 5×3 | 5 | 97.90% | 95.91% | 26.2% | 0.338% |
| 3×4 | 6 | 92.02% | 87.60% | 55.1% | 0.800% |

Target: 88–90% on 3×3. RTP does not depend on the order of symbols on a strip, only on the counts.

### Slots: exact RTP by machine (3×3)

| Machine | RTP | Hit rate |
|---|---|---|
| standard | 89.41% | 47.6% |
| luckySevens | 89.50% | 37.1% |
| fruitStand | 89.93% | 55.2% |

### Slots: played RTP on 3×3, 20-pull sessions (20,000 sessions)

| Controls | Bot | RTP |
|---|---|---|
| No controls | random | 89.44% |
| No controls | casual | 89.04% |
| No controls | skilled | 89.23% |
| No controls | expert | 89.05% |
| Nudge 1 | random | 89.12% |
| Nudge 1 | casual | 89.26% |
| Nudge 1 | skilled | 104.30% |
| Nudge 1 | expert | 122.22% |
| Nudge 3 (old docs) | random | 89.20% |
| Nudge 3 (old docs) | casual | 89.41% |
| Nudge 3 (old docs) | skilled | 134.06% |
| Nudge 3 (old docs) | expert | 173.79% |
| Hold 2 | random | 89.25% |
| Hold 2 | casual | 89.67% |
| Hold 2 | skilled | 100.87% |
| Hold 2 | expert | 104.24% |
| Nudge 1 + Hold 2 | random | 89.76% |
| Nudge 1 + Hold 2 | casual | 89.41% |
| Nudge 1 + Hold 2 | skilled | 118.80% |
| Nudge 1 + Hold 2 | expert | 144.90% |

Charges are per session. Skilled takes any nudge that helps; Expert saves nudges for big gains and holds only when the exact expected value beats a fresh pull.

### In-Between: chance to beat Carmine (100,000 games)

| Format | Random | Casual | Skilled | Expert | Optimal (exact) | Bankroll lost (Skilled) |
|---|---|---|---|---|---|---|
| Docs format, Call Between only (W5 L2, 3 passes) | 0.8% | 2.1% | 3.5% | 3.5% | 3.4% | 27.2% |
| With Call Outside (default) | 6.4% | 41.3% | 56.4% | 56.7% | 56.5% | 16.6% |
| Call Outside, W4 L2 | 12.5% | 52.1% | 67.1% | 67.6% | 67.2% | 13.7% |
| Call Outside, W5 L3 | 14.3% | 63.8% | 76.7% | 77.3% | 76.9% | 19.2% |

Target: about 30% careless, 50%+ careful. Casual never passes and makes whichever call covers more ranks.

### Walk Out: chance to win one round, strict → Sal's rules (200,000 rounds per game)

| Bot | Blackjack | Roulette | Slots |
|---|---|---|---|
| random | 33.3% → **37.4%** | 8.9% → **9.3%** | 26.7% → **42.2%** |
| casual | 45.7% → **50.9%** | 47.5% → **50.2%** | 26.6% → **41.9%** |
| skilled | 47.4% → **52.1%** | 47.4% → **50.1%** | 26.8% → **42.2%** |
| expert | 47.6% → **52.3%** | 47.3% → **49.9%** | 26.6% → **42.1%** |

Strict: pushes replay, a slot pull must return the bet. Sal's rules: ties go to the player, 0 and 00 replay unless your bet covers them, any slot win counts. Roulette is one spin on a single bet.

### Walk Out: chance to get out under Sal's rules, by mood (100,000 attempts)

| Mood | Format | Bot | Simulated | Formula |
|---|---|---|---|---|
| Annoyed | W2 L3 | random | 34.1% | 34.2% |
| Sore | W3 L3 | random | 15.8% | 15.9% |
| Furious | W3 L2 | random | 8.0% | 8.1% |
| Calls upstairs | W4 L2 | random | 3.0% | 3.0% |
| Calls Gaetano | W5 L2 | random | 1.0% | 1.0% |
| Annoyed | W2 L3 | casual | 68.8% | 69.0% |
| Sore | W3 L3 | casual | 50.0% | 50.4% |
| Furious | W3 L2 | casual | 31.0% | 31.5% |
| Calls upstairs | W4 L2 | casual | 18.7% | 19.0% |
| Calls Gaetano | W5 L2 | casual | 11.0% | 11.1% |
| Annoyed | W2 L3 | skilled | 71.7% | 71.8% |
| Sore | W3 L3 | skilled | 53.9% | 53.9% |
| Furious | W3 L2 | skilled | 34.6% | 34.4% |
| Calls upstairs | W4 L2 | skilled | 21.4% | 21.5% |
| Calls Gaetano | W5 L2 | skilled | 13.0% | 13.0% |
| Annoyed | W2 L3 | expert | 72.2% | 72.1% |
| Sore | W3 L3 | expert | 54.2% | 54.3% |
| Furious | W3 L2 | expert | 34.6% | 34.8% |
| Calls upstairs | W4 L2 | expert | 21.4% | 21.8% |
| Calls Gaetano | W5 L2 | expert | 13.4% | 13.2% |
| Annoyed | W2 L3 | docs at 50% / 60% | 69% | 82% |
| Sore | W3 L3 | docs at 50% / 60% | 50% | 68% |
| Furious | W3 L2 | docs at 50% / 60% | 31% | 48% |
| Calls upstairs | W4 L2 | docs at 50% / 60% | 19% | 34% |
| Calls Gaetano | W5 L2 | docs at 50% / 60% | 11% | 23% |

Random picks a game at random each round, Casual always plays roulette, Skilled and Expert play their best game. No rig: these are the odds before items.

### Items: return added per $ wagered (20,000 rounds each, same cards with and without)

| Item | Game | Bet | Return without | Added |
|---|---|---|---|---|
| Lucky Penny | blackjack | 1× min | 99.3% | +5.1 pts |
| Lucky Penny | blackjack | 5× min | 100.2% | +1.0 pts |
| Lucky Penny | blackjack | 10× min | 99.6% | +0.5 pts |
| Lucky Penny | roulette | 1× min | 93.8% | +6.1 pts |
| Lucky Penny | roulette | 5× min | 93.9% | +1.2 pts |
| Lucky Penny | roulette | 10× min | 93.9% | +0.6 pts |
| Lucky Penny | slots | 1× min | 87.8% | +3.3 pts |
| Lucky Penny | slots | 5× min | 88.7% | +0.7 pts |
| Lucky Penny | slots | 10× min | 87.4% | +0.3 pts |

Tables at $100, slots at $25 a pull. Skilled play at blackjack, Red at roulette, plain pulls at slots.

### Whole nights by bot style (Starter house, 1,000 nights each)

| Bot | Won | Scrammed | Dawn win | Dawn short | Collected | Rope refused | Busted | Cut Off | Net worth p10 | Median | p90 | Rounds |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| random | 0.7% | 1% | 0% | 0% | 0% | 94% | 5% | 0% | −$5,156 | −$879 | $2,620 | 33 |
| casual | 5.2% | 1% | 5% | 7% | 0% | 72% | 15% | 0% | −$3,641 | $8,325 | $128,516 | 77 |
| skilled | 13.9% | 9% | 5% | 12% | 0% | 60% | 11% | 3% | −$336 | $37,447 | $270,573 | 95 |
| bold | 17.0% | 14% | 3% | 9% | 0% | 62% | 8% | 4% | $152 | $21,675 | $307,568 | 89 |
| expert | 26.4% | 21% | 6% | 10% | 0% | 51% | 7% | 5% | $2,954 | $67,625 | $321,610 | 98 |
| cheater | 20.4% | 16% | 5% | 10% | 0% | 56% | 9% | 4% | $1,669 | $54,178 | $313,998 | 89 |

Won is Scrammed plus Dawn win. Skilled wins 20× as often as Random.

Styles (tools/sim/run-bot.js): random picks everything at random and scrams half the times it can; casual plays Casual bots at flat minimums, wanders the map and never scrams; skilled plays Skilled bots at about 5% of bankroll, prefers friendly tables, scores rewards and Walk Out games, and scrams whenever it can; bold is skilled at about 15%; expert counts cards at blackjack. The ropes are 8% (Act 2) and 40% (Act 3) of the house price.

### Whole nights: how far they got

| Bot | Ended in Act 1 | Act 2 | Act 3 | Mean act | High Water milestones per win |
|---|---|---|---|---|---|
| random | 92% | 8% | 0% | 1.08 | 0.9 |
| casual | 44% | 44% | 13% | 1.69 | 0.2 |
| skilled | 27% | 44% | 29% | 2.02 | 0.0 |
| bold | 34% | 41% | 25% | 1.91 | 0.0 |
| expert | 19% | 46% | 35% | 2.15 | 0.0 |
| cheater | 21% | 50% | 28% | 2.07 | 0.1 |

### Whole nights: where the money comes from (mean per night)

| Bot | Table play | Cash rewards | Bounties | Seat fees | Vig |
|---|---|---|---|---|---|
| random | −$4,797 | $1,107 | $320 | −$1,975 | −$15 |
| casual | $28,017 | $12,331 | $3,922 | −$12,237 | −$96 |
| skilled | $52,898 | $32,286 | $9,054 | −$18,684 | −$153 |
| bold | $64,643 | $28,965 | $7,266 | −$15,409 | −$121 |
| expert | $97,699 | $36,264 | $9,281 | −$20,629 | −$166 |
| cheater | $97,371 | $32,421 | $8,855 | −$18,943 | −$147 |

### Whole nights: Skilled table results by act and game

| Act | Game | Sessions per night | Net per night | Return on action |
|---|---|---|---|---|
| Act 1 | Blackjack | 1.99 | $429 | 5.9% |
| Act 2 | Blackjack | 1.32 | $4,187 | 15.5% |
| Act 3 | Blackjack | 0.43 | $5,109 | 19.4% |
| Act 1 | Blackjack (boss) | 1.00 | $1,194 | 10.1% |
| Act 3 | Blackjack (boss) | 0.17 | $6,048 | 17.0% |
| Act 1 | Roulette | 1.92 | $1,171 | 19.0% |
| Act 2 | Roulette | 1.31 | $7,351 | 33.9% |
| Act 3 | Roulette | 0.47 | $5,759 | 24.0% |
| Act 2 | Roulette (boss) | 0.63 | $13,340 | 27.4% |
| Act 1 | Slots | 2.00 | $155 | 8.6% |
| Act 2 | Slots | 1.33 | $3,531 | 33.0% |
| Act 3 | Slots | 0.47 | $4,625 | 41.9% |

Return on action is net over everything wagered, items included.

### Whole nights: with and without rewards (500 nights each)

| Bot | Rewards | Items at the end | Table net per $ wagered | Won |
|---|---|---|---|---|
| casual | Taken | 10.0 | 17.4% | 3.2% |
| casual | Skipped | 0.7 | -1.9% | 0.0% |
| skilled | Taken | 11.3 | 20.8% | 15.6% |
| skilled | Skipped | 1.1 | 8.3% | 1.0% |

Skipped: the bot passes on every reward and takes Introductions as its Offer, so it plays the bare casino plus its Offer.

### Tutorial night (seed "FRANKIE-12")

| Bot | Ending | Net worth | Rounds |
|---|---|---|---|
| random | scrammed | $4,794 | 27 |
| casual | scrammed | $9,383 | 36 |
| skilled | short | $9,780 | 36 |

At the door, Skilled goes home short rather than take a marker; the others take the marker and walk out.

<!-- sim:end -->
