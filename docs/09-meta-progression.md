# 09 — Meta Progression

The goal is a long, generous unlock path closer to Balatro than Slay the Spire: a large collection that fills in through play, many characters to master at every house tier, and a steady drip of new things for dozens of hours. Nearly every run should open up something.

> **Scope**
> - **MVP:** Clout, the first ~30 Black Book nodes (Shoe, Wheel, Reels and Hustle branches), feats and the collection screen, 3 archetypes (The Regular, The Ex-Dealer, Nonna Rosa), the Respect counter, High Water milestones.
> - **Later:** house tiers 2–4 and Deeds, the Family and House branches, the other 9 archetypes, stamps, Terms, challenges, daily run.
> - **Expands via:** archetypes, feats, Black Book nodes, challenges, Terms. See [14](14-expansion-points.md).

## Layers at a glance

| Layer | What it gives | How you earn it |
|-------|---------------|-----------------|
| Collection | Charms, rig items, drinks, games, node types | Feats (in-run achievements), first discoveries |
| Characters | Different starting kits and rules | Feats and wins |
| House tiers | Difficulty ladder, per character | Win the tier below with that character |
| The Black Book | Permanent bonuses and options | Clout (meta currency) |
| Gaetano's Respect | Family branch, Made items | Respect earned in runs |
| Corruption | The Havoc's look and music, infernal content, the secret ending | Suckers who walk out winners (see [10](10-gaetano-and-story.md)) |
| Terms | Difficulty beyond tier 4 | Win tier 4 |
| Challenges | Fixed-rule runs | Feats, completing other challenges |

## Content targets (full game)

| Content | Count at launch | Unlocked at first boot |
|---------|-----------------|------------------------|
| Charms | 150 | ~50 |
| Shoe Cards | 50 | ~15 |
| Wheel mods + chips | 50 | ~15 |
| Reel symbols + slot items | 50 | ~15 |
| Moves / controls | 30 | ~9 |
| Drinks | 25 | ~8 |
| Favors | 15 | ~5 |
| Characters | 12 | 1 |
| Games | 3 base + 5 later | 3 |
| Bosses | 10 | 3 |
| Encounters | 60 | ~25 |
| Challenges | 20 | 0 |

The first-boot set is chosen so early runs are coherent: plain, readable items with obvious effects. Synergy pieces and rule-breakers come later.

**Early runs should feel like a real casino**, frequent disappointment included. So:

- Enhancements (Shoe Card stickers and the like) start almost entirely locked. Only Loyal is available.
- Starting items are small: modest refunds, small flat bonuses, basic rule upgrades.
- The tension and the bending of odds arrive gradually as the collection grows.

Guard rails so early disappointment doesn't turn into quitting:

- The tutorial is generous and ends on a good moment.
- Several feats trigger from losing (bust in Act 1, lose a big bet), so a bad night still shows progress.
- Clout from peak bankroll means a run that spiked and then crashed still pays.
- Target: every one of the first 10 runs opens at least one new thing.

## 1. Collection and feats

### Collection screen

- A ledger (styled as a casino's "player file" on you) with a page per category.
- Each entry is one of:
  - **Locked**: silhouette and a hint ("Win a hand with three 7s").
  - **Unlocked, undiscovered**: in the pool, but you haven't seen it yet. Shown as "?".
  - **Discovered**: full card art and text.
- Discovered items show a **stamp** for each house tier you've won with it in your build (Balatro's stake stickers). Collecting stamps is a long-tail goal.

### Feats

A feat is an in-run achievement. Completing it adds one or more items to the pool immediately (it can show up later that same run).

Sample feats:

