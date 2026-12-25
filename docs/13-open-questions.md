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
| Heat 100 | The Back Office with Carmine (mob boss early, devil later). Three Card Poker since doc 17 (was In-Between); each lost hand costs cash; losing costs one Cheat item of your choice or a marker for 25% of your entry bankroll (was every Cheat item). Never ends the run | [02](02-run-structure.md), [07](07-more-games.md) |
| In-Between calls (M0 sim) | Call Between or Call Outside; a card matching either post loses. Keeps the W5 L2 format playable (about 41% careless, 57% optimal) | [07](07-more-games.md), [15](15-balance-report.md) |
| Slots tuning (M0 sim) | Pays raised about 3× for 88–90% RTP on 3×3; Scatters count on the first three reels; Nudge starts at 1 charge | [06](06-slots.md), [15](15-balance-report.md) |
| Card counting | One pit shoe per act shared by every blackjack table, moved on between visits; the Count Book shows the pit count on the map | [04](04-blackjack.md) |
| Walk Out rounds | Sal deals In-Between at the door (doc 17). Before that: ties to the player, green pockets replay unless covered, any slot win counts | [02](02-run-structure.md) |
| Walk Out format | Win W before losing L, player picks the game, odds on screen. First version as written | [02](02-run-structure.md) |
| Rope loans | Skip their first vig. Before this, any rope loan over $8k passed the $10k credit line once vig was added, so Collection followed automatically (14% of sim nights; 1% after) | [02](02-run-structure.md), [03](03-economy.md) |
| Wilds | Wild Card (now rare) and the Loose wilds quirk add their Wild to the middle reel only. A Wild on every reel took a machine from 89% to about 150%, which was most of the late slots surplus, not stacked Mults | [06](06-slots.md), [08](08-run-items.md), [15](15-balance-report.md) |
| Act 2–3 tuning (first round) | Sal's Pen +0.1 Mult plus one mood calmer at the Walk Out (was +0.25 Mult), Diamond Cufflinks ×1.25 (was ×1.5), Act 3 rope 40% (was 50%). Skilled wins about the same, more nights reach Act 3 | [02](02-run-structure.md), [08](08-run-items.md), [15](15-balance-report.md) |
| Walk Out take-home | Past the Annoyed band, the player picks how much to carry out; Sal's mood follows it. The rest stays behind only on success, with the milestones above it. Bands include their top | [02](02-run-structure.md) |
| Corruption | Winner +6; a loser +1 only above the Starter Home, so the first change waits for a win | [10](10-gaetano-and-story.md) |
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
| Active cheats (P1) | Peek +5, Sleight of Hand +15 (once a round), Kick the Machine +8 (repeatable), Bump +18 (once a session; stays 60%, ±1 and ±2 pockets 10% each). Each paid cheat can get you caught: 0.15% per point of Heat above 20; caught costs the table's winnings, bounty, comps and a 10% fine. Not in the tutorial or Free Play; Mirror Shades only allows a cheat whose full cost fits under 74 | [03](03-economy.md#cheating-at-the-table) |
| Session lengths (P1) | Blackjack 3/6/12, roulette 3/5/12, slots 5/10/30, bosses 8/8/10 (seat/base/cap). Target night 35–50 minutes | [02](02-run-structure.md#table-sessions) |
| Comps and cash rewards (P1) | Bronze 5×, Silver 15×, Gold 35× the minimum; cash rewards 2–6× the minimum at 13% per roll; Act 3 rope 40% of the house price (35% in P1) | [03](03-economy.md) |
| Gaetano's game (M4) | Sette e Mezzo: he draws below 5, ties push, naturals 3 to 1, King of Coins wild, reshuffled every hand. Near boss blackjack's odds of finishing ahead (42% vs 45%) | [07](07-more-games.md) |
| The Fix | One use, capped at 5× the table minimum for the whole spin, expires at the rope. The number is named at the table | [08](08-run-items.md#favors) |
| First-boot pool (M4) | Feat items, boss charms, build items and half the rares start locked: 73 of 130 items, 5 of 8 drinks open. The sim's headline numbers use this pool, with an "all unlocked" ceiling line | [09](09-meta-progression.md), [15](15-balance-report.md) |
| Feat pace (after M4) | At most 3 new feats kept a night, revealed on the ending card; unlocks start the next night; the easy six got harder | [09](09-meta-progression.md) |
| Item pace (after M4) | Cash tables: 30–50% of ordinary tables past row 1 pay a cash comp (1–4× the minimum) instead of an item | [02](02-run-structure.md#cash-tables) |
| Character scenes | 3–5 pages the first time you meet someone; Carmine every visit; a replay toggle on the title screen | [10](10-gaetano-and-story.md#character-scenes) |
| Sound | Synthesized effects (cards, chips, lever, reels, slot wins, the ball, cash), quiet, with an on/off toggle | [11](11-tech-architecture.md) |
| Win rate targets (P1) | No unlocks: Random under 1%, Casual about 5%, Skilled about 15%, Expert about 25% (20% after P1's tuning; back to 25%, where it measures with the sector bet) | [11](11-tech-architecture.md), [15](15-balance-report.md) |

## Still open

### M2 and M3 leftovers

- **Favors.** Four built (Extension isn't). The careful bots now take them: The Fix is worth about 4 points of Skilled win rate, Lucky Table nothing measurable. Skilled bots never use a free Peek and rarely carry enough Heat for the Pit Boss, so Friendly Dealer and A Word with the Pit Boss still need playtests. Lucky Table may need a smaller cut than 10%.
- **Growing charms.** Five built as a first batch, all in the first-boot pool so playtests see them. Decide later which ones move behind feats.
- **Act 3 rope.** Raised from 35% to 40% of the house price to answer the growing charms and Favors. On the same seeds Skilled goes from 22% to 20% of nights (5,800 nights), Expert to about 26% and Casual to about 5%. Skilled is still above its 15% target; the next candidates are Souvenir Map and Carry-On, the strongest of the new charms, or a 45% rope (about 2 points more). Wait for playtests: bots draft and route better than most players will.
- **Last Stand.** Built ([02](02-run-structure.md#last-stand)). Offering it on every refused night took Skilled at the Starter Home from 21% to 25–28%, and doubled the Estate, however the gap was paid. So Sal only plays if you beat the act's boss: about 1 Skilled night in 7. The other refused nights still end without a last decision. To offer it every time, the Act 3 rope would have to rise to about 50% (Skilled 21.8%, Expert 26.7% with 5, 6 or 7 calls and the gap paid in cash), and the higher houses would need their own fix.
- **Boss twists.** Built ([02](02-run-structure.md#boss-twists)): three rules per boss, shown from 8 PM.
- **Carmine's rule helps you.** "His dealer always qualifies" was meant to be harsh. A dealer who doesn't qualify pays only the Ante, so always qualifying pays you more: basic play makes about 17% of the Ante per hand, against a 3.5% loss at a normal table, and finishes his eight hands ahead 56% of the time. A Queen-high rule with a harsher paytable would make him a real boss, but it also makes the Estate harder.
- **Three games a night.** Built ([02](02-run-structure.md#tonights-games)). Win rates barely move, but the combinations differ: Skilled wins 16% of blackjack, slots and craps nights and 25% of blackjack, roulette and poker nights; Expert runs from 20% to 34%. Playtests should check whether the hard combination feels unfair. Three Reels contacts in the Black Book open slots every night; with fewer, slot contacts do nothing on 40% of nights. The Shoe and the Wheel have no such rule, because their contacts help against Sal and Valentina, and guaranteeing all three would fix the same games every night.
- **Archetypes.** All three are selectable ([09](09-meta-progression.md)). Nonna Rosa starts with Nudge and the V Line until Clover symbols exist. The unlock lines (beat Sal; 30 paid pulls) need playtesting.
- ~~**Walk Out slots.**~~ Gone: Sal deals In-Between at the door ([17](17-sal-carmine-games.md)). A Peek at the door is worth about one win, so it needs Peek and Card Mechanic together.
- ~~**Sette e Mezzo** rig items going quiet at dawn.~~ Resolved: Shoe Cards have Italian twins in the mazzo, plus five legendary cards ([16](16-italian-cards.md)). Gaetano's table now returns about 21% of the stake (was 13%).

### M4

- **Feat pace.** Capped at 3 kept a night, with the easy six made harder. Bots keep 1.4–2.1 a night. Playtests should say whether the cap or the hints need moving.
- **Tiered tables.** First pass built: harsh-quirk tables pay a tier up ([02](02-run-structure.md#tiered-tables)). The sim calls it even; playtests should say whether it's worth the detour. Next: harder game variants and shady dealers at Stage 2 ([16](16-italian-cards.md#tiered-tables-answer-to-how-hard-would-that-be)).
- **Slot banks.** Built ([18](18-slot-banks.md)). Playtests should say whether the meter reads well and whether ±3 points between settings is felt.
- **Respect** is counted and shown but spends on nothing until the Family branch.
- **Keystones** are built. Only three Deeds exist (first wins at the Colonial, Lake House and Estate), for four keystones. Doc 09's "12 Deeds" for the full tree doesn't fit one Deed per tier; it needs a rule (per character per tier?) once the Family and House branches arrive.
- **The Penthouse is rarely reached.** About 3% of bot nights at the Estate get there; most Estate wins are scrams at $1M during Acts 2–3. A player who would scram there skips the Penthouse entirely.
- **House tiers** (M5). The Lake House is no harder than the Colonial for the Expert (15.4% against 14.6%), and only a little for Skilled (7.5% against 8.8%). Playtests should check the ladder, and the Black Book's help, which the bots don't buy.
- **Corruption** looks are capped at Stage 1; stages 2–5 need their content first.

### Story

- **Secret ending, long term.** What unique payoff does a Restoration get beyond the loop?
- **Carmine's name.** Placeholder; rename freely.

### Balance (sim will answer)

M0 answered the per-game questions ([15](15-balance-report.md)). Still open:

- **Extra Reel rarity.** 5×3 returns about 98% before charms; check it again once multiplier items exist.
- Back Office: whether 15% per lost hand is the right sting (Skilled loses about 15% of bankroll on average at Three Card Poker).
- Floor poker: the share of tables stays ×0.75 (decided after the Expert check). Still open: whether card builds now crowd out roulette and slots builds (the sim should watch which game items careful bots end up holding). Poker took the Skilled–Expert gap from about 9 points to about 5: poker can't be counted (a fresh deck every hand), and every poker table is one fewer blackjack table. Accepted for now; something at poker only a careful player reads would widen it again.
- The devil-form name for Carmine's game, now that Between the Horns went with In-Between to Sal.
- **The Back Office in real runs.** Each paid cheat can get you caught (0.15% per point of Heat above 20). Caught, you lose the table's winnings, its bounty and comps, plus a 10% fine, then go to the Back Office. Skilled (skips cheats over 5% risk) reaches it on about 6% of nights, the Expert (accepts up to 12%) on 22%, and the Cheater (cheats to Heat 99) on 71%. The fine's size barely matters in the sim; the catch rate does. Taking moderate risk pays (Expert), and cheating flat out doesn't (Cheater wins 12%).
- **Bump's value.** With 60/10/10/10/10 odds a lost even-money bet is rescued 20% of the time, so a spin with a Bump in hand wins about 58%. 50/15/15/10/10 (30%) left a reckless Expert 2.3 points ahead of a careful one; 60/10 halves that. Still once per session. If it's still too strong, limit it to once or twice per act instead.
- **Kick at high stakes.** Kicks are repeatable, so a player with Heat to spare can kick a big pull until it pays. Heat (8 a kick, 4 with Pit Pass) and the Back Office are the only limits.
- **Playtime.** The 35–50 minute target is estimated from simulated round counts, not timed with players (see [15](15-balance-report.md)). Time a few real nights.
- Corruption thresholds against real play patterns.
- **Ropes.** 8% of the house price into Act 2 and 40% into Act 3 (M3 had 50%, the Act 2–3 pass 40%, P1 35%). About 59% of Skilled nights still end refused at a rope, most at the first. Lowering either rope is the strongest lever left if win rates need to rise again.
- **Win rates after P1.** Random 0.24%, Casual 5.08%, Skilled 14.88%, Expert 19.16% against targets of under 1%, 5%, 15% and 20%. The Expert target came down from 25%: no economy lever separates Expert from Skilled (every one lifts both by about the same), and the old lead came from a Bump that rescued half of all lost even-money bets. A bigger Expert lead needs edges only experts use. Casual's wins still come almost entirely from beating Gaetano at dawn.
- **Expert edges (built, small).** A 4-deck pit shoe cut at 85%, one more hand for +2 Heat, the Count Book, and croupier bias (a hidden 5-pocket stretch at +10 weight, read from a 36-spin board) lift the Expert about 1.5 points, to about 19% pooled. Skilled rose about 1 point too (to about 16%), so the lead is still about 3 points ([15](15-balance-report.md#expert-edges-card-counting-and-croupier-bias)). Both edges are honest and capped: counting is worth 1–2% of money wagered, and the croupier read is held to one minimum per pocket by the straight-up limit. The racetrack **sector bet** (5 pockets around a number, 3 minimums a pocket) then lifted the Expert to about 25% pooled, a lead of about 9 points; nobody without a read gains from it. The Expert target is 25% again, where it measures. Still open: whether counting needs a payoff of its own (for example, a Count Book that pays blackjacks 2:1 from a true count of +2). Also open: Croupier's Tell and Croupier's Wink to reveal the habit, and whether bosses should have one.
- **Slots maximum.** M2 caps slots at the row's table maximum (200× the slots minimum). The older plan was 20× the slots minimum.
- **Round-level triggers.** Proposed: a round's result is its base net, every item names a scope (per bet, round or session), refunds can't make a round profitable, and opposing even-money bets cancel for comps. Fixes hedged-layout exploits with Rabbit's Foot, Cheap Cigar and others. Built at roulette so far: Zero Tolerance, generic payout bonuses on the spin's net, and the refund cap (Rabbit's Foot, Whiskey Sour, Copper Pocket, Rubber Chip). Cheap Cigar and hedged comps are fixed. Lucky Charm Pocket is still open. Needs an Optimizer bot to confirm. See [05](05-roulette.md#rounds-bets-and-triggers).
- **Leaving early.** Free play lets you leave a table before the minimum number of rounds. The run keeps the minimum (Color Up after hand 3).
