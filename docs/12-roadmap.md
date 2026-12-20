# 12 — Roadmap

Each milestone ends with something playable. M0–M4 together make the **MVP**. Every design doc opens with a **Scope** box listing its MVP and later parts; [14](14-expansion-points.md) covers how each system grows.

## MVP scope

| In | Out (later) |
|----|-------------|
| Blackjack, roulette, slots (3×3, growing to 5×3), and Three Card Poker since doc 17 | Craps, other games |
| Tier 1 house ($250k), 3 acts | Tiers 2–4, Act 4, Terms, challenges |
| 3 archetypes: The Regular, The Ex-Dealer, Nonna Rosa | The Physicist next, then the other 8 |
| Tutorial night with Frankie | Repeat Offenders |
| Sal's Walk Out, the Back Office (In-Between, Carmine as mob boss) | Alternate bosses, Carmine's devil form |
| Gaetano at dawn (Sette e Mezzo) | |
| Stan's Bar, Gift Shop, Booth, Cage, High Roller tables, ~15 encounters | Pawn Shop, Wedding Chapel, Rooftop, Lounge |
| ~40 charms, ~15 rig items per game, 8 drinks, 3 favors | Full content targets (backlog table in [14](14-expansion-points.md)) |
| Feats, collection screen, first ~30 Black Book nodes, Clout, Respect counter | Full tree, Deeds, stamps, Family branch, Made items |
| Corruption stages 0 and 1 with placeholder art | Stages 2–5, secret ending |
| Former players (simple lines) | Former players with trades and tips |
| Save after every action | Save export, daily run |
| Placeholder art: SVG cards/chips/tables plus a few generated backdrops and portraits | Final art for every corruption stage |

## M0 — Engines and simulator

- Repo setup: Vite, Vitest, folder layout from [11](11-tech-architecture.md)
- Seeded RNG with streams
- Payout pipeline and hook bus
- Blackjack, roulette and slots engines (no UI), with tests. Slots engine handles any grid size
- In-Between engine
- Sim tool: base edge/RTP of each game matches known values; Walk Out and In-Between odds
- Bot policies at four skill levels (Random, Casual, Skilled, Expert)

**Done when:** the sim reports ~0.6% blackjack edge, 5.26% American roulette edge, a stable 3×3 slots RTP, and Walk Out success rates close to the table in [02](02-run-structure.md).

**Status: done.** Results and the balance changes they caused are in [15](15-balance-report.md): slots pays raised about 3×, Call Outside added to In-Between, Nudge cut to 1 charge. Whole-run win rates per bot wait for the run layer in M2.

## M1 — Playable tables

- Blackjack, roulette and slots screens in the late-90s layout, with placeholder art from the asset manifest
- Theme variables for stage 0
- A "free play" mode to sit at any table with a set bankroll
- First 10 items per game wired through hooks
- Blunder warnings and the Strategy Card

**Done when:** each game is fun for 10 minutes on its own.

**Status: built, waiting on playtests.** Free play (title screen, or Night → Free Play) seats you at any table with a bankroll, table minimum and items you choose, and saves after every action. Each game has 10 items wired through hooks, plus three any-game charms; the table screens show which items fired on each win or refund. Blackjack has blunder warnings (Options menu) and the Strategy Card. Whether each game holds up for 10 minutes needs people at the tables.

## M2 — One act