| Feat | Unlocks |
|------|---------|
| Win a blackjack hand with three 7s | Lucky Seven (Shoe Card) |
| Win a hand with 6+ cards | Five-Card Charlie (charm) |
| Win both hands of a split three times in one run | Splitsville (charm) |
| Get a blackjack with a Gilded Ace | Gaetano's Ace becomes possible from bosses |
| Hit the same straight-up number twice in one session | Lucky 17 (charm) |
| Win 5 roulette spins in a row | Hot Sector (wheel mod) |
| Reach Magnet level 5 on a pocket | Loaded Wheel (wheel mod) |
| Hit a straight-up number on 00 | Black Hole (wheel mod) |
| Win on 5 paylines in one pull | Full House (slot item) |
| Trigger free spins twice in one session | Gaetano's Gold machine |
| Hit the Havoc Jackpot | One-Armed Bandit (charm) |
| Finish a session with Gold comps at every game type in one run | Comp Card+ (charm) |
| Reach Heat 90 and survive the act | Mirror Shades (charm) |
| Finish a run with 0 Heat at every Velvet Rope | The Choirboy (character) |
| Owe Gaetano more than $100,000 at once | Gaetano's Business Card (charm) |
| Repay all markers before Act 3 | Respect +10, "Good for It" encounter |
| Lose $50,000 in one bet | Long Island (drink) |
| Win $100,000 in one bet | The Big Score (charm) |
| Bust out in Act 1 | Comeback Kid (charm) — a consolation for bad first runs |
| Beat Sal the Pit Boss without using a Move | Card Mechanic (charm) |
| Beat Countess Valentina with only outside bets | Red Dress+ (charm) |
| Play 50 slot pulls in one run | Old One-Arm machine |
| Visit 5 Bars in one run | Bloody Mary (drink) |
| Own 3 Cheat items at once | Velvet Gloves (charm) |
| Scram past Sal while he's Furious or worse | The Accountant (character) |
| Scram past Sal on the first try with under 1.1× the house price | Rabbit's Foot+ (charm) |
| Get sent back to the floor by Sal, then scram later the same night | Second Wind (drink) |
| Win a run with no charms | Challenge: "Naked" |

### High Water milestones

Separate from regular feats: big ones for staying past the house price and still getting out with the money. See [02](02-run-structure.md) for the full list ($1M, $2M, $5M, $10M, $25M, plus 2×/5×/10× the house price). These hold most of the rare and legendary content that can't be found any other way, so greedy play has its own unlock track.

Rules for feats:

- Feats are visible in the Collection as hints, so players can chase them.
- Many feats come from failure or odd play, so even a bad run makes progress.
- No feat should require grinding counts across many runs (except the long-tail stamps).

**As built (M4).** 22 feats (25 with the poker feats from doc 17) in `src/content/feats.js`, checked after rounds, cheats, tables, ropes, Bar visits and the night's end. Feats, seen items and the run history live in the profile (`havoc:profile:v2`).

**After the first playtests.** Feats are noted quietly during the night and revealed on the ending card. A night keeps at most 3 new feats (`FEAT_CAP`), in the order they happened, except that Out the Door and Home Again always make the cut. The rest are listed as not kept and can be done again on a later night. Kept feats open their items from the next night, not the same one. Six feats that fired on most first nights got harder (marked * below).

| Feat | Hint | Unlocks |
|------|------|---------|
| Twenty-One the Hard Way * | Three winning 21s of three or more cards in a night | Lucky Seven |
| Five and Alive | Win holding five or more cards | Five-Card Charlie |
| Both Barrels | Win both split hands twice in a night | Splitsville |
| Back to Back | Blackjacks on two hands in a row | Natural Talent |
| Clean Hands * | Beat Sal by 5× his minimum without a Move or a cheat | Card Mechanic |
| Same Number Twice | Two straight-up wins at one table | Lucky 17 |
| Going Green | Win a straight-up bet on 0 or 00 | Single Zero |
| Hot Wheel * | Five roulette wins in a row | Hot Sector |
| Lit Up * | Four or more paylines in one pull | Full House |
| On the House | Trigger free spins | Wild Card |
| Due * | Win after twelve losing pulls in a row | One-Armed Bandit |
| Flush Hour | Play three flushes or better at poker in a night | Flush Pin |
| Nothing Doing | The poker dealer fails to qualify three hands in a row | The Low Bar |
| Trips | Three of a kind at poker | Triple Crown |
| The Big One | Win 20× the minimum in one round | The Big Score |
| Bad Beat | Lose 20× the minimum in one round | Long Island |
| Sleight of Mind | Three different cheats in one night | Velvet Glove |
| Marked Man | A rope or dawn at 75+ Heat | Mirror Shades |
| Bar Crawl * | Four Bar visits in one night | Bloody Mary |
| Early Night | Go broke on the Main Floor | Comeback Kid |
| Icarus | Reach $1M (or 4× the house), then lose it | Wax Wings |
| Flameout | Cut off while Gaetano runs the Walk Out | Ashes |
| Out the Door | Scram | Stan's Lucky Seven (legendary) |
| Home Again | Win at dawn | La Matta Nera (legendary) |
| Small Change | Get Collected | Nothing yet (Clout only) |

