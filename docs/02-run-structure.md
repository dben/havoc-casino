# 02 — Run Structure

> **Scope**
> - **MVP:** a fresh generated sucker each run, the tutorial night, tier 1 ($250k) over 3 acts, map generation, base node types (blackjack, roulette, slots and Three Card Poker tables, High Roller, Encounter, the Bar, Gift Shop, Cage, Gaetano's Booth, bosses), Velvet Ropes, seat fees and session caps, Sal's Walk Out, the Back Office, High Water milestones and burnout feats.
> - **Later:** tiers 2–4, Act 4 (the Penthouse), Repeat Offenders, alternate bosses, extra node types (Pawn Shop, Wedding Chapel, Rooftop, Lounge).
> - **Expands via:** node types, bosses, table quirks, bounties, house tiers. See [14](14-expansion-points.md).

> **Built in M2 (Act 1):** the Shrine (house choice, seed), Gaetano's Offer, the Act 1 map, tables with quirks and bounties, High Roller tables, Encounters, the Bar, Gift Shop, Booth, Heat and the Back Office, Sal at the boss table, the Velvet Rope, Sal's Walk Out and Turn Back, and the ending screen. The run uses The Regular and one generated sucker.
>
> **Built in M3:** Acts 2 and 3 with their own minimums, clock and backgrounds; ropes between acts; vig and Collection; the Cage; Countess Valentina and Gaetano's table; dawn; High Water milestones and the two burnout feats (recorded, not yet rewarded); the tutorial night. The M2 Test House is gone.
>
> **Built in M4:** Favors at the Booth and Sette e Mezzo at Gaetano's dawn table; feats, Clout and corruption recorded at the end of every night.

## Overview of a run

1. **A new sucker.** Each run generates a fresh person who is hopelessly underwater: name, job, the house they lost, one line of how it happened. You pick their archetype (character) and house tier. Only collection progress and meta unlocks carry over.
2. **7:45 PM — The Shrine.** The sucker lights a candle at the little roadside shrine to San Gaetano across from the Havoc. A man in a charcoal suit is already standing there.
3. **8:00 PM — Gaetano's Offer.** Choose one of three opening deals (see [10](10-gaetano-and-story.md)).
4. **Play through the acts.** Each act is a fixed branching map. From each node you choose between 1 and 3 next nodes.
5. **Velvet Rope** between acts: show enough bankroll to enter the next room.
6. **Scram or stay.** Once you hold the house price, you can try to leave past the pit boss at any node boundary, or keep playing for milestone rewards.
7. **Dawn.** Anyone still in the casino plays Gaetano's final table, repays markers, and counts what's left.
8. **Result.** Clout and any feats you completed, win or lose.

Target length: 30 to 90 minutes for a full 3-act run. The game saves after every action, so a run can be put down and picked up at any point (see [11](11-tech-architecture.md)).

## House tiers (difficulty)

Before each run you choose which house you're buying back. Higher tiers open up after you win the one below it, separately for each character (see [09](09-meta-progression.md)).

| Tier | House | Target | Acts | Stake multiplier |
|------|-------|--------|------|------------------|
| 1 | The Starter Home | $250,000 | 3 | ×1.0 |
| 2 | The Colonial | $500,000 | 3 | ×1.5 |
| 3 | The Lake House | $750,000 | 3 | ×2.0 |
| 4 | The Estate | $1,000,000 | 4 | ×2.5 |

Beyond tier 4, **Gaetano's Terms** add stacking difficulty modifiers (see [09](09-meta-progression.md)).

**As built (M5, all four tiers).**

| Tier | Start | Credit line | Rope into Act 2 | Rope into Act 3 | Rope into Act 4 |
|------|-------|-------------|-----------------|-----------------|-----------------|
| 1 Starter Home | $10,000 | $10,000 | $20,000 | $100,000 | — |
| 2 Colonial | $15,000 | $15,000 | $30,000 | $200,000 | — |
| 3 Lake House | $17,500 | $20,000 | $35,000 | $300,000 | — |
| 4 Estate | $15,000 | $25,000 | $30,000 | $400,000 | $500,000 |

- Stakes multiply table minimums (to the nearest $25), boss floors, Gift Shop and drink prices, and the Booth's Heat clearing. Encounter costs stay as they are.
- The rope into Act 2 is twice the starting bankroll (the Starter Home's 8% of price). At 8% of price, 92% of Skilled nights at the Colonial ended at the first rope.
- The Lake House starts at $17,500, not $20,000 (×2), so it's harder than the Colonial.
- The Estate starts at $15,000 (the steepest climb: the price is 67× the start) and keeps the default 40% rope into Act 3. With the planned $25,000 start and 20% rope, it measured easier than the Lake House (Skilled 19%, Expert 26%): the fourth act gives nights that would reach dawn short another hour.
- The shrine lists every house; one opens when the chosen character has won the house below. Switching to a character without it drops to their highest open house.

Sim, first-boot pool, 800 nights each ([15](15-balance-report.md)):

| House | Casual | Skilled | Expert |
|-------|--------|---------|--------|
| Starter Home | 7.4% | 16.6% | 26.3% |
| Colonial | 2.6% | 8.6% | 14.4% |
| Lake House | 3.4% | 7.2% | 15.1% |
| Estate | 2.9% | 8.9% | 16.5% |

Tiers 2–4 measure within noise of each other (about ±1.5 points at 800 nights). Each tier's players hold more Black Book nodes than the bots, so the climb in real play comes from the prices; the bots can't show it.

The bots buy no Black Book nodes, and a player at the Colonial has usually bought some, so these are floors.

**Repeat Offenders (post-MVP):** now and then the shrine offers a hand-written returning sucker in place of a random one. They match an archetype with a small twist, and their story moves on each time ("Won the trailer back. Bought a ranch house. Lost the ranch house."). The tutorial sucker is the first. See [10](10-gaetano-and-story.md).

## Tutorial night

The first run on a new profile is a short, scripted night. It's replayable from the menu and skippable after the first time.

- **Sucker:** Frankie, a written character (the first Repeat Offender later on).
- **House:** a single-wide trailer, $40,000. Start with $10,000.
- **Length:** one act of 6 rows, about 15 minutes.

| Row | Node | Teaches |
|-----|------|---------|
| 1 | Blackjack | Betting, hit/stand/double, seat and Color Up |
| 2 | Roulette | The layout, inside vs. outside bets |
| 3 | Encounter: Gaetano | Markers, Heat, his Offer |
| 4 | Slots (3×3) | Lines, nudges, comps |
| 5 | The Bar | Meet Stan: drinks, cooling Heat, his advice |
| 6 | The Walk Out | Sal at Annoyed mood |

- Full strategy hints are on throughout. Stan hands over a free Strategy Card at the Bar.
- The RNG is seeded to be generous with one guaranteed good moment, without guaranteeing the win.
- If Frankie reaches row 6 under the house price, Gaetano offers a marker to cover the gap. That shows how debt works and how tempting it is.
- **The door counts cash, not net worth.** Everywhere else, winning needs net worth (cash + deposits − markers) at the house price, and borrowing doesn't raise net worth. The tutorial door is the one exception: Frankie needs the price in hand, so a marker does get him out, and he leaves owing Gaetano.
- Ending the tutorial opens the shrine hub.

**As built (M3):** the map is fixed (`tutorialMap()` in `src/run/map.js`), the seed is `FRANKIE-12`, chosen so the first blackjack hand is a natural. Row 3 is Gaetano's Offer itself, and row 6 is **The Door**: walk out past Sal at Annoyed (always Annoyed, checked against cash), take a marker for the gap, or go home without the trailer. Each screen shows a "How it works" note, and the basic-strategy play glows at blackjack. A finished tutorial sets `tutorialDone` in the profile; after that **New Night** goes to the Shrine. The Black Book and the Collection open from the title screen. The Door is always the tutorial's last stop.

## Acts

| Act | Room | Clock | Vibe |
|-----|------|-------|------|
| 1 | The Main Floor | 8 PM – 11 PM | Tourists, cheap tables, forgiving rules |
| 2 | The High Limit Salon | 11 PM – 2 AM | Velvet, whales, worse rules, bigger comps |
| 3 | The Back Room | 2 AM – 5 AM | Gaetano's territory. Strange tables, private games |
| 4 | The Penthouse (tier 4 only) | 5 AM – 6 AM | Short, brutal, enormous stakes |

Each act map has **10 rows plus a boss**. Each row advances the clock about 18 minutes. The clock is shown at all times and drives music, lighting and table minimums.

**As built (Act 4).** The Penthouse is a 5-row map, 12 minutes a row: row 1 tables, row 5 the Bar, High Rollers from row 2, no fixed Booth. Each path needs 2 tables; blackjack, roulette and slots appear at least once and poker may not. 75% of regular tables roll a harsh quirk and half of the rest are cash tables. Gaetano's table is the last boss at 6 AM, and dawn follows it. The Penthouse has panoramic windows over the desert, with its own floor and Sette e Mezzo artwork at every corruption stage.

## Velvet Rope

Between acts a bouncer checks your bankroll.

| Rope | Default (tiers 1–3) | Tier 4 |
|------|---------------------|--------|
| Into Act 2 | 10% of target (M3: 8%) | 5% |
| Into Act 3 | 40% of target (M3: 50%; 40% after the Act 2–3 tuning pass; 35% in P1; 40% again with growing charms and Favors) | 40% (20% planned) |
| Into Act 4 | — | 50% |

Short of the rope? Gaetano offers a marker to cover the gap at a steep rate. Refuse and the night ends.

### Last Stand

Too short for a marker to cover the gap? If you beat the act's boss, Sal will play you In-Between for it. Once a night, at any rope.

1. Give Sal a charm. He keeps it, win or lose. Items only last the night, so a charm you lost only on a losing game would cost nothing.
2. Win every call. One miss ends the night at the rope.
3. Win, and Gaetano stretches your credit line to cover the gap: an ordinary rope marker that skips its first vig. You enter with exactly the rope in cash. Vig on older markers can still bring Collection; the screen warns you first.

| Gap, as a share of the rope | Calls to win at the Starter Home |
|---|---|
| Up to 50% | 3 |
| 50–75% | 4 |
| Over 75% | 5 |

- Each house above the Starter Home adds one call.
- The charm's rarity buys Passes: common 0, uncommon 1, rare 2, legendary or Made 3.
- Stan's Medal, Peek with Card Mechanic, the Count Book and the Strategy Card all work here. Sal's Pen and the House Key are for the Walk Out only.
- The odds for each charm show before you give one up: 16–49% at the Starter Home, before any help from items. Backing out is free until then.

Code: `STAND` in `src/run/walkout.js`, `standOffer` to `standLeave` in `src/run/run.js`, the `stand` screen in `src/ui/run/office.js`. Tests: `tests/stand.test.js`.

The next rope shows in the night's status panel from the start of each act, with how far short you are (cash plus the Cage), so the check never comes as a surprise.

In M3 the rope counts the safe deposit box along with your bankroll. Markers take 25% vig when the next act starts, and if they then pass the credit line, Carmine meets you at the top of the stairs (Collection: give up a charm, take +30 Heat, or let your next winning table pay down the markers). A marker taken at the rope skips that first vig, so a rope loan inside your credit line never brings Collection on its own. From the following act it pays vig like any marker.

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

A table node is a session with a required minimum, an optional middle, and a hard cap.

| Game | Seat (must play) | Base length | Hard cap |
|------|------------------|-------------|----------|
| Blackjack | 3 hands | 6 hands | 12 hands |
| Roulette | 3 spins | 5 spins | 12 spins |
| Slots | 5 pulls | 10 pulls | 30 pulls |
| Three Card Poker | 5 hands | 10 hands | 15 hands |
| Boss tables | 8 rounds | 8 rounds | 10 rounds |

P1 shortened the sessions (they were 4/8/12 hands, 4/8/12 spins and 10/20/30 pulls) so a full night fits the 35–50 minute target. The tutorial keeps each engine's own defaults.

- **Seat fee**: sitting down costs 1× the table minimum (dealer toke and house rake). Paid on entry, never refunded. Hopping between tables always costs something.
- **Seat**: you must play the seat rounds. After that you can **Color Up** (leave) at any point.
- **Base length**: when the session ends on its own. Items and drinks can add rounds, never past the hard cap.
- **Table bounty**: each table shows one optional goal, such as "Win 3 hands in a row" or "Hit a straight-up number". Meeting it adds a bonus reward. Leaving early forfeits an unmet bounty.
- **Rewards**: at the end you get comps based on how much you wagered (see [03](03-economy.md)), then pick 1 of 3 rewards. Leaving early means less action and usually a lower comp rating.
- **The table rail** (P1): beside the controls, every run table shows the stop's profit so far (settled rounds plus an earned bounty, less the seat fee), the live comp rating and the action needed for the next tier, the bounty and its progress, and how far you are from the next Velvet Rope (or from the house price in the last act). The session summary adds the seat fee, the session profit and the dollars each item paid directly.
- **Active cheats** (P1): every run table except the tutorial offers Peek and Sleight of Hand at blackjack, Bump at roulette and Kick the Machine at slots, each for Heat. Buttons show the Heat after modifiers. See [03](03-economy.md#cheating-at-the-table).

**Why the caps:** the map has a fixed number of nodes and every session has a hard cap, so a run has a bounded number of rounds (roughly 300 at most). A lucky early build can't grind a cheap table for hours; it has to keep moving up the map, where minimums rise.

Each table also rolls a **table quirk** from a pool, shown on the map when hovered (M2 has 5 per game in `src/content/quirks.js`). Examples: "Dealer hits soft 17", "No double after split", "La Partage", "Hot machine (+5% RTP)", "Rookie dealer (shows hole card 10% of the time)".

### Cash tables

Some ordinary tables pay their comp in cash instead of an item pick, so the item slots fill more slowly. They're marked with a green $ on the map, and their line on the map lists what each rating pays.

- Share of ordinary tables past row 1: 30% in Act 1, 45% in Act 2, 50% in Act 3. Row 1, tiered and High Roller tables always pay items.
- Pay by comp rating: None 1×, Bronze 2×, Silver 3×, Gold 4× the table minimum (slots count 4 slot minimums as one). No Skip.
- Drinks that improve the next pick (Champagne, a tip) wait for the next item table.
- Rolled from their own RNG stream (`prize`), so the map layout for a seed doesn't change.

### Tiered tables

An ordinary table with a harsh quirk (Acts 2 and 3: 40% and 60% of tables) pays its item picks a rarity tier up, so the harder table is worth choosing. Marked with a purple up arrow on the map.

- None rolls with Bronze odds, Bronze with Silver, Silver with Gold. At Gold, one more pick instead.
- Stacks with Champagne and a tip; past Gold, the tier-up becomes one more pick.
- Never a cash table. Saves from before this rule keep their cash tables.
- High Roller tables are unchanged: they already pay a charm and rare items.
- At slots, the harsh quirk is always Tight bank: most of the bank's cabinets are set Hard ([18](18-slot-banks.md)).

Sim ([15](15-balance-report.md)): Skilled wins 14.1% of nights (12.4% before), Expert 26.0% (26.9%), and bots end the night with 9.8 items instead of 11.3. Comps of 2–9 minimums had lifted Skilled to about 30%, because cash in Act 3 is worth more than another item.

### High Roller tables (elites)

- Unavailable before row 4.
- Minimum bet ×3. One harsh quirk guaranteed.
- Reward: guaranteed charm, plus a rare-or-better rig item choice.

### Bosses

A boss is a table with a personality, a special rule set, and a minimum bet tied to your stack: **minimum = the higher of the act's boss minimum or 10% of your bankroll at entry.** Big stacks face big bets.

| Act | Boss | Game | Original rule |
|-----|------|------|----------------|
| 1 | Sal, the Pit Boss | Blackjack | Reshuffles every hand; hits soft 17 |
| 2 | Countess Valentina | Roulette | Chooses one pocket each spin that pays nothing |
| 3 | Gaetano | Sette e Mezzo | His game, his rules (see [07](07-more-games.md)). Each hand he holds one of your charms so it does nothing. Until M4 he dealt blackjack with Sal's rules |
| 3 (Estate) | Carmine | Three Card Poker | His dealer always qualifies |
| 4 | Gaetano | Sette e Mezzo | His dawn table, moved up to the Penthouse |

#### Boss twists

Each boss rolls one of three house rules for the night. All of them show at 8 PM on Gaetano's Offer screen, before you pick anything. After that, the map's **Boss rules** button lists them.

| Boss | Original rule | Other rules |
|------|---------------|-------------|
| Sal | Reshuffles every hand and hits soft 17 | Blackjack pays 1 to 1 · No doubling down |
| Countess Valentina | Names a number before each spin; nothing pays if the ball lands there | Red numbers pay nothing · Black numbers pay nothing |
| Carmine (his dealer always qualifies) | Nothing extra | No folding · No Ante Bonus |
| Gaetano | Pockets one of your charms each hand | A two-card 7½ pays 2 to 1 · Draws until he has 5½ |

- Under his other two rules, Sal deals from the pit shoe and stands on soft 17, so counting works at his table.
- Items that change a rule still beat the twist: Natural Talent sets its own blackjack payout, even under Sal's 1 to 1.
- On Valentina's color nights, the layout fades the numbers that pay nothing.
- A boss explains tonight's rule in their first-meeting scene.
- The tutorial, and nights saved before this, use the original rules.

Code: `src/content/twists.js`, applied in `configFor` in `src/run/run.js`. Tests: `tests/twists.test.js`.

**As built (Act 4).** Gaetano keeps the last table of every night, so at the Estate his Sette e Mezzo table moves up to the Penthouse and **Carmine** takes the Back Room: Three Card Poker, eight hands, and his dealer always qualifies (items that lower the qualifier don't help). His charms are Carmine's Ledger, Brass Knuckles and Carmine's Cigar ([08](08-run-items.md)). Decided: Carmine stays, and the Chairman is dropped.

Under her original rule, Valentina names her pocket before each spin and shows it on the layout; half the time she picks a pocket one of your items has rigged. Bosses rotate from a pool once more are made; the list above is the starting set. Sal is also the exit boss when you scram (see Winning), and he remembers whether you beat him in Act 1. Beating a boss gives a boss charm (choose 1 of 3) and a large Clout bonus.

**Beating a boss** means finishing the boss session ahead: the session's rounds net more than $0. The seat fee doesn't count against it. Bounties, comps and reward cash come after the result and don't change it.

| Result | What happens |
|--------|--------------|
| Beaten (net > $0) | Normal reward pick, then a boss charm (choose 1 of 3) |
| Not beaten (net ≤ $0) | Normal reward pick, no boss charm. The night goes on to the Velvet Rope as usual |
| Gaetano at dawn, not beaten | Markers are repaid; at the house price, Sal stops you for a Walk Out with no Turn Back |

Losing to Sal or Valentina doesn't end the night by itself; the rope does. A player who loses money to Sal but can still pay the rope moves on.

**Running out mid-session.** A session ends after any round that leaves your bankroll below the cheapest round the table allows, even before the seat rounds are played. That's the table minimum, or at slots the minimum line bet times your active lines. This applies to boss tables too, where the minimum can be 10% of your entry bankroll. The session is scored as it stands (comps on the action so far, and at a boss, not beaten if net ≤ $0).

## Map generation

Modeled on Slay the Spire's approach, with rules tuned for a casino.

- Each act's map is generated when the act starts and stays fixed. The whole act is visible from the start.
- Every node, including its game, quirk and bounty, is set at generation. No rerolls.
- From each node you choose the next stop among the 1–3 nodes it connects to on the row above. That choice is the main route decision.

### Tonight's games

Three of the five table games are open each night. They're rolled when the candle is lit, stay the same for every act, and show on Gaetano's Offer screen before you choose.

- All ten combinations are equally likely by default. The Ex-Dealer always has blackjack and Nonna Rosa always has slots.
- Maps only hold tables for the open games. Bosses keep their own games, which the Offer screen lists with their rules.
- Rewards, encounters, Favors and Gaetano's offers only give items that work at an open game, plus any-game charms. A build is unavailable when its game is closed.
- Gift Shops stock one item per open game, plus one for the act's boss if his game is closed.
- A boss playing a closed game pays in items for the open ones.
- Black Book contacts for a closed game still help at that game's boss. No boss plays slots, so owning three contacts from the Reels branch opens slots every night, for any character.
- The tutorial, and nights saved before this rule, have all five.

Rolled from its own RNG stream (`floor`), in `rollGames()` (`src/run/map.js`).

### Grid

- 7 columns × 10 rows per act, boss above row 10.
- Generate 6 paths. Each path starts at a random column on row 1 and moves up one row at a time, to the same column or a neighbor.
- Paths may share nodes. Edges may not cross.
- Each node connects to at most 3 nodes on the next row.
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
- Each open game has a minimum per act: two tables of blackjack, roulette or slots, one of Three Card Poker or craps. Poker tables are drawn at ×0.75 the weight of the others (doc 17), plus the usual boost for owned rig items, which for poker includes Shoe Cards.
- Two nodes branching from the same parent must differ in type (or in game, if both are tables).
- Row 1 counts as one family, so the first choice mixes games.
- M2 also keeps Bars, Shops and Booths off the row just below a fixed row of the same type (row 4 has no Booth, row 9 no Bar).

### Game weighting

Table nodes pick a game with these weights:

- Base weight 1 for blackjack, roulette and slots, 0.75 for poker and craps. Closed games are left out.
- +0.15 per rig item you own for that game, capped at +0.6.

The light bias means a heavy blackjack build will see a few more blackjack tables, but every map still offers variety and a reason to diversify.

## Losing

The night ends early if any of these happen:

- **Busted**: your bankroll is below the minimum of every reachable next node and Gaetano won't lend more.
- **Cut Off**: you fail Sal's Walk Out (see Winning).
- **Rope refused**: you can't meet the Velvet Rope and decline (or can't get) a marker.

Slots always have the lowest minimum (25% of the row's table minimum), so they act as a last-chance option before a bust.

### The Back Office (Heat 100)

Reaching Heat 100 doesn't throw you out. (Since P1 a paid cheat can also get you caught below 100, see [03](03-economy.md#cheating-at-the-table).) After the current round, two large men walk you to a back office. Gaetano doesn't come himself; he sends **Carmine**, his enforcer. Early on Carmine is a mob boss behind a desk. As the casino corrupts, he turns into something with horns (see [10](10-gaetano-and-story.md)).

It works like the rebel fleet in FTL: a punishment for pushing your luck (here, for cheating), hard, with nothing much to gain, but survivable.

With P1's active cheats, the Back Office is where heavy cheating ends. A sim bot that cheats until Heat 99 reaches it on 71% of nights and wins 12%, less than the Expert (19%), which stops cheating with Heat to spare and passes on cheats with more than a 12% catch chance ([15](15-balance-report.md)).

- **Game:** In-Between (see [07](07-more-games.md)). Win 5 calls before losing 2. Your rig and charms don't apply.
- **Every lost call costs cash:** 15% of your bankroll, win or lose overall.
- **Win:** Heat drops to 40 and you keep everything else.
- **Lose:** with Cheat items, you choose one of two costs. Heat drops to 40 either way, and the run continues.
  - **Give up one Cheat item** of your choice (a charm, rig item, Move or Chip). Each Magnet counts as one item.
  - **Owe Gaetano** a marker for 25% of the bankroll you walked in with. It takes vig like any marker, and owing past your credit line at the next act brings Collection.
  - With no Cheat items, the lost calls are the whole cost.
- **Counterplay:** a few rare items help here (Stan's Medal: one extra Pass). Otherwise only skill and luck.
- Heat is always visible, and the Watched and Marked thresholds warn you long before 100.

The Back Office never ends a run by itself. It can leave you short enough that you bust soon after, though.

## Winning

Your **net worth** is `bankroll + safe deposit − markers`. Once it reaches the house price, you have two ways to finish: scram early, or stay until dawn.

### Scram: Sal's Walk Out

A **Scram** button appears on the map whenever your net worth is at or above the house price. It works at any node boundary up to the Act 3 boss.

Nobody walks out with that much money unnoticed. Sal, the pit boss who has watched you since 8 PM, cuts you off on the way to the door: "Leaving so soon? One for the road. House insists."

The Walk Out is a short, all-or-nothing contest: Sal deals **In-Between** at the door ([17](17-sal-carmine-games.md)).

- **Format:** win W calls before you lose L. No money changes hands; your whole stack rides on the result.
- **A call:** Sal deals two cards face up. **Call** if the third card lands strictly between them, **Call Outside** if it lands outside them. A card matching either one loses.
- **Passes:** Sal gives you a few for the whole Walk Out. A Pass throws away a pair you don't like.
- **Exit items:** your rig and charms don't apply at the door, except these. Stan's Medal: +1 Pass. House Key: one win counted. Sal's Pen: one mood calmer. Peek with Card Mechanic: one look at the next card before you call. Count Book: call odds from the cards left in Sal's deck. Strategy Card: shows the best move.
- **Get W wins:** you walk out with everything. Win.
- **Take L losses:** Sal cuts you off. The run ends (Cut Off) and the money is gone.
- **Turn Back** (the reverse scram): between any two calls you can give up the attempt and go back to the floor with your money. Costs +15 Heat, wins so far are lost, and Sal's mood is one step worse next time. Not after a Peek, until you've called. You can try again at a later node boundary: Scram stays shut until you finish another node, even across the rope into the next act and through a reload. Backing out of the take-home choice before any call is free and doesn't count.
- **Odds on screen:** each call's chance on the pair in front of you, and your exact chance of getting out from here with best play (from the In-Between solver, counting your Passes and Peeks).

Sal gets harder the more you try to carry out (your take-home, below). Each band includes its top: exactly 1.5× is still Annoyed. Sal's Pen (the boss charm for beating Sal) starts every Walk Out one mood calmer, never below Annoyed; with a Turn Back the two cancel out.

| Take-home vs. house price | Sal's mood | Format | Sal's Passes | Never passes | Best play |
|---------------------------|------------|--------|--------------|--------------|-----------|
| 1× – 1.5× | Annoyed | Win 3 before losing 2 | 2 | 65% | 75% |
| 1.5× – 2× | Sore | Win 5 before losing 2 | 2 | 41% | 52% |
| 2× – 4× | Furious | Win 4 before losing 1 | 2 | 24% | 33% |
| 4× – 8× | Calls upstairs | Win 5 before losing 1 | 1 | 16% | 21% |
| 8× + | Calls Gaetano | Win 6 before losing 1 | 0 | 11% | 11% |

With Call Outside the better call wins about 70% of the time, so the formats run longer than a coin-flip game would need, and from Furious on one miss ends it. At Calls Gaetano, Gaetano deals. Before In-Between (M2–M4), each round was one blackjack hand, roulette spin or slot pull of the player's choosing; best play got out 72% / 54% / 35% / 21% / 13% by mood, so the new ladder keeps the same odds. The intent hasn't changed: leaving just over the line is a fair fight, leaving with a fortune is a legendary feat, and Turn Back makes every loss the player's own choice to push on.

#### Take-home

When your net worth is past the Annoyed band, scramming first asks how much you're trying to carry out. Sal's mood follows that amount, not your net worth.

- **Options:** the top of each band below yours (1.5×, 2×, 4×, 8× the house price), plus everything. At $1.1M on a $250k house: $375k (Annoyed), $500k (Sore), $1M (Furious) or $1.1M (Calls upstairs).
- **On screen:** each option shows Sal's mood, the format, your chance of getting out, the money left behind and the milestones it costs.
- **Get out:** you leave with the take-home. The rest stays with the casino, taken from cash first, then the safe deposit box.
- **Cut Off:** everything is gone, as before.
- **Turn Back:** you keep every dollar. Sal's next mood follows your next take-home, one step worse per Turn Back.
- **Sal's Pen:** moods shift one step calmer. When two options land on the same mood, only the larger amount is offered, so with the pen a take-home up to 2× is Annoyed and needs no choice.
- **Not yet:** backing out of the choice before the first call is free. At dawn there's no backing out.
- **Milestones:** leaving money behind forfeits every High Water milestone above your take-home. Taking everything keeps the usual rule.
- **Tutorial door:** no choice. Sal is always Annoyed.

Sal: "You came in here for a house. I'm offering you a house. Now you're telling me you want a swimming pool?"

The choice removes the reason to burn money in shops before scramming: leaving it behind does the same thing in one step, and the player sees what it costs.

### Staying for milestones

Players who keep playing chase **High Water** milestones. Each one is recorded the moment you reach it, but only awarded if you get out with the money (through the Walk Out or by beating Gaetano at dawn). Money left behind at the Walk Out takes the milestones above your take-home with it.

| Milestone | Reward |
|-----------|--------|
| $1,000,000 | Rare feat (new rare items in the pool) |
| $2,000,000 | Legendary feat |
| $5,000,000 | Legendary feat + character |
| $10,000,000 | Legendary feat + stamp for every charm held |
| $25,000,000 | Secret feat |
| 2× / 5× / 10× house price | Tier-relative feats, so lower tiers have milestones too |

Milestone dollar amounts stay the same at every tier. Reaching $1M on the Starter Home is a 4× run; at the Estate it's the house price.

**Burnout feats** are the exception: two feats that pay only if you hit it big and then crash.

| Feat | Condition | Unlocks |
|------|-----------|---------|
| Icarus | Reach $1M (or 4× the house price), then end the run Busted or Cut Off | Wax Wings (charm): +1 Mult on all wins while above 2× the house price |
| Flameout | Get Cut Off while Sal is at Calls Gaetano | Ashes (drink): set Heat to 0, lose 10% of bankroll |

### Dawn

If you're still in the casino after Act 3 row 10, there's no more scramming. The night ends at Gaetano's table.

- Beat Gaetano's table and you walk out with everything. Sal doesn't stop someone who just beat Gaetano.
- Markers are repaid automatically from your cash.
- If net worth ≥ house price, you win. Surplus converts to bonus Clout, and milestones are awarded.
- If cash can't cover the markers, the sucker is **Collected** (see [10](10-gaetano-and-story.md)) and earns a small Clout payout.

As built in M3: markers come out of cash first, then the safe deposit box. Below the house price after that, the night ends at sunrise, short. At the price without beating Gaetano, Sal stops you at the door for a Walk Out with no Turn Back.

Staying to dawn pays the most (boss charm, boss feats, Gaetano Respect), so scramming is always a real trade-off.