- Map generation for Act 1 (fixed map, 1–3 choices per node)
- Node types: tables, Stan's Bar, Gift Shop, Encounter (5 events), Gaetano's Booth
- Bankroll, minimums, seat fees, session caps, comps, rewards, markers, Heat
- The Back Office at Heat 100
- Sal the Pit Boss (Act 1 boss)
- Sal's Walk Out, tested with a temporarily low house price
- Save after every action, resume on reload
- Run start (Shrine, generated sucker, Gaetano's Offer) and run end screens

**Done when:** a full Act 1 run takes ~20 minutes and feels like a roguelite.

**Status: built, waiting on playtests.** **Night → New Night** starts a run: Shrine (house and seed), Gaetano's Offer, then a 10-row Act 1 map with tables, High Rollers, Encounters, the Bar, Gift Shop and Booth, and Sal at the top. Tables have quirks, bounties, seat fees, session caps and comps; Heat builds to the Back Office; Sal's Walk Out and Turn Back work from any map node. The run saves after every action, mid-hand included. Bots play about 80 rounds a night ([15](15-balance-report.md)), which should land near 20 minutes for a person.

Simplified or left out:

- No Cage and no Favors.
- The Regular is the only archetype in runs.
- 7 encounters (the plan said 5) plus the Security Sweep.
- Walk Out slots collect on their own (no nudges). Since doc 17, Sal deals In-Between instead.
- Past the rope the night ends on an "Act 1 cleared" screen; vig and Collection wait for Act 2.
- Free play still lets you leave before the seat minimum.
- The Test House ($20k) on the Shrine was for testing the Walk Out. M3 removed it.

## M3 — Full run and tutorial

- Acts 2 and 3, Velvet Ropes, Countess Valentina, Gaetano's table at dawn
- ~40 charms, ~15 rig items per game, ~15 encounters
- High Water milestones and burnout feats
- Tutorial night (Frankie)

**Done when:** tier 1 is winnable, the sim win-rate targets are close, and the Skilled bot clearly outperforms Random (see [11](11-tech-architecture.md)).

**Status: built, waiting on playtests.** A night now runs 8 PM to 5 AM across three acts: the Main Floor (Sal, blackjack), the High Limit Salon (Countess Valentina, roulette) and the Back Room (Gaetano's table at dawn). Ropes stand between acts, markers take 25% vig at each act start, and Carmine comes to collect when they pass the credit line. The Cage holds a safe deposit box. High Water milestones are recorded at the peak and kept only on a win; Icarus and Flameout are tracked for M4. Frankie's tutorial is a fixed six-stop night on a $40k trailer.

Sim results, Starter house, no unlocks ([15](15-balance-report.md)):

| Bot | Target | Measured |
|-----|--------|----------|
| Random | under 1% | 0.4% |
| Casual | about 2% | 4.9% |
| Skilled | about 10% | 11.5% |
| Expert | about 15% | 11.9% |

Skilled wins 29× as often as Random and averages 1.83 acts against Random's 1.06.

Simplified or left out:

- 45 charms (26 any-game, 19 game-specific), 15 items per game, 16 encounters plus the Security Sweep and Collection.
- Item slots: 6 charms, and 3 active items (Moves, Chips, Controls, Mults) per game. A full slot asks which item to swap out.
- Favors weren't built (they came in M4).
- Act 2 has no Sette e Mezzo; Valentina plays roulette, and Gaetano played blackjack until M4.
- Feats are recorded on the ending card only. Wax Wings and Ashes arrive with the Black Book in M4.
- The tutorial profile flag (`havoc:profile:v1`) is the only thing saved between nights.

## M4 — Meta layer (MVP complete)

- Profile save, Clout, the Black Book (first ~30 nodes)
- Collection screen and feats
- 2 more archetypes
- Corruption counter, stages 0–1
- Former players at the Bar and slots

**Done when:** each of the first 10 runs opens something new, and the first winner visibly changes the casino.

**Status: built, waiting on playtests.** The profile (`havoc:profile:v2`) now keeps feats, seen items, Clout, the Black Book, Respect, corruption and the last 20 suckers. The M2 and M3 leftovers are in too: Favors at the Booth, and Sette e Mezzo at Gaetano's dawn table.

- **Feats:** 22, and 21 of them add an item or drink to the pools ([09](09-meta-progression.md#feats)). 39 items and 3 drinks start locked.
- **Clout** at the end of each night, itemized on the ending card. Bots earn about 110–120 on a loss, 360–470 on a win.
- **The Black Book:** 28 nodes in four branches, 2,860 Clout in all, plus four keystones that need Deeds.
- **Collection:** every item and drink, locked, unseen or seen, plus feats, past suckers and the record.
- **Corruption** follows your nights (+6 a win; Starter Home losses add nothing). Stage 1 at 6 brings the red accents, the Renovations encounter and Gaetano's first tells.
- **Former players** at the Bar, the next slot machine and the Familiar Face encounter.
- **Favors:** four of the five planned (no Extension).
- **Sette e Mezzo:** Gaetano's dawn game, with Italian cards and a Peek cheat ([07](07-more-games.md)).
- **Italian twins and legendary cards:** Shoe Cards carry into the mazzo at dawn; five legendary cards come from bosses, feats and Introductions ([16](16-italian-cards.md)).

Sim results, Starter house, first-boot pool ([15](15-balance-report.md)): Skilled wins 14% of nights (15% with everything unlocked) and Expert 26% (24%), with cash tables and the feat cap in. The locked items are niche, and bots don't chase them.

**After the first playtests:**

- Feats: at most 3 kept a night, revealed on the ending card; the six that fired on most first nights got harder.
- Cash tables: 30–50% of ordinary tables past row 1 pay a small cash comp instead of an item.
- Corruption: only winners move it at the Starter Home.
- Character scenes for first meetings, Carmine every visit, with a replay toggle.
- Sound effects, synthesized, with an on/off toggle.
- Tiered tables, first pass: harsh-quirk tables pay item picks a tier up and are never cash tables ([02](02-run-structure.md#tiered-tables)).
- Slot banks: nine cabinets a slots table with hidden settings and a progressive meter on each, stepped through with ‹ › ([18](18-slot-banks.md)).
- Planned, not built: shady dealers and harder game variants ([16](16-italian-cards.md)).

Simplified or left out:

- Free Play still offers every item.
- The archetypes are the M3 three; their unlocks are unchanged.
- Respect, stamps and keystones are counted or shown but don't spend yet.
- Bots don't take Favors or buy Black Book nodes.

## M5 — Content expansion

- Tiers 2–4, Deeds, Act 4. **Built:** all four tiers with per-character unlocks, Deeds and the four keystones ([02](02-run-structure.md#house-tiers-difficulty), [09](09-meta-progression.md)); Act 4 (the Penthouse) at the Estate, with Carmine as the Estate's Back Room boss. Penthouse art (stages 0–5) is in. Gaetano's Terms (15 levels) are built ([09](09-meta-progression.md#6-gaetanos-terms-post-game-difficulty)).
- Corruption stages 2–5 and the secret ending. **Built** ([10](10-gaetano-and-story.md#corruption)): per-stage lines, Made and infernal items, three encounters, Stan's tag, Brimstone, Gaetano's true form, and the Restoration ending. Left: the stage-3 alternate bosses (Big Lou, The Twins, Mama Gaetano); their portraits are in, their games are not.
- More archetypes, Repeat Offenders
- Craps (see [07](07-more-games.md#craps--back-alley-dice)). **Built:** the engine, 15 items (the Dice rig, two Moves, paytable charms), three feats, quirks and bounties, the table screen and Codex art for every corruption stage. Three Card Poker came early, with doc 17
- Slots up to 8×5
- Push toward content targets in [09](09-meta-progression.md)

## M6 — Polish and release

- Real art for each corruption stage, audio, music by stage and time of night
- Juice on big wins
- Challenges, daily run (Terms were built in M5)
- Settings, accessibility, save export
- Release on itch.io / GitHub Pages