- "Own 3 Cheat items" became "use three different cheats": only two items carry the Cheat tag so far.
- The first-boot pool holds everything tagged `start`: 73 of 130 items, 5 of 8 drinks. Feat items, boss charms, build items and the legendary cards start locked.
- From a fresh profile, bots now do 1.5–2.7 feats a night and keep 1.4–2.1 (no single feat above 35% of nights). Before the cap and the harder six it was 3–5, with the easy six firing on most first nights ([15](15-balance-report.md)).
- Free Play still offers every item.

**Collection screen (M4).** Title → Collection, or Night → Collection. Tabs: Charms, Blackjack, Roulette, Slots, Poker, Drinks, Feats, Suckers, Record. Locked entries show a silhouette and their feat's hint; unlocked but unseen entries show "?". Stamps wait for house tiers.

## 2. Characters (sucker archetypes)

Every run is a new sucker: a randomly generated person (name, job, the house they lost, one line of backstory) who is hopelessly underwater. The character you pick is their **archetype**, which works like a Balatro deck: it changes the starting kit and one or two rules, and each archetype has its own house tier progress.

**MVP:** The Regular plus 2 other archetypes. The rest come after the core loop works.

**As built (MVP three).** Pick at the shrine; the default is The Regular, and the profile (`src/meta/profile.js`) remembers your last unlocked pick. The kit and starting Heat are granted once, when you light the candle, so Gaetano's Offer and later rewards never hand you a copy. The tutorial is always Frankie as a Regular.
- **The Ex-Dealer** unlocks when you finish ahead at Sal’s Act 1 table without getting caught.
- **Nonna Rosa:** unlocked at 30 paid slot pulls across nights. Free spins, the tutorial, free play and Walk Out pulls don't count. Each night reports its own running total, so a reload never counts a pull twice. Clover symbols aren't built yet, so she starts with Nudge and the V Line. The ban is applied when maps are drawn: High Roller tables on her maps roll roulette or slots.
- A Regular night with the same seed is unchanged, whatever the profile holds.

The generated identity is flavor only. Gaetano and the encounters refer to the sucker by name, and the results screen tells their story ("Denise Albright, dental hygienist, lost a two-bedroom in Henderson to a slot machine called Pharaoh's Fortune").

| Character | Start | Rule twist | How to get |
|-----------|-------|------------|------------|
| The Regular | $10k, nothing else | — | Default |
| The Ex-Dealer | Peek Move, Count Book | Blackjack is always open. Starts with 15 Heat | Beat Sal at his Act 1 table |
| Nonna Rosa | Nudge, V Line | Slots are always open. No High Roller blackjack on her maps | 30 paid slot pulls total |
| The Physicist | 1 Magnet, wheel view | Roulette sessions 6 spins | Reach Magnet level 3 |
| The Accountant | Odds Calculator, cheaper shops | Can't take markers | Scram feat (above) |
| The Magician | Swap and Stack Moves, Velvet Gloves | Heat decays 1 per node (not 2) | Own 3 Cheat items at once |
| The Bachelor | $15k, a Long Island | Every Bar visit costs $500 extra | Event: "The Bachelor Party" |
| The Choirboy | Club Soda ×3 | Can't use Cheat items | Zero-Heat ropes feat |
| The Widow | Grandma's Rosary, Comeback Kid | Starts at $7,500 | Lose 10 runs |
| The Influencer | Every win of 10×+ gives Clout | Bets visible to security (+50% Heat) | Win 3 runs |
| Gaetano's Nephew | Credit line ×3 | Gaetano's vig is 50% | Respect 50 |
| Lady Luck | Random legendary charm | Random character twist each run | Win tier 4 with 5 characters |

## 3. House tiers per character

- Each character starts at tier 1.
- Winning tier N with a character opens tier N+1 for that character.
- The character select screen shows the highest tier won with a stamp, as in Balatro.
- First win at each tier with any character gives a **Deed** (used for keystone Black Book nodes).

**As built (M5).** All four tiers. The profile keeps each character's highest tier won (`tierWins`); older profiles count their past wins as Starter Home wins. A Deed comes with the first win at the Colonial, the Lake House and the Estate, with any character, so three of the four keystones can be bought (see [13](13-open-questions.md)). The ending card names a Deed and the house a win opens. Stamps on the character select wait.

12 characters × 4 tiers = 48 tier wins, plus Terms.

