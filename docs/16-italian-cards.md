# 16 — Italian Cards and Legendary Cards

> **Status:** twins and the five legendary cards are built. Shady dealers wait for corruption Stage 2.
> **Why:** blackjack rig builds go quiet at Gaetano's dawn table, because Shoe Cards only live in the blackjack shoe. Skilled dawn wins fell from about 8% to 4% of nights when Sette e Mezzo replaced blackjack ([15](15-balance-report.md)).

## The idea in two parts

1. **Twin cards.** Every Shoe Card has an Italian twin. Carry the Shoe Card and its twin goes into Gaetano's mazzo at dawn, with a matching effect. No new item to find, no dead slot for three acts.
2. **Legendary cards.** A short list of gold cards that work in both decks and at the tables that block ordinary rig cards: the bosses, and later the shady dealers that come with corruption.

## Twin cards (from the Shoe Cards you own)

The mazzo has 40 cards: suits coppe, denari, bastoni, spade; ranks 1–7, Fante, Cavallo, Re. Face cards count ½. The Re di denari is already the wild card (La Matta), so no twin uses it.

| Shoe Card | Italian twin | Effect at dawn |
|-----------|--------------|----------------|
| Gilded Ace | Asso d'Oro (Ace of coins, gilded) | Winning hand holding it: +0.5 Mult |
| Silver Ten | Sette Bello (7 of coins) | Winning hand holding it: +1 table minimum |
| Lucky Seven | Sette di Coppe | Two-card 7½ holding it pays 4:1 (up from 3:1) |
| Iron Queen | Fante di Ferro (iron Jack of swords) | Losing hand holding it: half the bet back |
| Golden King | Re di Coppe, gilded | Winning hand holding it: ×1.5 Mult |

- The twin goes into the mazzo when you sit at dawn (`config.mazzoCards`, built by `mazzoCard()` in `src/content/items/index.js`). It joins the 40 cards on every deal, and the Shoe Card's own hooks apply to it, so most twins share the shoe effect. Sette di Coppe has its own dawn effect.
- Twins show on the Shoe Card's item card as a second line: "At dawn: Asso d'Oro, same effect."
- On the felt each twin has a metal tint (gold, silver or iron) and a ✦ mark, and its tooltip names it.
- Gaetano pockets one charm a hand and never touches cards, so twins are the dependable part of a dawn build.

## Legendary cards

Dark face, gold ink and a slow gold glow, on the item card and on the felt. Each one is a single item with two faces: a card in the shoe and a card in the mazzo. Later they'll be the only rig cards that work at **shady dealers** (below), where ordinary Shoe Cards are refused.

Every Shoe Card already goes back in on each shuffle, so Sal's reshuffle never cost you rig cards; the plan's "survive boss rules" point was moot.

| Card | Effect | Where it comes from |
|------|--------|---------------------|
| The Devil's Ace | A♠ in the shoe; wild Asso di spade at dawn. Winning hand holding it: ×2 Mult | High Roller legendary pick (Introductions) |
| Stan's Lucky Seven | 7♣ / 7 of bastoni. A hand holding it that goes bust gets the bet back | Feat: Out the Door (Scram) |
| Sal's Marked Queen | Q♦ / Fante di coppe. Dealt on the opening deal, the hole card is face up; at dawn, Gaetano's card is face up | Beat Sal without a Move (takes one of his three charm places) |
| Valentina's Black Queen | Q♠ / Cavallo di spade. The first losing hand holding it at each table gets the whole bet back | Beat Valentina (takes one of her three charm places) |
| La Matta Nera | Wild K♠ / wild Re di bastoni. Counts as any value 1–11, whichever gives the best total; at dawn, a second wild card | Feat: Home Again (beat Gaetano at dawn) |

- None are in the first-boot pool. Each is a rule-breaker by design, so the pool stays small and each one is a story.
- Stan's Lucky Seven comes from a feat because Stan's shelf never sells power, and Stage 2 isn't built.
- They take a normal rig slot.

- Five to start. Each is a rule-breaker by design, so the pool stays small and each one is a story.
- They take a normal rig slot. Gaetano's dawn rule (he pockets a charm a hand) gives them a reason to exist without a Respect system.

## Shady dealers (Stage 2+)

Corruption Stage 2 ("Under New Management") adds a new table type, the **shady dealer**:

- A blackjack or roulette table run by one of Gaetano's people. Harsh quirk always, plus "brings his own deck": ordinary Shoe Cards and pocket mods do nothing here. Legendary cards still work.
- Pays an item pick with +1 rarity tier, never cash.
- Shown on the map with a red rim, so you choose it on purpose.

This is also the first step toward tiered tables (see the next section).

## Tiered tables (answer to "how hard would that be?")

Most of the parts exist already:

- **Harsh quirks** (6:5 blackjack, heavy zeros, tight reels) and **High Roller tables** (harsh quirk, better picks) are built.
- **Cash tables** (some ordinary tables pay a cash comp instead of an item pick) are built as of this change.

A first pass at tiers is a map rule: ordinary tables pay cash or a normal pick; tables with a harsh quirk pay items a tier up; High Rollers stay the top tier. That's a few hours: one rule in `decorate()` and `collect()`, a map marker, sim runs to tune. A full version, with harder game variants (triple-zero roulette, a one-deck hand-dealt blackjack game, a tighter slot cabinet) and feats tied to them, is a few days, mostly content and art.

**First pass, built.** Rules in [02](02-run-structure.md#tiered-tables): harsh-quirk ordinary tables pay picks a tier up (one more pick at Gold) and are never cash tables. `isTierUp()` in `src/run/map.js` decides it from the quirk, so saved maps need no new field. Careful sim bots now sit at one when their bankroll covers 30 minimums.

Sim, 1,000 nights a line: Skilled 18.8% → 17.5%, Expert 24.2% → 23.8%, both inside the noise (about ±1.5 points). A tier up roughly pays back the harsh quirk's cost, so it's a fair choice and not a trap. Tier up plus an extra pick measured the same (16.7% / 24.2%) and fills slots faster, so it wasn't kept. Item picks move win rates little in the sim, so playtests should judge whether tiered tables feel worth the detour.

Not yet: harder game variants, feats tied to them, and shady dealers (Stage 2).

## Decisions

| Question | Decision |
|----------|----------|
| Twins automatic, or separate Mazzo items to find? | Automatic. Separate items sit dead for three acts |
| Legendary cards in the first-boot pool? | No. Behind bosses, feats and Introductions |
| Shady dealers before Stage 2 exists? | No. They arrive with Stage 2 and its look change |
| Legendary art | Gold ink and glow now; card faces from Codex later |

## Effect on balance

Full sim from the first-boot pool: Skilled wins went from 14.1% to 17.4% of nights, Expert from 26.0% to 27.8%, and Skilled dawn wins from 10% to 12%. Gaetano's table (the act 3 boss) returns about 21% of the stake, up from 13%, so dawn builds no longer stall there. Details in [15](15-balance-report.md).

## Also fixed

- Introductions (the opening Offer that adds a legendary to your first High Roller reward) offered nothing: the legendary filter matched no open items. It now picks from the legendary boss charms and the Devil's Ace, even if they're still locked.
- Gaetano only pockets charms (game `any`), never Shoe Cards.
