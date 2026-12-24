# 08 — Run Items

Everything you collect during a single night. All of it is lost at dawn; the meta layer ([09](09-meta-progression.md)) decides which items can show up.

> **Scope**
> - **MVP:** about 40 charms (common to rare, few legendaries), about 15 rig items per game, 8 drinks, 3 favors, Stan's Bar with its 3 items, the Gift Shop, reward picks.
> - **Later:** the full 150 charms, more favors. (Made and infernal items are built; see below.)
> - **Expands via:** every item is a data entry plus hook handlers. See [14](14-expansion-points.md).
>
> **Built in M3:** 45 charms (26 any-game, 8 blackjack, 7 roulette, 4 slots; 6 of them boss charms), 15 items per game, 8 drinks. Charm slots (6) and active slots (3 per game) are enforced: a reward or purchase into a full slot asks which owned item to swap out, and an encounter gift that doesn't fit is skipped with a note. Most items were rescaled so one item adds about 3–10 points of return at minimum bets; the per-item numbers are in [15](15-balance-report.md). Favors weren't built until M4.
>
> **Built in M4:** feat-locked items (see [09](09-meta-progression.md#feats)), Wax Wings (charm) and Ashes (drink), and four Favors at Gaetano's Booth. Gift Shop stock, rewards and drinks come from the profile's open pool.

## Item families

| Family | Slots | Where it lives |
|--------|-------|----------------|
| Charms | 6 (expandable to 8) | Passive, all games |
| Rig items | Per game (Shoe ≤ 15 cards, Wheel ≤ 3 mods per pocket, Reels 15–30 stops) | One game each |
| Moves / Chips / Controls | 3 per game | Active, charges per session. In M3, slots Mults share these 3 slots |
| Drinks | 3 | One use |
| Favors | 1 | One use, from Gaetano |

## Rarity

| Rarity | Color | Notes |
|--------|-------|-------|
| Common | Ivory | Simple, small effects |
| Uncommon | Green felt | Conditional or synergy pieces |
| Rare | Blue neon | Build-defining |
| Legendary | Gold | Rule-breaking. Mostly from bosses and high Respect |
| Made | Black and red | Gaetano-only items. Powerful, always with a cost |

## Tags

Items carry tags so charms can reference them and so the UI can filter:

- **Game**: Blackjack, Roulette, Slots, Poker, Any. Items with a `poker` version (Shoe Cards, Peek, Burn and a few others) also play at Three Card Poker: the shared deck in [17](17-sal-carmine-games.md)
- **Cheat**: adds Heat when it triggers
- **Debt**: interacts with markers
- **Night**: cares about the clock
- **Streak**: cares about consecutive wins or losses
- **Comp**: interacts with comps and rewards

## Charms

The full target is 150+ charms (see [09](09-meta-progression.md)). The tables list every charm built in M3 with its built numbers (`src/content/charms.js` and `src/content/items/`), plus planned charms marked †. When a number here and the code disagree, the code is right and this doc is stale.

"Per bet", "per winning bet" and "per round" mean different things at roulette, where one spin settles several bets. There, any-game charms and drinks that change payouts fire once per spin, and only when the spin made money. Refunds together never take a spin above $0. See [05](05-roulette.md#rounds-bets-and-triggers).

### Any game

| Charm | Rarity | Effect |
|-------|--------|--------|
| Rabbit's Foot | Common | Half the first losing bet each session is refunded. Roulette: on the first spin that loses money, half its first losing bet, up to that spin's loss |
| Lucky Penny | Common | Each winning round gets +$ equal to an eighth of the table minimum |
| Pinky Ring | Common | +0.25 Mult on wins of 5× table minimum or more. Roulette: the spin's base winnings, once per spin that made money |
| Troll Doll | Common | +0.5 Mult on the first winning round of each session |
| Gold Cufflinks | Common | +0.1 Mult on every win |
| Players Club Card | Common | Seat fees halved |
| Cheap Cigar | Common | −3 Heat once per losing round after refunds |
| Four-Leaf Clover | Uncommon | Every third winning round gets ×1.5 Mult |
| Whale Watch | Uncommon | Comps count your action ×1.5 |
| Cool Head | Uncommon | Heat drops 5 per node moved, not 2 |
| Grandma's Rosary | Uncommon | After 3 losing rounds in a row, the next win gets ×1.5 Mult |
| Casino Matchbook | Uncommon | Gift Shops stock 1 extra charm |
| Two-Dollar Watch | Uncommon | Sessions last 2 extra rounds (up to the hard cap) |
| Hot Hand | Uncommon | +0.1 Mult per winning round in a row, resets on a loss |
| Comeback Kid | Uncommon | While bankroll is below the act's starting amount, +0.3 Mult |
| Mirror Shades | Rare | Heat never goes above 74. Active cheats are allowed only when their full cost fits under 74 |
| Loaded Dice | Rare | ×1.5 Mult on wins of 10× table minimum or more. Roulette: the spin's base winnings, once per spin that made money |
| Silver Dollar | Rare | +1 reward option after every table |
| Velvet Glove | Rare | Each winning round gets +$ equal to a third of the table minimum (Cheat, +1 Heat each time) |
| The Big Score | Rare | ×1.5 Mult on bets of 20%+ of your bankroll |
| Snowball | Uncommon | +0.05 Mult for the night on each round won with at least twice your last bet at that table, up to +1 |
| Ice Swan | Uncommon | +1 Mult on every win. Loses 0.1 at each stop, then leaves its slot |
| Souvenir Map | Rare | +0.1 Mult for each different game you finish a table ahead at tonight |
| Carry-On | Rare | +0.1 Mult for each owned item that only works at other games, up to +0.5 |
| Understudy | Rare | A second copy of your newest charm that works through hooks. Skips Cheat and Made charms and ones that change table rules |
| The Rolex † | Rare | Once per act, move to a neighboring node on the same row instead of moving up |
| Counterfeit Chips † | Rare | 10% of each bet is fake: if lost, you keep it (Cheat, +1 Heat per loss) |
| Double or Nothing † | Rare | Every 5th win is doubled, every 5th loss is doubled |
| Comp Card † | Common | Comp thresholds 20% lower |
| Gaetano's Business Card † | Made | Markers have no vig. Gaetano expects a Favor later |

**Charms that change over the night** live in `src/content/items/nightlong.js`. Their size is kept on the owned item, so it carries between tables, and the item lists show it (Souvenir Map · +0.2 Mult).

### Boss charms

Offered as a choice of 1 of 3 after beating a boss.

| Charm | Rarity | Effect |
|-------|--------|--------|
| Sal's Pen | Legendary | +0.1 Mult on every win. Sal starts every Walk Out one mood calmer |
| Pit Pass | Legendary | Heat gains are halved, active cheats included |
| Comp King | Legendary | Comp ratings one tier higher, seat fees waived |
| Diamond Cufflinks | Legendary | ×1.25 Mult on every win in the last 2 rows of each act |
| Black Pearl | Legendary | ×1.5 Mult on every win at High Roller and boss tables |
| The Countess's Ring | Legendary | Seat fees waived, and the Booth clears Heat for free |
| Carmine's Ledger | Legendary | Markers take no vig |
| Brass Knuckles | Legendary | +0.2 Mult on every win |
| Carmine's Cigar | Legendary | One more pick at every item table |

Carmine's three come from his Back Room table on Estate nights. Diamond Cufflinks count the last 2 rows of the Penthouse's 5 (rows 4–5).

### Blackjack

| Charm | Rarity | Effect |
|-------|--------|--------|
| Dealer's Friend | Common | Dealer shows hole card on 10% of hands |
| Lazy Dealer | Common | Shoe penetration 90% |
| White Flag | Common | Late surrender at every table: give up a hand for half the bet back |
| Splitsville | Uncommon | Split hands that both win get ×2 Mult |
| Natural Talent | Uncommon | Blackjacks pay 2:1 |
| Count Book | Uncommon | Shows the Hi-Lo running and true count at the table, and the pit shoe's true count on each blackjack table on the map (an aid, P1) |
| Soft Touch | Uncommon | Dealers stand on soft 17, Sal and Gaetano included |
| Card Mechanic | Rare | +1 charge on every Move you own |
| Five-Card Charlie | Rare | 5-card hands under 22 win automatically |
| The Professor † | Rare | Shows the best play including your rig and the true count |

**Shoe Cards at dawn.** Each Shoe Card has an Italian twin that joins Gaetano's mazzo at dawn: Asso d'Oro, Sette Bello, Sette di Coppe (a two-card 7½ pays 4 to 1), Fante di Ferro, Re di Coppe. The rest share the shoe effect ([16](16-italian-cards.md)).

**Legendary cards.** Gold-ink Shoe Cards with a mazzo face too. None start in the pool.

| Card | Effect | Source |
|------|--------|--------|
| The Devil's Ace | Winning hand holding it: ×2 Mult. Wild at dawn | Introductions |
| Stan's Lucky Seven | A bust holding it gets the bet back | Feat: Out the Door |
| Sal's Marked Queen | Dealt on the opening deal, the hole card shows. At dawn, Gaetano's card shows | Beat Sal without a Move |
| Valentina's Black Queen | First losing hand holding it at each table: whole bet back | Beat Valentina |
| La Matta Nera | Wild: any value 1–11, whichever gives the best total. A second wild at dawn | Feat: Home Again |

### Roulette

| Charm | Rarity | Effect |
|-------|--------|--------|
| Red Dress | Common | Red bets get +0.15 Mult |
| Lucky 17 | Uncommon | 17 gets +2 weight on every wheel, like a free Magnet with no Heat |
| Neighbors | Uncommon | The first straight-up bet you place each spin also pays 1:1 if the ball lands next to its number |
| Déjà Vu | Uncommon | Straight-up wins on last spin's number get ×3 Mult |
| Zero Tolerance | Rare | On 0 and 00, outside bets are returned instead of lost |
| The Physicist | Rare | Magnets give +3 weight per level instead of +2 |
| Single Zero | Rare | 00 is taped over: the ball never lands there |
| Croupier's Wink † | Common | Reveals the croupier's sector at each table |

### Slots

| Charm | Rarity | Effect |
|-------|--------|--------|
| Coin Cup | Common | Each losing pull refunds 10% |
| Loose Machine | Common | Slot wins pay ×1.05 |
| Lever Arm | Rare | +1 Nudge charge per session |
| Wild Card | Rare | +1 Wild on the middle reel |
| Fruit Salad † | Uncommon | Cherries, Lemons and Clovers all count as the same symbol |
| Jackpot Fever † | Rare | Jackpot meter grows 3× faster |

Slots Mult items (Cherry Picker, Tenth Pull, One-Armed Bandit and others) are in [06](06-slots.md).

### Craps

Built in M5 with the game ([07](07-more-games.md#craps--back-alley-dice)). `src/content/items/craps.js`. The Dice are a new family; Dice Control and Sticky Die are Moves and share the active slots.

| Item | Family | Rarity | Effect |
|------|--------|--------|--------|
| Shaved Die | Dice | Common | One die favors a face you choose at the table (between points); each level makes it about 20% likelier. Cheat: +1 Heat when both dice show it. Levels at Stan's Tune-Up |
| Matched Pair | Dice | Rare | The second die is shaved like the first |
| Dice Control | Move | Uncommon | 1 use per session: set one die before you throw |
| Sticky Die | Move | Rare | 1 use per session: the first seven-out is thrown again |
| Golden Pip | Charm | Common | +0.25 Mult on a roll's winnings when a 6 shows |
| Boxcars | Charm | Common | The Field pays 3 to 1 on a 12 |
| Yo-Leven | Charm | Common | A come-out 11 pays 2 to 1 on the Pass Line (and a new Come bet) |
| Shooter's Cut | Charm | Common | At a seven-out, half a table minimum back per point made, up to the roll's loss |
| The Wrong Way | Charm | Common | Don't Pass wins on a come-out 12 |
| Snake Charmer | Charm | Uncommon | The Field pays 5 to 1 on a 2 (feat: Snake Eyes) |
| Big Six, Big Eight | Charm | Uncommon | Place 6 and 8 pay 7 to 5 |
| Full Odds | Charm | Uncommon | Odds up to 5× the Pass Line |
| Cold Dice | Charm | Uncommon | +0.25 Mult on a seven-out roll's winnings |
| Hot Shooter | Charm | Uncommon | +0.25 Mult per point made since the last seven-out, up to +1 (feat: Hot Roll) |
| Hard Times | Charm | Rare | Hardways pay 11 to 1 and 9 to 1 (feat: The Hard Way) |

The builds they make: a Shaved Die on 6s with Golden Pip and Boxcars; on 1s with Matched Pair and Snake Charmer (the Field); on 2–5 with Hard Times and Dice Control (hardways); Hot Shooter with Full Odds and Sticky Die (a long roll); The Wrong Way with Cold Dice (against the shooter).

### Made and infernal items (as built, M5)

Both arrive with corruption ([10](10-gaetano-and-story.md#corruption)), not Respect.

**Made** charms (corruption stage 2). They never roll in rewards or the Gift Shop. The Booth offers one, one a visit, at $8,000 × the act and stakes price.

| Item | Upside | Cost |
|------|--------|------|
| Family Ring | ×1.5 Mult on every win | Heat gains are doubled |
| Blood Marker | Markers take no vig | Seat fees are doubled |
| The Handshake | +0.5 Mult | Comps one tier lower |
| Signed Contract | +2 reward picks | +10 Heat at the start of each act |

**Infernal** rig items (corruption stage 3): rare, one per game, tagged `infernal` and `cheat`. Each adds +1 Heat whenever it triggers.

| Item | Game | Effect |
|------|------|--------|
| Sulfur Match | Blackjack | ×1.5 Mult on a 21 |
| Number of the Beast | Roulette | The ball leans toward 6 (two Magnets' worth); pays only if you bet on 6 |
| Brimstone Reel | Slots | +1 Wild on the middle reel; winning pulls get +0.25 Mult |
| Devil's Third | Poker | ×2 Mult on trips or a straight |
| Hellfire Dice | Craps | Each pair rolled adds +1 Mult to the next winning roll (stacking); +1 Heat per pair spent |

## Drinks (consumables)

Bought at the Bar and shops, found in Encounters. Use any time outside a resolving round.

| Drink | Price | Effect |
|-------|-------|--------|
| Espresso | $150 | +2 rounds this session (up to the hard cap) |
| Club Soda | $150 | −10 Heat |
| Martini | $300 | Next 3 wins get +1 Mult |
| Whiskey Sour | $300 | Next loss is refunded. Roulette: on the next spin that loses money, its first losing bet, up to that spin's loss |
| Champagne | $500 | Next reward pick gets +1 option and +1 rarity tier |
| Long Island | $400 | Next bet: ×3 Mult if it wins, lose double if it loses |
| Bloody Mary | $250 | Recharge all Moves / Chips / Controls |
| Gaetano's Grappa | — | Made. +5 Respect. Gaetano remembers who drank with him |

## Favors

Granted by Gaetano at the Booth or in Encounters. One held at a time. Each one says what he'll want later.

| Favor | Effect | Cost |
|-------|--------|------|
| A Word with the Pit Boss | Set Heat to 0 | Run an errand (Encounter) next act |
| Friendly Dealer | Next blackjack session: Peek is unlimited | −10 Respect if you win over $X |
| Lucky Table | Choose the game and quirk of your next table node | 10% of that session's winnings |
| Extension | Skip the next Velvet Rope check | +50% vig at dawn |
| The Fix | One roulette spin lands on your chosen number, for a limited win | Lose a random charm at the next rope or dawn |

**As built (M4).** Each Booth visit offers two of four Favors (`src/content/favors.js`), free to take, one held at a time. The held Favor shows in the status block. Extension isn't built. The careful sim bots (Skilled, Bold, Expert) take Favors; Casual and Random don't.

| Favor | Now | Later |
|-------|-----|-------|
| A Word with the Pit Boss | Heat to 0 | Next Encounter is his errand, and the bag can't go back. Never reach one: Respect −5 |
| Friendly Dealer | Next blackjack table: Peek costs no Heat, can't get you caught | Finish that table over 10× the minimum ahead: Respect −10 |
| Lucky Table | Next table: surrender and DAS at blackjack, La Partage at roulette, wins ×1.1 at slots, Jack-high qualifier at poker | Gaetano takes 10% of that table's winnings |
| The Fix | One use at a regular or High Roller roulette table: name a number and that spin lands on it. The spin wins up to 5× the table minimum | Next rope or dawn: Carmine takes a random charm. Unused, it expires at the rope and costs nothing |

**The Fix's limit** (`FIX_CAP`) covers the whole spin after every bet and item. It pays by the table minimum, so a High Roller table is worth waiting for, and the rope is the deadline.

## Shops

See [03](03-economy.md) for pricing. Stock per Gift Shop:

- 3 charms (one guaranteed to match a game you've built into)
- 1 item for each game open tonight, plus 1 for the act's boss if his game is closed ([02](02-run-structure.md#tonights-games))
- 2 drinks
- Remove service, reroll button

## Stan's Bar

The Bar is run by Stan (the real San Gaetano, see [10](10-gaetano-and-story.md)). His services are cheap and honest, and none of them add power to cheat with:

- Drinks
- Lower Heat by 15 (cheaper than Gaetano's Booth)
- Upgrade one rig item
- Remove one slot symbol
- Advice: which nodes ahead are cold, and real odds on your current rig

Rare items only Stan gives:

| Item | Effect |
|------|--------|
| Strategy Card | Pocket basic-strategy chart for blackjack (also sold in the Gift Shop) |
| Stan's Medal | +1 Pass when Sal deals In-Between: the Walk Out and the Last Stand (was the Back Office until doc 17) |
| House Key | Your Walk Out attempt starts with one win already counted. Chance Stan offers it per Bar visit: tier 1 20%, tier 2 10%, tier 3 5%, tier 4 2% |

## Reward picks after tables

After every table session you choose from:

- A rig item for **that table's game** (most common)
- A charm (about 1 in 4 picks)
- Cash bonus (2–6× table minimum since P1; 1–4× in M3, 10–30× before)
- Skip (gain a small amount of Clout instead)

Cash tables pay a cash comp instead of this pick (1–4× the minimum by rating). See [02](02-run-structure.md#cash-tables).

## Design rules for items

1. Every item should change a decision. "+5% payouts" is filler; "bets of 20%+ of your bankroll get ×1.5" changes how you bet.
2. Cross-game charms should reward having more than one rig, so dabbling has value.
3. Cheat items are the strongest per slot, paid for in Heat.
4. Show the math. Hovering an item shows its expected effect on the current table when possible.