## 4. The Black Book (Clout tree)

The tree is presented as Gaetano's little black book of contacts: each node is a person who can help you. Nodes give permanent bonuses and new options.

### Clout earnings

| Source | Clout |
|--------|-------|
| Each node cleared | 2 |
| Each boss beaten | 25 × act |
| Peak bankroll | 1 per $10,000 of peak (tier-adjusted) |
| Feats completed this run | 10 each |
| Win | 150 × tier |
| Surplus at dawn | 1 per $20,000 over the house price |
| Skipped reward picks | 3 each |

Expected per run: 30–60 for an early loss, 100–150 for a strong loss, 300–700 for a win.

Full tree cost: about 12,000 Clout plus 12 Deeds, around 60–100 runs for a completionist.

**As built (M4).** `cloutFor()` in `src/meta/clout.js` follows the table, with peak and surplus measured against the night's house. The ending card lists each line. Bots earn about 110–120 Clout on a losing night and 360–470 on a win ([15](15-balance-report.md)). The tutorial pays nothing.

### Branches

Six branches, about 20–25 nodes each, 130 nodes total. Within a branch, nodes have prerequisites; cost rises per tier of the branch.

| Tier in branch | Cost |
|----------------|------|
| 1 | 20–40 Clout |
| 2 | 60–120 Clout |
| 3 | 150–300 Clout |
| Keystone | 1 Deed + 300–500 Clout |

#### The Shoe (blackjack)

- Basic-strategy hint upgrades
- Rule unlocks: Late Surrender, Double after Split, Re-split Aces
- Start each run with 1 random common Shoe Card
- Shoe Card capacity +3
- Count Book
- Enhancement odds up
- Keystone: **The Open Hand** — 1 table per act deals with both dealer cards face up

#### The Wheel (roulette)

- European Wheel appears more often → eventually default on Main Floor
- La Partage, En Prison
- Start with 1 Magnet
- Big Board (higher straight-up max)
- Croupier's Tell at every table
- Keystone: **The Engineer** — Magnet cap raised to 7

#### The Reels (slots)

