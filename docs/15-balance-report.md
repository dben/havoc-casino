# 15 — Balance report (M0–M4)

Results from the balance simulator in `tools/sim/`. It drives the real game engines with the four bots from [11](11-tech-architecture.md): Random, Casual, Skilled, Expert. Regenerate the tables with:

```
npm run sim -- --report docs/15-balance-report.md
```

It covers the games on their own, the Back Office, Sette e Mezzo, the Walk Out and whole nights played by run bots (`tools/sim/run-bot.js`): Act 1 only in M2, all three acts and the tutorial since M3, on the first-boot item pool with Clout and feats since M4.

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
| Sette e Mezzo (M4) | With the traditional rules (banker wins ties, naturals 2 to 1), best play loses about 13% a hand. Ties as pushes with Gaetano standing on 5: −2.6% | Naturals pay 3 to 1: Skilled +0.9%, finishing 8 hands ahead 42% of the time (boss blackjack 45%). Skilled dawn wins still fall from about 8% to 4% of nights, since blackjack rig items go quiet at his table |
| First-boot pool (M4) | Headline numbers now use the pool a new profile has (54 of 88 items then, 56 of 98 now; 5 of 8 drinks) | The "all unlocked" lines land within 4 points of the first-boot ones (Skilled 12.4% → 14.8%, Expert 26.9% → 23.3%): the locked items are niche, and bots don't chase them |
| Feats and Clout (M4) | From a fresh profile, bots earned 3–5 feats and 60–180 Clout a night. Six feats usually fired on night one | At most 3 kept a night and the easy six made harder: bots now do 1.5–2.8 and keep 1.3–2.2; 71–95% of first nights still open an item |
| Item pace (after M4) | Players reported full slots by Act 2. Bots ended nights with about 11 items | Cash tables (30–50% of ordinary tables past row 1 pay 1–4 minimums in cash). Items at the end of a night 11.3 → 9.8; Skilled wins 12.4% → 14.1%, Expert 26.9% → 26.0%. Comps of 2–9 minimums had lifted Skilled to about 30% |
| Italian twins and legendary cards (M4) | Shoe Cards did nothing at Gaetano's dawn table, so dawn builds stalled there | Twins in the mazzo and five legendary cards: Gaetano's table returns about 21% of the stake (was 13%). Skilled wins 14.1% → 17.4%, Expert 26.0% → 27.8%, dawn wins 10% → 12% of Skilled nights |
| Walk Out on In-Between (doc 17) | Sal's mini-rounds (a blackjack hand, roulette spin or slot pull) were a weak device. In-Between with Call Outside wins about 70% of calls, so the old formats would have let almost everyone out | Sal deals In-Between with a new ladder (W3 L2 with 2 Passes up to W6 L1 with none). Best play gets out 75% / 52% / 33% / 21% / 11% by mood, against 72% / 54% / 35% / 21% / 13% before. Whole nights: Skilled 17.4% → 17.3%, Expert 27.8% → 26.2%. A Peek adds about one win |
| Back Office on Three Card Poker (doc 17) | In-Between moved to Sal, so Carmine needed a new game | Carmine deals Three Card Poker: win 3 hands before losing 2, 3 Folds, 15% of bankroll per lost hand. Always playing beats him 38%; best folding 61% (In-Between there was 41% / 57%). Skilled loses about 15% of bankroll on the way. The door Peek now needs Card Mechanic too |
| Three Card Poker on the floor (doc 17) | Poker was planned as a fourth floor game sharing the Shoe Cards | Poker tables at ×0.75 weight (at least one a map), five poker items, sixteen card items with poker versions. A poker Burn spends both uses (one use added 17 points per Ante), The Low Bar replaces the planned King-high Qualifier (which hurt the player), Triple Crown pays 100 to 1. Skilled loses 3.5% of the Ante with no items; items add 2–10 points. In whole nights poker returns 7% / 16% / 18% by act for Skilled, beside blackjack and roulette. Won: Casual 4.3% → 6.8%, Skilled 16.9% → 18.8%, Expert 26.3% → 24.2%. The Expert bot first paid 5 Heat to Peek on every weak poker hand, for about 9% of an Ante, which doubled its Back Office trips (13.7% → 28.4% of nights) and cost about 1.5 points; it now Peeks with free charges only, as at blackjack. The last 1–2 points fit fewer blackjack tables to count at (4.7 → 3.9 sessions a night); pooled over 3,000 nights it's 25.3% with poker against 26.6% without, near the noise |
| Tiered tables (after M4) | Harsh quirks on Act 2–3 tables only cost the player, so careful bots never chose them | Harsh-quirk ordinary tables pay picks a tier up (one more pick at Gold), never cash; careful bots take one with 30 minimums behind them. Won: Skilled 18.8% → 17.5%, Expert 24.2% → 23.8%, inside the noise. A tier up plus an extra pick measured the same and fills slots faster, so it wasn't kept |
| Slot banks (doc 18) | A machine pick carried no information. A first jackpot rule (Sevens on any line, about 1 in 250 pulls) would have made a 45-minimum meter worth about 18 points of return | Nine cabinets with hidden settings and meters; the jackpot needs the middle row (about 1 in 1,000 pulls). Pays ×1.00 / ×0.96 / ×0.90 left slots about 3 points looser once meters paid, so ×0.97 / ×0.93 / ×0.87. Settings return 89% / 88% / 83% with meters; the Expert's meter read adds about 2.5 points over a blind pick. Tight bank replaces Cold machine and Lemon-heavy on tiered slots tables. Won: Skilled 17.5% → 16.7%, Expert 23.8% → 22.2%, inside the noise |
| House tiers 2–3 (M5) | With a $10,000 start and ropes at a share of the price, about 92% of Skilled nights at the Colonial ended at the first rope; Skilled won 2.8% there and 1.0% at the Lake House | Starting bankroll and credit line scale with stakes, and the rope into Act 2 is twice the start. The Lake House starts at $17,500 (not $20,000) so it sits below the Colonial. Skilled 17.3% / 8.8% / 7.5%, Expert 26.5% / 14.6% / 15.4% across the three houses (the Expert doesn't feel the Lake House yet). Unlocking every item didn't move the higher houses |
| Craps (M5) | Plain craps for Skilled (Pass Line with full Odds) loses about 0.9% of money wagered; Casual (Pass and Field) 4.4%. The first item numbers ran 10–36 points: a half-weight Shaved Die, a +1 Mult Cold Dice, and the bots picking Don't Pass by a hair, which made Sticky Die a loss | Shaved Die +0.25 weight a level, Golden Pip and Cold Dice +0.25 Mult, Snake Charmer 5 to 1, Yo-Leven 2 to 1, Shooter's Cut half a minimum per point; bots take Don't Pass only when it's a point better. Single items now add 1–7 points per $ (Sticky Die about 20, but under one minimum a session). Craps tables at ×0.75 weight: Skilled 16.7% → 16.2%, Expert 22.1% → 22.6%, inside the noise. Skilled craps returns 3.5% / 18.5% / 44.5% by act; Act 3 is a small sample (0.2 sessions a night) to watch |
| Item audit (M5) | `npm run sim -- --game audit` plays each item alone and 200 random legal loadouts per game (rarity-weighted, slot limits kept), in $100 minimums per session against the same sessions bare. Median loadout adds +0.9 (blackjack), +1.0 (roulette), +1.1 (slots), +2.9 (craps), +3.6 (poker); loadouts at +4 or more: 0%, 0%, 3%, 30%, 42%. Rabbit's Foot and Troll Doll, both common, are the top item in four of five games, at about one minimum a session each. Lever Arm is in 90% of the best slots loadouts (+60% per $ alone). Bots can't value items that need judgment (Peek, Burn, Magnets, chips, Count Book) | Rabbit's Foot refunds half the first losing bet, Troll Doll +0.5 Mult, Lever Arm +1 Nudge, Triple Crown 75 to 1 on Pair Plus and 8 to 1 on the Ante Bonus (still about +3% alone). Median loadouts now +0.7 / +0.7 / +1.0 / +2.4 / +3.3; at +4 or more 0% / 0% / 1% / 24% / 34%. No single common tops a game any more. Poker stays highest: a session there stakes about three times what a blackjack session does. Table in `docs/item-audit.md` |
| The Fix | Any bet covering the fixed number paid in full, so a straight-up, splits, corners, a dozen and an even-money bet stacked on one spin. A bot doing that won about 49% of Skilled nights (Act 1 median spin about $155,000) | One use, and the whole spin wins at most 5× the table minimum. Skilled wins against 18.4% without Favors (1,500 nights, ±1): 21.0% at 3×, 22.8% at 5×, 24.1% at 7×, 26.3% at 10× (1,200 nights) |
| Lucky Table | Sitting at roulette with it crashed the game. No bot had taken a Favor, so nothing had caught it | Fixed. It measures even (18.5% against 18.4%): Gaetano's 10% gives back what the rule is worth |
| Growing charms, first batch | Nights that start with the charm, Skilled, no Favors (18.4% without): Souvenir Map at +0.15 a game 40.8%, Carry-On capped at +1 32.5%, Snowball 26.0%, Understudy 24.5%, Ice Swan 23.7%. For scale, Gold Cufflinks 22.7% and Troll Doll 25.6% | Souvenir Map +0.1 and Rare (33.9%), Carry-On capped at +0.5 (31.5%). In ordinary nights all five together move Skilled from 13.5% to 17.1% |
| Act 3 rope | Growing charms and Favors took Skilled to about 22% at the Starter Home against a 15% target | Rope 35% → 40% of the house price. Same seeds, 5,800 nights: Skilled 22.1% → 20.0%. Expert 25.6% and Casual 4.7% at 40%. Higher houses at 40%: Skilled 9–10%, Expert 12–15% |
| Three games a night | Every night had the same five games | Three open each night. Skilled 21.1% (9,000 nights) against 20.3% with all five (4,000), Expert 27.1% (8,000) against 26.6% (3,000), Casual 6.0% against 5.0% (3,000 each). Colonial and Estate up under a point for Skilled and Expert (3,000 each), so the bigger Colonial jump in the 800-night table below is mostly noise. Skilled by combination: 16% (blackjack, slots, craps) to 25% (blackjack, roulette, poker). Souvenir Map in hand from the start adds 11 points instead of 14 (1,500 nights) |
| Last Stand | Over half of Skilled nights end refused at a rope, with no last decision | Sal plays In-Between for the gap if you beat the act's boss. Starter Home, on against off: Skilled 24.0% against 21.1% (3,000 and 3,800 nights), Expert 28.9% against 27.2% (2,400 and 2,700), Casual 6.0% against 5.4% (4,000 each). Skilled gets the offer on 15% of nights and wins it about 40% of the time. Estate: Skilled 10.9% against 7.5%, Expert 18.5% against 15.8% (1,000 each). Tried and dropped: offered every refused night, it doubled the Estate whether the gap came as cash, as a marker or was waived |
| Boss twists | Every boss had one fixed rule | Each rolls one of three, shown from 8 PM. Original rules against rolled, Starter Home: Casual 6.8% against 6.6% (5,000 nights each), Skilled 23.1% against 23.6% (4,200 each), Expert 29.2% against 28.3% (1,200 each). Estate: Skilled 10.9% against 12.1% (1,000 each). All within sampling noise. Eight hands at the bosses' tables, basic play and no items, finished ahead: Sal 45% (reshuffle), 41% (1 to 1), 43% (no doubling); Gaetano 42% before he takes a charm, 39%, 39%; Carmine 56%, 44% (no folding), 53% (no Ante Bonus). The bots don't draft for the rules |

## P1: active cheats, session pacing and the table rail

P1 shortened the sessions, lowered the comp thresholds, retuned cash rewards and added four active cheats ([03](03-economy.md#cheating-at-the-table)). Win rates come from a separate pacing run: 2,500 nights per bot, seeds `PACE-0` to `PACE-2499`, Starter house, no unlocks. (The generated tables below use the "havoc" seeds and 1,000 nights, so their numbers differ a little.)

| Bot | Target | Won | Back Office (nights) | Cheats per night | Median rounds, all nights | Median rounds, won nights |
|-----|-------:|----:|---------------------:|-----------------:|--------------------------:|--------------------------:|
| Random | < 1% | 0.24% | 31.1% | 7.6 | 30 | 62 |
| Casual | ~5% | 5.08% | 3.0% | 2.8 | 68 | 144 |
| Skilled | ~15% | 14.88% | 5.5% | 3.8 | 95 | 141 |
| Expert | ~20% | 19.16% | 21.8% | 8.1 | 90 | 126 |
| Cheater | — | 12.12% | 71.4% | 17.6 | 79 | 117 |

**Seed spread.** On other seed sets the same code gives Skilled 13.96% and Expert 17.6% (`ALT-0` to `ALT-2499`), and Skilled 15.0% and Expert 15.7% in the generated tables below ("havoc" seeds, 1,000 nights). Pooled, Skilled is about 14.5% and Expert about 18%: the Expert's lead is real but only 2–4 points, and smaller than the `PACE` run alone suggests.

Settings: Bump 60/10/10/10/10, caught at 0.15% per point of Heat above 20 (costs the table's winnings, bounty, comps and a 10% fine), Act 3 rope 35%, cash rewards 2–6× the minimum. Skilled skips cheats over 5% catch risk, the Expert accepts up to 12%.

**How we got here.** The first P1 numbers (Random 0.44%, Casual 5.68%, Skilled 14.32%, Expert 25.8%) rested on a Bump with four equal destinations, which rescued about half of all lost even-money bets, and on no catch risk.

| Step | Random | Casual | Skilled | Expert | Notes |
|------|-------:|-------:|--------:|-------:|-------|
| First P1 | 0.44% | 5.68% | 14.32% | 25.8% | Equal-odds Bump, no catch |
| Bump 50/15/15/10/10, caught at 0.25%/pt | 0.40% | 4.04% | 12.56% | 14.68% | Bump alone took Expert to about 20% |
| + caught costs winnings, bounty, comps, 10% fine; Bump 60/10 | 0.20% | 3.56% | 11.60% | 13.00% | A reckless Expert still led a careful one by 1–2 points; a 20% fine or a louder Bump didn't change that |
| + Act 3 rope 35%, cash 2–6× | 0.24% | 4.92% | 14.72% | 16.96% | Cash rewards and ropes were the strongest levers |
| + caught at 0.15%/pt, Expert accepts 12% risk | 0.24% | 5.08% | 14.88% | 19.16% | Softer catch only helps the risk-taker |
| + counting (4-deck pit, one more hand, Count Book, real spread) and croupier bias | 0.48% | 5.6% | 15.84% | 20.56% | See [Expert edges](#expert-edges-card-counting-and-croupier-bias); pooled, the Expert still leads by about 3 points |
| + sector bet (3 minimums a pocket) | 0.4% | 5.6% | 15.84% | 26.04% | Pooled lead about 9 points |

**Economy levers, one at a time** (1,500 nights, about ±1 point of noise; percentage points against the step-three row above):

| Lever | Casual | Skilled | Expert |
|-------|-------:|--------:|-------:|
| Cash rewards 3–6× (from 2–5×) | +0.9 | +4.4 | +3.8 |
| Act 3 rope 30% (from 40%) | +1.3 | +3.6 | +3.3 |
| Half seat fee | +1.1 | +3.1 | +3.6 |
| Cash chance 18% (from 13%) | +0.5 | +2.5 | +2.9 |
| Act 2 rope 6% (from 8%) | +1.3 | +1.4 | +2.5 |
| Start bankroll $12.5k / bounties 5× | +0.5 to +1.1 | +1.3 to +1.5 | +1.9 to +2.3 |
| Vig 15%, no caught fine, fewer harsh quirks | ~0 | ~0 | ~0 to +1 |
| Lower comp thresholds / richer reward odds | −0.3 to −0.5 | −1.6 to −2.3 | −0.8 to −1.6 |

Every lever lifts Skilled and Expert by about the same amount, so the economy can't widen the gap between them. Bigger bets don't help the Expert either: off cheats every bet has a house edge, so an Expert at 8–10% bets crashes more (24.7% of nights under $5k at 10%) and wins less (16.0%).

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

## Expert edges: card counting and croupier bias

Two edges only a careful player uses, added after P1 to widen the gap between Skilled and Expert ([04](04-blackjack.md#card-counting), [05](05-roulette.md#croupier-bias)):

- **Card counting.** Run blackjack deals from a 4-deck pit shoe cut at 85% (was 6 decks at 75%). **One more hand** lets you stay past a session's hands, up to 12, for +2 Heat each. The **Count Book** (uncommon aid) shows the count at the table and the pit's count on the map. The sim's Expert now actually spreads its bets in runs (1–8 units of 2% of bankroll; before, run sizing flattened its spread to 5%). It counts only the cards it has seen unless it owns the Count Book. It stays on at a true count of +2 and, with the book, picks blackjack tables by the pit count.
- **Croupier bias.** Each regular run roulette table favors a hidden stretch of 5 pockets (+10 weight each, so twice as often). The board starts with the croupier's last 36 spins, drawn in wheel order. The Expert reads it with a Bayesian estimate (`readCroupier`).
- **Sector bet.** A racetrack bet on a number and its two wheel neighbors either side, with its own limit (3 minimums a pocket). The Expert bets its read as a sector bet, ranking bets by what they can win at their limit.

What each is worth on its own:

| Edge | Measure | Result |
|------|---------|--------|
| Counting, run pit shoe | Expert edge per $ wagered (generated table below) | +1.05%; +1.53% sitting down only at +1. Basic strategy loses 0.43% (0.63% at 6 decks) |
| Croupier read, 30-spin board (the game shows 36) | Expert per spin, straight-ups at the 1-minimum limit | First pick in the true sector about 80% of the time; wins 18% of money wagered, about 1.4 table minimums a spin |
| Croupier read by strength (30-spin board) | Win per $ on its inside bets | +6 weight: 3%; +10: 18%; +15: 43% |

Whole nights, 2,500 per bot, no unlocks:

| Bot | `PACE` | `ALT` | "havoc" (generated, 1,000) | Pooled |
|-----|-------:|------:|---------------------------:|-------:|
| Random | 0.48% | 0.44% | 0.5% | ~0.5% |
| Casual | 5.6% | 5.28% | 4.6% | ~5.2% |
| Skilled | 15.84% | 15.76% | 16.4% | ~16% |
| Expert | 20.56% | 18.72% | 17.8% | ~19% |
| Expert without the read or the spread | 17.84% | 18.48% | — | ~18.2% |
| Cheater | 14.24% | — | 13.6% | ~14% |

**With the sector bet** (3 minimums a pocket unless noted):

| Bot | `PACE` | `ALT` | "havoc" (generated, 1,000) | Pooled |
|-----|-------:|------:|---------------------------:|-------:|
| Random | 0.4% | — | 0.4% | ~0.4% |
| Casual | 5.6% | — | 4.6% | ~5.1% |
| Skilled | 15.84% | 15.76% | 16.4% | ~16% |
| Expert, sector limit 1 minimum a pocket | 24.4% | 24.24% | — | ~24.3% |
| **Expert** | **26.04%** | **25.04%** | **24.8%** | **~25.3%** |
| Expert, sector limit 5 minimums | 26.0% | 25.0% | — | ~25.5% |
| Expert, new ranking but no sector bet | 20.4% | 21.2% | — | ~20.8% |
| Cheater | 19.08% (Back Office 71%) | — | 17.1% | ~18% |

The sector bet is what widens the gap: about +4.5 points for the Expert, nothing for anyone without a read. The limit barely matters (1 minimum a pocket gives about 24%, 3 or 5 about 25.5%), because the Expert sizes by edge and its budget (about 5% of bankroll) binds before the limit. The bet wins because it's five pockets at once: lower variance per dollar than one straight-up, so the same edge supports a bigger stake. The Expert now leads Skilled by about 9 points pooled, and its target is back to 25% (it was 20% after P1's tuning).

**Before the sector bet, the Expert's lead didn't grow.** The edges lift the Expert about 1.5 points over the same bot without them. But Skilled rose about 1.4 points too, on all three seed sets, so the pooled lead stays about 3 points. No single change explains Skilled's rise: removing the bias, the 4-deck shoe or the Count Book each moves it about 1 point, within noise. Part of it is real: the 4-deck shoe makes basic strategy lose less. The Expert also reaches the Back Office less (13% of nights, from 22%), because at a croupier's table it bets straight-ups instead of Bump-protected even money. Adding the protected even-money bet back on top of the read *lowered* it to 19.6% on `PACE`.

**Why the edges stay small.** Both are honest. Hi-Lo counting is worth 1–2% of money wagered, on about a third of a night's rounds. The croupier's edge is large per dollar, but straight-ups are capped at 2% of the table max (one minimum), so it's worth only a few minimums a session. The sector bet (above) is the payoff that made the croupier read count. Counting is still small; a Count Book that pays more on a hot shoe is open in [13](13-open-questions.md).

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
| Run pit shoe: 4 decks, 85% | casual | -5.78% | −$46 | 100% | 8.0 |
| Run pit shoe: 4 decks, 85% | skilled | -0.43% | −$4 | 100% | 8.0 |
| Run pit shoe: 4 decks, 85% | expert | 1.05% | $17 | 100% | 6.3 |
| Run pit shoe, sits down only at +1 (Count Book) | casual | -5.68% | −$45 | 100% | 8.0 |
| Run pit shoe, sits down only at +1 (Count Book) | skilled | -0.55% | −$5 | 100% | 8.0 |
| Run pit shoe, sits down only at +1 (Count Book) | expert | 1.53% | $13 | 27% | 7.4 |

One shoe per act, shared by every blackjack table: 6 decks cut at 75% unless noted (runs now use 4 decks cut at 85%). Other players are dealt 40 cards between visits. Expert counts (Hi-Lo), spreads 1–8 units, leaves at a true count of −1 after hand 4 and, where noted, only sits down at +1 or better. Skipped visits count as $0.

### Roulette: edge per $ wagered (1,000,000 spins)

| Wheel | Bot | Edge | Avg stake (units) |
|---|---|---|---|
| Base wheel | random | 5.84% | 4.36 |
| Base wheel | casual | 5.27% | 1.00 |
| Base wheel | skilled | 5.10% | 1.00 |
| Base wheel | expert | 5.25% | 1.00 |
| Magnet L1 on 17 | random | 5.10% | 4.35 |
| Magnet L1 on 17 | casual | 5.32% | 1.00 |
| Magnet L1 on 17 | skilled | -13.65% | 1.00 |
| Magnet L1 on 17 | expert | -13.72% | 1.00 |
| Magnets L3 on 17 and 20 | random | 6.21% | 4.35 |
| Magnets L3 on 17 and 20 | casual | 5.12% | 1.00 |
| Magnets L3 on 17 and 20 | skilled | -46.83% | 2.00 |
| Magnets L3 on 17 and 20 | expert | -46.52% | 2.00 |
| La Partage | random | 5.73% | 4.36 |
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

### Slot banks: return by setting, meter included (20,000 20-pull sessions each, 3×3, minimum bets)

| Setting | Pays | Meter starts (minimums) | Return | From the meter |
|---|---|---|---|---|
| easy | ×0.97 | 10–60 | 89.2% | 2.7% |
| medium | ×0.93 | 20–70 | 87.5% | 3.9% |
| hard | ×0.87 | 30–80 | 83.3% | 5.0% |

| Bank | Mix (E/M/H) | Blind pick | Meter read | Read lands on Hard |
|---|---|---|---|---|
| table | 5/3/1 | 87.4% | 89.9% | 12% |
| tight | 1/2/6 | 84.4% | 86.6% | 36% |

A meter pays on the jackpot symbol across the middle row (about 1 in 1,000 pulls). The read weighs each setting by how likely the meter is under it, plus the meter's own value; a blind pick sits at the first cabinet.

### In-Between in Carmine's old Back Office format (100,000 games)

| Format | Random | Casual | Skilled | Expert | Optimal (exact) | Bankroll lost (Skilled) |
|---|---|---|---|---|---|---|
| Docs format, Call Between only (W5 L2, 3 passes) | 0.8% | 2.1% | 3.5% | 3.5% | 3.4% | 27.2% |
| With Call Outside (default) | 6.4% | 41.3% | 56.4% | 56.7% | 56.5% | 16.6% |
| Call Outside, W4 L2 | 12.5% | 52.1% | 67.1% | 67.6% | 67.2% | 13.7% |
| Call Outside, W5 L3 | 14.3% | 63.8% | 76.7% | 77.3% | 76.9% | 19.2% |

Carmine dealt this until doc 17; Sal now deals In-Between at the Walk Out (below). Target: about 30% careless, 50%+ careful. Casual never passes and makes whichever call covers more ranks.

### Three Card Poker: chance to beat Carmine (50,000 games; Skilled 10,000)

| Format | Random | Casual (plays every hand) | Skilled (solver folds) | Solver from the start | Bankroll lost (Skilled) |
|---|---|---|---|---|---|
| W3 L2, 3 Folds (default) | 38.1% | 38.2% | 60.5% | 60.7% | 15.0% |
| Carmine not qualifying replays | 12.0% | 12.0% | 28.7% | — | 21.9% |
| W3 L2, 2 Folds | 38.3% | 38.1% | 54.2% | 54.6% | 16.5% |
| W4 L2, 3 Folds | 24.7% | 24.6% | 45.8% | 45.2% | 18.6% |

Target: about 30% careless, 50%+ careful. Skilled folds by a solver over (wins needed, losses left, Folds) on each hand's exact odds; the solver's table assumes Carmine not qualifying is a win, so the replay row is approximate.

### Three Card Poker on the floor (20,000 ten-hand sessions, $100 Ante)

| Bot | Items | Return per Ante | Per $ wagered | Pair Plus on | Folds |
|---|---|---|---|---|---|
| Random | none | -56.7% | -28.3% | 50% | 50% |
| Casual | none | -12.1% | -4.5% | 100% | 30% |
| Skilled | none | -3.5% | -2.1% | 0% | 33% |
| Skilled | Peek | -1.8% | -1.0% | 0% | 28% |
| Skilled | Peek + Card Mechanic | -1.0% | -0.6% | 0% | 26% |
| Skilled | Burn | 5.1% | 3.0% | 0% | 28% |
| Skilled | Fat Pairs | 6.0% | 2.2% | 100% | 33% |
| Skilled | Stripped Deck | -0.5% | -0.3% | 0% | 28% |
| Skilled | The Low Bar | 2.7% | 1.6% | 0% | 33% |
| Skilled | Triple Crown | 0.8% | 0.3% | 100% | 32% |
| Skilled | Flush Pin | 5.5% | 3.3% | 0% | 33% |
| Skilled | Gilded Ace + Golden King | 4.7% | 2.8% | 0% | 29% |
| Skilled | La Matta Nera | 2.1% | 1.2% | 0% | 31% |

Casual plays Queen-high or better with Pair Plus on every hand. Skilled plays Queen-6-4, bets Pair Plus only when its paytable pays, and spends free Peeks and Burns (on hands below the line). Textbook edges: Ante and Play −3.37% of the Ante, Pair Plus −7.3%.

### Craps (20,000 shooter turns, $100 minimum)

| Bot | Items | Return per $ wagered | Net per session (minimums) | Rolls | Ahead | Heat |
|---|---|---|---|---|---|---|
| Random | none | -5.00% | -0.88 | 11.6 | 37% | 0.00 |
| Casual | none | -4.39% | -0.67 | 11.6 | 35% | 0.00 |
| Skilled | none | -0.91% | -0.03 | 11.6 | 33% | 0.00 |
| Expert | none | -1.16% | -0.04 | 11.7 | 32% | 0.00 |
| Skilled | Shaved Die | 2.03% | 0.20 | 11.6 | 40% | 0.39 |
| Expert | Shaved Die | 2.41% | 0.24 | 11.6 | 40% | 0.39 |
| Skilled | Shaved Die level 3 | 11.03% | 1.11 | 11.6 | 45% | 0.51 |
| Expert | Shaved Die level 3 | 11.09% | 1.11 | 11.6 | 45% | 0.51 |
| Skilled | Shaved Die + Matched Pair | 8.57% | 0.86 | 11.7 | 44% | 0.47 |
| Expert | Shaved Die + Matched Pair | 8.07% | 0.81 | 11.7 | 43% | 0.46 |
| Skilled | Golden Pip | 3.68% | 0.13 | 11.7 | 43% | 0.00 |
| Expert | Golden Pip | 3.22% | 0.11 | 11.6 | 42% | 0.00 |
| Skilled | Shaved Die + Golden Pip | 5.46% | 0.55 | 11.7 | 43% | 0.39 |
| Expert | Shaved Die + Golden Pip | 4.90% | 0.49 | 11.6 | 43% | 0.39 |
| Skilled | Boxcars | -1.57% | -0.06 | 11.6 | 32% | 0.00 |
| Expert | Boxcars | -1.39% | -0.05 | 11.6 | 32% | 0.00 |
| Skilled | Snake Charmer | 1.86% | 0.28 | 11.6 | 42% | 0.00 |
| Expert | Snake Charmer | 1.82% | 0.28 | 11.7 | 42% | 0.00 |
| Skilled | Shaved + Matched + Snake Charmer | 8.40% | 0.84 | 11.6 | 43% | 0.47 |
| Expert | Shaved + Matched + Snake Charmer | 9.57% | 0.96 | 11.7 | 44% | 0.47 |
| Skilled | Yo-Leven | 4.78% | 0.56 | 11.7 | 42% | 0.00 |
| Expert | Yo-Leven | 4.97% | 0.58 | 11.7 | 42% | 0.00 |
| Skilled | Big Six, Big Eight | 5.84% | 0.38 | 11.6 | 47% | 0.00 |
| Expert | Big Six, Big Eight | 5.89% | 0.39 | 11.6 | 48% | 0.00 |
| Skilled | Hard Times | 7.38% | 0.89 | 11.7 | 44% | 0.00 |
| Expert | Hard Times | 7.67% | 0.93 | 11.7 | 45% | 0.00 |
| Skilled | Shaved Die + Hard Times | 7.83% | 1.21 | 11.7 | 46% | 0.39 |
| Expert | Shaved Die + Hard Times | 6.76% | 1.04 | 11.6 | 45% | 0.39 |
| Skilled | Full Odds | -0.90% | -0.03 | 11.7 | 33% | 0.00 |
| Expert | Full Odds | -0.67% | -0.02 | 11.6 | 33% | 0.00 |
| Skilled | Hot Shooter | 5.11% | 0.18 | 11.6 | 37% | 0.00 |
| Expert | Hot Shooter | 5.31% | 0.19 | 11.6 | 37% | 0.00 |
| Skilled | Hot Shooter + Full Odds | 5.47% | 0.19 | 11.6 | 37% | 0.00 |
| Expert | Hot Shooter + Full Odds | 5.74% | 0.20 | 11.7 | 37% | 0.00 |
| Skilled | Shooter's Cut | 8.75% | 0.31 | 11.7 | 48% | 0.00 |
| Expert | Shooter's Cut | 7.83% | 0.28 | 11.6 | 48% | 0.00 |
| Skilled | The Wrong Way | 0.61% | 0.02 | 11.7 | 45% | 0.00 |
| Expert | The Wrong Way | 0.57% | 0.02 | 11.7 | 45% | 0.00 |
| Skilled | Cold Dice | -0.99% | -0.04 | 11.7 | 33% | 0.00 |
| Expert | Cold Dice | -0.70% | -0.02 | 11.6 | 33% | 0.00 |
| Skilled | Wrong Way + Cold Dice | 9.91% | 0.35 | 11.7 | 67% | 0.00 |
| Expert | Wrong Way + Cold Dice | 10.65% | 0.38 | 11.6 | 67% | 0.00 |
| Skilled | Dice Control | -1.69% | -0.06 | 11.6 | 32% | 0.00 |
| Expert | Dice Control | 1.13% | 0.04 | 11.7 | 34% | 0.00 |
| Skilled | Sticky Die | 20.60% | 0.73 | 13.7 | 47% | 0.00 |
| Expert | Sticky Die | 21.36% | 0.76 | 13.7 | 48% | 0.00 |

Casual bets the Pass Line and the Field. Skilled bets the Pass Line with full Odds plus any spot items make positive; Expert also throws Dice Control. Textbook edges: Pass 1.41%, Don't Pass 1.36%, Field 5.56%, Place 6/8 1.52%, Hard 6/8 9.09%, Hard 4/10 11.1%, Any 7 16.7%; Odds 0.

### Sette e Mezzo at Gaetano's table (50,000 eight-hand sessions, no items)

| Rules | Random | Casual (stands on 6) | Skilled (stands on 5) | Expert (Peeks every hand) |
|---|---|---|---|---|
| Default: ties push, naturals 3 to 1 | -25.6% · 29% | -3.7% · 37% | 0.9% · 42% | 4.6% · 46% |
| Naturals 2 to 1 | -30.2% · 26% | -7.1% · 34% | -2.8% · 39% | 1.0% · 43% |
| Traditional: ties to Gaetano, naturals 2 to 1 | -34.2% · 24% | -15.5% · 25% | -13.1% · 27% | -7.8% · 32% |

Each cell: return per $ wagered · share of sessions finished ahead (what beats Gaetano). Boss blackjack, for comparison, finishes ahead about 45% of the time with basic strategy.

### Walk Out: chance to get out, by mood (100,000 attempts)

| Mood | Format | Sal's Passes | Random | Casual | Skilled | Expert | Solver | Skilled with a Peek |
|---|---|---|---|---|---|---|---|---|
| Annoyed | W3 L2 | 2 | 23.0% | 64.3% | 74.9% | 75.2% | 74.9% | 86.6% |
| Sore | W5 L2 | 2 | 6.3% | 41.4% | 52.6% | 52.6% | 52.3% | 65.3% |
| Furious | W4 L1 | 2 | 3.8% | 23.5% | 33.4% | 33.4% | 33.2% | 47.4% |
| Calls upstairs | W5 L1 | 1 | 1.6% | 16.4% | 20.6% | 20.9% | 20.6% | 31.7% |
| Calls Gaetano | W6 L1 | 0 | 0.7% | 11.3% | 11.3% | 11.5% | 11.4% | 18.0% |

Sal deals In-Between with Call Outside. Random calls at random; Casual never passes and takes the call that covers more ranks; Skilled plays the solver's best move on fresh-deck odds; Expert uses the cards left in Sal's deck (what the Count Book shows). Before the In-Between Walk Out (doc 17), Skilled got out 72% / 54% / 35% / 21% / 13% by mood.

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

### Whole nights by bot style (Starter house, first-boot item pool, 1,000 nights each)

| Bot | Won | Scrammed | Dawn win | Dawn short | Collected | Rope refused | Busted | Cut Off | Net worth p10 | Median | p90 | Rounds |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| random | 0.1% | 0% | 0% | 0% | 0% | 95% | 4% | 0% | −$5,694 | −$1,334 | $2,030 | 38 |
| casual | 7.0% | 1% | 6% | 7% | 0% | 66% | 20% | 1% | −$5,321 | $6,972 | $187,604 | 88 |
| skilled | 24.0% | 20% | 4% | 9% | 0% | 49% | 11% | 6% | $167 | $47,952 | $313,963 | 114 |
| bold | 23.7% | 21% | 2% | 6% | 0% | 54% | 9% | 8% | −$916 | $40,911 | $367,163 | 106 |
| expert | 28.2% | 26% | 2% | 7% | 1% | 44% | 11% | 9% | −$769 | $57,404 | $345,702 | 109 |
| cheater | 22.9% | 21% | 2% | 8% | 0% | 49% | 12% | 8% | −$968 | $42,172 | $354,232 | 101 |
| skilled (all unlocked) | 21.1% | 17% | 4% | 11% | 0% | 52% | 10% | 5% | −$350 | $39,212 | $299,055 | 112 |
| expert (all unlocked) | 24.1% | 23% | 2% | 9% | 0% | 49% | 10% | 8% | −$311 | $59,757 | $364,175 | 110 |

Won is Scrammed plus Dawn win. Skilled wins 240× as often as Random.

Styles (tools/sim/run-bot.js): random picks everything at random and scrams half the times it can; casual plays Casual bots at flat minimums, wanders the map and never scrams; skilled plays Skilled bots at about 5% of bankroll, prefers friendly tables, scores rewards and Walk Out games, and scrams whenever it can; bold is skilled at about 15%; expert counts cards at blackjack (spreading 1–8 units of 2% of bankroll, staying on a hot shoe, routing by the pit count with the Count Book) and reads croupiers' habits from the roulette board. The ropes are 8% (Act 2) and 40% (Act 3) of the house price.

Every line but the last two draws rewards, shop stock and drinks from the first-boot pool: feat-locked content stays out, as on a new profile. The "all unlocked" lines put it all back, as a ceiling once every feat is earned. No line uses the Black Book.

### Whole nights: Clout, feats and Respect (fresh profile every night)

| Bot | Clout per night | Per win | Per loss | Feats done | Feats kept | Nights that unlock an item | Respect per night |
|---|---|---|---|---|---|---|---|
| random | 51 | 288 | 51 | 2.06 | 1.92 | 92% | -0.1 |
| casual | 102 | 452 | 75 | 1.97 | 1.61 | 79% | 2.3 |
| skilled | 154 | 342 | 94 | 2.29 | 1.89 | 84% | 3.2 |
| bold | 147 | 330 | 91 | 2.83 | 2.12 | 87% | 1.7 |
| expert | 161 | 328 | 96 | 2.72 | 2.05 | 87% | 2.3 |
| cheater | 152 | 335 | 97 | 2.83 | 2.10 | 88% | 1.3 |

Every night starts from a new profile, so any feat counts as new. A night keeps at most 3 new feats (winning endings first). The goal in [09](09-meta-progression.md): each of the first 10 nights opens something.

### Whole nights: how far they got

| Bot | Ended in Act 1 | Act 2 | Act 3 | Mean act | High Water milestones per win |
|---|---|---|---|---|---|
| random | 95% | 5% | 0% | 1.06 | 0.0 |
| casual | 44% | 40% | 16% | 1.72 | 0.7 |
| skilled | 23% | 40% | 37% | 2.15 | 0.1 |
| bold | 28% | 46% | 26% | 1.98 | 0.2 |
| expert | 24% | 42% | 35% | 2.11 | 0.1 |
| cheater | 25% | 45% | 30% | 2.04 | 0.2 |
| skilled (all unlocked) | 24% | 40% | 36% | 2.12 | 0.0 |
| expert (all unlocked) | 23% | 44% | 33% | 2.10 | 0.1 |

### Whole nights: where the money comes from (mean per night)

| Bot | Table play | Cash rewards | Bounties | Seat fees | Vig |
|---|---|---|---|---|---|
| random | −$9,618 | $1,557 | $556 | −$1,900 | −$10 |
| casual | $38,479 | $18,443 | $7,212 | −$14,487 | −$161 |
| skilled | $74,654 | $44,624 | $12,580 | −$21,008 | −$240 |
| bold | $99,772 | $37,346 | $10,224 | −$16,685 | −$160 |
| expert | $107,819 | $39,687 | $11,190 | −$19,213 | −$196 |
| cheater | $125,634 | $37,288 | $9,874 | −$17,934 | −$197 |
| skilled (all unlocked) | $62,400 | $43,149 | $12,611 | −$21,380 | −$231 |
| expert (all unlocked) | $109,047 | $39,739 | $10,980 | −$19,771 | −$180 |

### Whole nights: Skilled table results by act and game

| Act | Game | Sessions per night | Net per night | Return on action |
|---|---|---|---|---|
| Act 1 | Blackjack | 1.28 | $266 | 5.7% |
| Act 2 | Blackjack | 0.91 | $4,089 | 21.7% |
| Act 3 | Blackjack | 0.34 | $4,438 | 21.2% |
| Act 1 | Blackjack (boss) | 1.00 | $1,091 | 8.7% |
| Act 1 | Craps | 1.01 | $98 | 7.5% |
| Act 2 | Craps | 0.65 | $2,084 | 26.1% |
| Act 3 | Craps | 0.25 | $3,531 | 45.4% |
| Act 1 | Three Card Poker | 1.09 | $555 | 7.5% |
| Act 2 | Three Card Poker | 0.71 | $8,366 | 24.8% |
| Act 3 | Three Card Poker | 0.28 | $11,438 | 27.2% |
| Act 1 | Roulette | 1.29 | $1,070 | 25.7% |
| Act 2 | Roulette | 0.90 | $7,710 | 47.8% |
| Act 3 | Roulette | 0.33 | $7,291 | 42.7% |
| Act 2 | Roulette (boss) | 0.67 | $10,721 | 19.7% |
| Act 3 | Sette e Mezzo (boss) | 0.13 | $6,112 | 24.6% |
| Act 1 | Slots | 1.23 | $127 | 11.6% |
| Act 2 | Slots | 1.10 | $2,102 | 23.2% |
| Act 3 | Slots | 0.46 | $3,566 | 38.0% |

Return on action is net over everything wagered, items included.

### Whole nights: with and without rewards (500 nights each)

| Bot | Rewards | Items at the end | Table net per $ wagered | Won |
|---|---|---|---|---|
| casual | Taken | 8.5 | 15.5% | 6.6% |
| casual | Skipped | 0.6 | -4.1% | 0.2% |
| skilled | Taken | 9.8 | 22.6% | 24.4% |
| skilled | Skipped | 0.9 | 3.9% | 0.6% |

Skipped: the bot passes on every reward and takes Introductions as its Offer, so it plays the bare casino plus its Offer.

### Whole nights by house (first-boot item pool, 800 nights each)

| House | Price | Start | Stakes | Rope 2 | Rope 3 | Rope 4 | Casual | Skilled | Expert | Skilled mean act | Skilled refused at a rope |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1. The Starter Home | $250,000 | $10,000 | ×1 | $20,000 | $100,000 | — | 5.4% | 24.1% | 29.3% | 2.12 | 54% |
| 2. The Colonial | $500,000 | $15,000 | ×1.5 | $30,000 | $200,000 | — | 2.9% | 15.0% | 20.4% | 1.99 | 64% |
| 3. The Lake House | $750,000 | $17,500 | ×2 | $35,000 | $300,000 | — | 2.9% | 11.1% | 18.4% | 2.02 | 67% |
| 4. The Estate | $1,000,000 | $15,000 | ×2.5 | $30,000 | $400,000 | $500,000 | 2.5% | 13.5% | 16.9% | 2.14 | 65% |

A player who opens a higher house has won the one below and usually holds Black Book nodes; the bots buy none, so these are floors. The Estate's night has a fourth act, the Penthouse.

### Tutorial night (seed "FRANKIE-12")

| Bot | Ending | Net worth | Rounds |
|---|---|---|---|
| random | scrammed | $5,094 | 27 |
| casual | scrammed | $9,383 | 36 |
| skilled | short | $9,780 | 36 |

At the door, Skilled goes home short rather than take a marker; the others take the marker and walk out.

<!-- sim:end -->
