# 13 — Open Questions

## Decided

| Topic | Decision | Where |
|-------|----------|-------|
| Leaving tables | Seat minimum, then Color Up any time. Seat fee on entry. Hard cap per session | [02](02-run-structure.md) |
| Leaving the casino | Sal's Walk Out: all-or-nothing, fixed format, harder the more you carry. Turn Back is the reverse scram | [02](02-run-structure.md) |
| Milestones | Paid only if you get out, plus two burnout feats for crashing after a big high | [02](02-run-structure.md) |
| Run length | 30–90 minutes, saved after every action | [02](02-run-structure.md), [11](11-tech-architecture.md) |
| Map | Fixed per act; each node leads to 1–3 next options | [02](02-run-structure.md) |
| Carryover | None besides meta progress. Each run is a fresh sucker | [02](02-run-structure.md) |
| Heat 100 | The Back Office with Carmine (mob boss early, devil later). In-Between; each lost call costs cash; losing costs one Cheat item of your choice or a marker for 25% of your entry bankroll (was every Cheat item). Never ends the run | [02](02-run-structure.md), [07](07-more-games.md) |
| In-Between calls (M0 sim) | Call Between or Call Outside; a card matching either post loses. Keeps the W5 L2 format playable (about 41% careless, 57% optimal) | [07](07-more-games.md), [15](15-balance-report.md) |
| Slots tuning (M0 sim) | Pays raised about 3× for 88–90% RTP on 3×3; Scatters count on the first three reels; Nudge starts at 1 charge | [06](06-slots.md), [15](15-balance-report.md) |
| Card counting | One pit shoe per act shared by every blackjack table, moved on between visits; the Count Book shows the pit count on the map | [04](04-blackjack.md) |
| Walk Out rounds | Sal's rules: ties go to the player, green pockets replay unless covered, any slot win counts. Unrigged rounds are about 50% | [02](02-run-structure.md) |
| Walk Out format | Win W before losing L, player picks the game, odds on screen. First version as written | [02](02-run-structure.md) |
| Rope loans | Skip their first vig. Before this, any rope loan over $8k passed the $10k credit line once vig was added, so Collection followed automatically (14% of sim nights; 1% after) | [02](02-run-structure.md), [03](03-economy.md) |
| Wilds | Wild Card (now rare) and the Loose wilds quirk add their Wild to the middle reel only. A Wild on every reel took a machine from 89% to about 150%, which was most of the late slots surplus, not stacked Mults | [06](06-slots.md), [08](08-run-items.md), [15](15-balance-report.md) |
| Act 2–3 tuning (first round) | Sal's Pen +0.1 Mult plus one mood calmer at the Walk Out (was +0.25 Mult), Diamond Cufflinks ×1.25 (was ×1.5), Act 3 rope 40% (was 50%). Skilled wins about the same, more nights reach Act 3 | [02](02-run-structure.md), [08](08-run-items.md), [15](15-balance-report.md) |
| Walk Out take-home | Past the Annoyed band, the player picks how much to carry out; Sal's mood follows it. The rest stays behind only on success, with the milestones above it. Bands include their top | [02](02-run-structure.md) |
| Corruption | Winner +6, any loser +1 | [10](10-gaetano-and-story.md) |
| House Key | Kept; rarer at higher tiers | [08](08-run-items.md) |
| Tutorial | Frankie, $40k trailer, one 6-row act | [02](02-run-structure.md) |
| Stan's reveal | Folded tag: S.TAN, then S.TANO at stage 3, full name at stage 5 | [10](10-gaetano-and-story.md) |
| Secret ending | Loops for now; gets a unique payoff later | [10](10-gaetano-and-story.md) |
| Sim | Four bot skill levels; Skilled must clearly beat Random | [11](11-tech-architecture.md) |
| Bet sizing UI | Free chip stacking plus presets (min, 2×, 5×, 10%, 25%, all in); presets favored on mobile | — |
| Slots grid | Start 3×3, grow to 8×5. 3-in-a-row always pays; 8 is the big one | [06](06-slots.md) |
| Shoe Cards to the dealer | Keep, with Loyal available from the start | [04](04-blackjack.md) |
| Strategy hints | Full in the tutorial, blunder warnings only after | [04](04-blackjack.md) |
| Flat cash bonuses | Sized from the table minimum, not a fixed dollar amount, and paid once per round. Lucky Penny is a quarter of the minimum: about +10 points of return at minimum bets in every game, +2 at 5× the minimum | [08](08-run-items.md), [15](15-balance-report.md) |
| Starting content | About a third unlocked; enhancements mostly locked; early runs feel like a real casino | [09](09-meta-progression.md) |
| Archetypes | MVP ships 3 | [12](12-roadmap.md) |
| Black Book vs. feats | Feats open content, tree opens options and small power | [09](09-meta-progression.md) |
| Story | Gaetano is an impostor devil taking over the Havoc; each winner corrupts it further. The real San Gaetano (Stan) runs the Bar | [10](10-gaetano-and-story.md) |
| Former players | Show up at the Bar, slots and encounters with lines that match their ending | [10](10-gaetano-and-story.md) |
| Repeat Offenders | Special, hand-written, occasional. Post-MVP. The tutorial sucker is the first | [10](10-gaetano-and-story.md) |
| Art | Flat retro. Late-90s PC casino layout. Teal and purple to hell across corruption stages. MVP art minimal and swappable | [01](01-vision.md), [11](11-tech-architecture.md) |
| Beating a boss | Finish the boss session with the rounds' net above $0 (seat fee excluded). A loss means no boss charm; the rope still decides whether the night goes on | [02](02-run-structure.md) |
| Zero Tolerance | 0 and 00 return outside bets instead of paying them, so a Red + Black hedge has no edge | [05](05-roulette.md#rounds-bets-and-triggers) |
| Name | "Havoc Casino" stays as the working title | — |
| Active cheats (P1) | Peek +5, Sleight of Hand +15 (once a round), Kick the Machine +8 (repeatable), Bump +18 (once a session; stays 60%, ±1 and ±2 pockets 10% each). Each paid cheat can get you caught: 0.25% per point of Heat above 20. Not in the tutorial or Free Play; Mirror Shades only allows a cheat whose full cost fits under 74 | [03](03-economy.md#cheating-at-the-table) |
| Session lengths (P1) | Blackjack 3/6/12, roulette 3/5/12, slots 5/10/30, bosses 8/8/10 (seat/base/cap). Target night 35–50 minutes | [02](02-run-structure.md#table-sessions) |
| Comps and cash rewards (P1) | Bronze 5×, Silver 15×, Gold 35× the minimum; cash rewards 2–6× the minimum at 13% per roll; Act 3 rope 35% of the house price | [03](03-economy.md) |
| Win rate targets (P1) | No unlocks: Random under 1%, Casual about 5%, Skilled about 15%, Expert about 25% | [11](11-tech-architecture.md), [15](15-balance-report.md) |

## Still open

### M2 and M3 leftovers

- **Favors** aren't built.
- **Archetypes.** The run uses The Regular only; the Ex-Dealer and Nonna Rosa need their run hooks.
- **Walk Out slots.** Nudge and Hold work at the exit (one session's charges per attempt), with Nudge capped at 1 per attempt for now. A nudge lifts an exit pull from about 44% to 77% on 3×3 and from 25% to 65% on wider grids; uncapped, a Lever Arm build (3+ nudges) got out of Annoyed or Sore almost every time. Playtests should say whether the cap can rise, or whether a nudged win should replay instead. Without controls, wider grids still exit worse than 3×3.
- **Sette e Mezzo** isn't built, so Act 2's Valentina plays roulette and Gaetano's dawn table is blackjack.

### Story

- **Secret ending, long term.** What unique payoff does a Restoration get beyond the loop?
- **Carmine's name.** Placeholder; rename freely.

### Balance (sim will answer)

M0 answered the per-game questions ([15](15-balance-report.md)). Still open:

- **Extra Reel rarity.** 5×3 returns about 98% before charms; check it again once multiplier items exist.
- In-Between: whether 15% per lost call is the right sting (Skilled loses about 17% of bankroll on average).
- **The Back Office in real runs.** Each paid cheat can get you caught (0.25% per point of Heat above 20). Caught, you lose the table's winnings, its bounty and comps, plus a 10% fine, then go to the Back Office. Careful bots (skip cheats over 5% risk) reach it on about 5% (Skilled) to 15% (Expert) of nights. An Expert that ignores the risk is still slightly ahead (about 1–2 points): a bigger fine (20%) or doubling Bump's catch chance didn't close the gap, because the gain is Bump on big even-money bets. The Cheater, which cheats to Heat 99, wins about 10% and is clearly punished.
- **Bump's value.** With 60/10/10/10/10 odds a lost even-money bet is rescued 20% of the time, so a spin with a Bump in hand wins about 58%. 50/15/15/10/10 (30%) left a reckless Expert 2.3 points ahead of a careful one; 60/10 halves that. Still once per session. If it's still too strong, limit it to once or twice per act instead.
- **Kick at high stakes.** Kicks are repeatable, so a player with Heat to spare can kick a big pull until it pays. Heat (8 a kick, 4 with Pit Pass) and the Back Office are the only limits.
- **Playtime.** The 35–50 minute target is estimated from simulated round counts, not timed with players (see [15](15-balance-report.md)). Time a few real nights.
- Corruption thresholds against real play patterns.
- **Ropes.** M3 set them at 8% of the house price into Act 2 and 50% into Act 3; the Act 2–3 tuning pass moved the second back to 40%. 30% of Skilled nights end refused at the first rope and 36% at the second ($100k on the Starter Home; it was 41% at $125k). Revisit the Act 3 rope after the slots multiplier fix, since slot returns are what carry bankrolls to it.
- **Win rates after P1 (below target).** Random 0.40%, Casual 4.04%, Skilled 12.56%, Expert 14.68% against targets of under 1%, 5%, 15% and 25%. The weaker Bump took most of the Expert's lead. Before retuning, decide whether the 25% Expert target assumed Bump-driven cheating. Casual's wins still come almost entirely from beating Gaetano at dawn.
- **Slots maximum.** M2 caps slots at the row's table maximum (200× the slots minimum). The older plan was 20× the slots minimum.
- **Round-level triggers.** Proposed: a round's result is its base net, every item names a scope (per bet, round or session), refunds can't make a round profitable, and opposing even-money bets cancel for comps. Fixes hedged-layout exploits with Rabbit's Foot, Cheap Cigar and others. Built at roulette so far: Zero Tolerance, generic payout bonuses on the spin's net, and the refund cap (Rabbit's Foot, Whiskey Sour, Copper Pocket, Rubber Chip). Cheap Cigar, Lucky Charm Pocket and comps are still open. Needs an Optimizer bot to confirm. See [05](05-roulette.md#rounds-bets-and-triggers).
- **Leaving early.** Free play lets you leave a table before the minimum number of rounds. The run keeps the minimum (Color Up after hand 3).