- Base RTP +1% (×3 nodes)
- Start with +1 payline
- Nudge control from the start
- Jackpot seed +50%
- Remove a symbol at the start of each run
- Three contacts here open slots every night ([02](02-run-structure.md#tonights-games)). The branch header counts them
- Keystone: **The Repairman** — shows each cabinet's setting (Easy, Medium or Hard) at every slot bank ([18](18-slot-banks.md)). Was: choose your machine's twist

#### The Hustle (general)

- Starting bankroll +$1,000 (×3 nodes)
- Charm slots +1 (×2 nodes)
- Shop discounts
- Extra reward option after tables
- Reroll costs down
- Drink slot +1
- Keystone: **Old Friends** — start each run with a choice of 1 of 3 uncommon charms

#### The Family (Gaetano)

Requires Respect thresholds as well as Clout.

- Credit line +$5,000 (×3 nodes)
- Vig −5% (×3 nodes)
- Gaetano's Offer has a 4th option
- Favors cost less
- Made items appear in shops
- Keystone: **Made Man** — once per run, erase Heat and all markers (Respect −20)

#### The House (systems)

- Node types: Pawn Shop, Wedding Chapel, Lounge (Keno), Rooftop (high-risk event)
- New games in the map pool: Video Poker, Craps, Baccarat, Big Six, Keno (each also needs a feat to be discovered)
- Map preview: see one act ahead
- The Cage fee −5%
- Daily Run mode
- Keystone: **Comped Suite** — a free Bar visit at the start of each act

### Tree design rules

1. Early nodes add options more than raw power, so the game stays a challenge.
2. Flat power (starting bankroll, slots, RTP) is capped and spread out.
3. Every keystone changes how a run plays.
4. The player can see the whole tree from the start, with costs and prerequisites.

**As built (M4).** Title → Black Book. 28 nodes across the Shoe, Wheel, Reels and Hustle branches (`src/content/blackbook.js`), 20–300 Clout each, 2,860 in all. Buying a node needs one node from the tier below in the same branch. Each branch also has a keystone (400–450 Clout and a Deed). Nodes apply from the next night: kit items when the candle is lit, house rules at regular tables only (never a boss or the Walk Out). The tutorial plays without the book. The Family and House branches wait.

**Keystones as built (M5).**

| Keystone | Effect |
|----------|--------|
| The shift manager (Open Hand) | One regular blackjack table per act deals both dealer cards face up; its map line says so |
| The Engineer | Tune-Ups take a Magnet to level 7; the cap without him is 5 |
| The Repairman | Each cabinet's meter shows its setting |
| Old Friends | The first map opens with a choice of 3 uncommon charms from your pool, or none |


## 5. Gaetano's Respect

A separate track from Clout. Gaetano is the only one who remembers every night and every sucker, so Respect carries across runs even though the suckers don't. Earned by repaying markers, accepting his errands, drinking his grappa, beating bosses. Lost by refusing him, stiffing him, or losing at the Back Office.

Respect thresholds open the Family branch, Made items and the Gaetano's Nephew archetype. Story progress comes from corruption instead. See [10](10-gaetano-and-story.md).

**As built (M4).** Counted at the end of every non-tutorial night (`respectFor()` in `src/meta/clout.js`) and shown on the ending card and the Collection's Record tab. Nothing spends it yet.

| Event | Respect |
|-------|---------|
| Each boss beaten | +2 |
| Borrowed tonight and ended with no markers (not Collected) | +3 |
| Each loss in the Back Office | −2 |
| Collected at dawn | −5 |
| Favors left unpaid (see [08](08-run-items.md#favors)) | −5 or −10 |

## 6. Gaetano's Terms (post-game difficulty)

After winning tier 4, Terms layer on top of any tier. Each level adds a rule and keeps all lower ones. Higher Terms give more Clout and a Terms stamp on the character.

| Level | Term |
|-------|------|
| 1 | Velvet Ropes +10% |
| 2 | Vig 35% |
| 3 | One fewer reward option after tables |
| 4 | Start with 10 Heat |
| 5 | Shops 20% more expensive |
| 6 | Heat decay 1 per node |
| 7 | High Roller tables have two quirks |
| 8 | Table minimums ×1.25 |
| 9 | Bosses use 15% of bankroll as minimum |
| 10 | Blackjack pays 6:5 unless upgraded |
| 11 | Slots base RTP −3% |
| 12 | One charm slot fewer |
| 13 | Encounters have a chance to be a security sweep |
| 14 | No Bar on row 10 (random node instead) |
| 15 | Gaetano wants 10% of your winnings at dawn |

**As built (M5).** The levels and their wording live in `src/content/terms.js`; each rule is read where it applies in `src/run/run.js` and `src/run/map.js`.
- The shrine shows a Terms picker once the chosen character has won the Estate. You can pick any level up to one past the highest that character has won; the profile saves that as `termsWon` (the Terms stamp), per archetype.
- Each level adds +10% Clout, shown as its own line on the ending card.
- Level 3 never cuts the reward pick below one. Level 7 rolls a second, different harsh quirk at each High Roller. Level 10 leaves items that set their own blackjack pay (Natural Talent) alone. Level 11 scales the cabinet's pays by 0.97. Level 13 is a 1 in 4 roll on a separate RNG stream. Level 14 rolls the last row like any other row. Level 15 takes 10% of the night's gain over the starting bankroll, after markers are paid and before the house price is checked.
- With Terms at 0 nothing in the seeded draws changes, so old seeds and the sims play the same.

## 7. Challenges

Fixed-rule runs, Balatro-style. Each has a unique reward (usually a cosmetic or a special charm).

| Challenge | Rules |
|-----------|-------|
| Naked | No charms can be gained |
| One-Trick | Only one game type on the map |
| All In | Every bet must be at least 25% of your bankroll |
| Clean Hands | No Cheat items; Heat over 0 ends the run |
| Loan Shark | Start with $0 and a $10k marker at 50% vig |
| Last Call | Single act with tier 1 stakes from row 1 |
| Card Sharp | Shoe starts with 10 random Shoe Cards, blackjack only |
| Spin Cycle | Roulette only, wheel has triple zero |

## 8. Daily Run

A fixed seed per day with a fixed character and modifiers. Local leaderboard of your own attempts (no server). Optional: shareable result string.

## Pacing targets

| Runs played | Player should have |
|-------------|--------------------|
| 1–3 | 3–6 feats, 1 Black Book node, a sense of each game |
| 10 | First win likely, 2–3 characters, ~40% of collection |
| 30 | 6+ characters, tier 2–3 wins, all base games deep |
| 60 | Tier 4 wins, Terms started, most of collection |
| 100+ | Stamps, high Terms, secret ending, challenges |
