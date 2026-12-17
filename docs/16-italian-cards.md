# 16 — Italian Cards and Legendary Cards (plan)

> **Status:** planned, not built. Needs the user's sign-off on the open choices at the end.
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

- The twin is added when you sit at dawn, the same way `shoeCard()` adds a card to the shoe. One extra card in a 40-card deck you see about 1 hand in 10 per card; the mazzo reshuffles every hand.
- Twins show on the Shoe Card's item card as a second line: "At dawn: Asso d'Oro".
- Gaetano can pocket a charm each hand but never touches rig cards, so twins are the dependable part of a dawn build.
- Cost: about half a day. One `mazzoCard()` helper in the Sette e Mezzo engine, five twin definitions, card art from the existing `italianCard()` with a metal tint.

## Legendary cards

Gold border with a soft glow on the item card and on the felt. They're the only rig cards that:

- work in both the shoe and the mazzo (one item, two faces);
- survive boss rules: Sal's every-hand reshuffle keeps them in, Gaetano can't pocket them;
- work at **shady dealers** (below), where ordinary Shoe Cards are refused.

| Card | Rarity | Effect | Where it comes from |
|------|--------|--------|---------------------|
| The Devil's Ace | Legendary | Counts as 1 or 11 in the shoe, 1 or wild in the mazzo. Winning hand holding it: ×2 Mult | High Roller legendary pick (Introductions) |
| Stan's Lucky Seven | Legendary | Any hand holding it can't bust on the next card | Stan's shelf, Stage 2+ |
| Sal's Marked Queen | Legendary | Shows the dealer's hole card on any hand it's dealt in, yours or the dealer's | Beat Sal without a Move (replaces one of his three charms) |
| Valentina's Black Queen | Legendary | Losing hand holding it refunds the full bet once per table | Beat Valentina (one of her charms) |
| La Matta Nera | Legendary | A second wild card in the mazzo; in the shoe, counts as whatever makes 21 if it can | A feat: beat Gaetano at dawn |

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

## Open choices

| Question | Recommendation |
|----------|----------------|
| Twins automatic, or separate Mazzo items to find? | Automatic. Separate items sit dead for three acts |
| Legendary cards in the first-boot pool? | No. Behind bosses, feats and Stan's Stage 2 shelf |
| Shady dealers before Stage 2 exists? | Build them with Stage 2, so they arrive with the look change |
| Legendary art | Gold border and glow now; ask Codex for card faces later |
