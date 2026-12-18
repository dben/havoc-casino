# Havoc Casino — Design Docs

A roguelite casino game for the browser (HTML + JavaScript). You lost your house gambling. You have $10,000, one night at the Havoc Casino, and a mafioso named Gaetano who is far too happy to help.

## MVP at a glance

Blackjack, roulette, slots (3×3 to 5×3) and Three Card Poker; tier 1 ($250k) over 3 acts; the tutorial night; Sal's Walk Out and the Back Office; Stan's Bar, shops and encounters; 3 archetypes; feats, collection and the first ~30 Black Book nodes; corruption stages 0–1; placeholder art. Full list in [12](12-roadmap.md). Each doc starts with a **Scope** box marking its MVP and later parts.

## Documents

| # | Doc | Covers |
|---|-----|--------|
| 01 | [Vision](01-vision.md) | Premise, pillars, tone, player fantasy |
| 02 | [Run Structure](02-run-structure.md) | The night, acts, map generation, node types, win/loss |
| 03 | [Economy](03-economy.md) | Bankroll, stakes curve, markers (debt), Heat, comps, payout pipeline |
| 04 | [Blackjack](04-blackjack.md) | Rules, the Shoe (your deck), moves, rule upgrades |
| 05 | [Roulette](05-roulette.md) | Wheel weights, magnetic numbers, pocket mods, special chips |
| 06 | [Slots](06-slots.md) | Reel strips, odds multipliers, nudges, jackpots |
| 07 | [More Games](07-more-games.md) | Sette e Mezzo (Gaetano's table), In-Between (Sal's Walk Out), Three Card Poker (the Back Office and the floor), and later games: craps, baccarat, video poker, others |
| 08 | [Run Items](08-run-items.md) | Charms, rigs, drinks, favors, shops, rarity |
| 09 | [Meta Progression](09-meta-progression.md) | Collection, feats, characters, house tiers, the Black Book tree |
| 10 | [Gaetano & Story](10-gaetano-and-story.md) | Gaetano, the Shrine, the mystery, bosses, encounters, endings |
| 11 | [Tech Architecture](11-tech-architecture.md) | Code layout, RNG, modifier hooks, saves, simulation |
| 12 | [Roadmap](12-roadmap.md) | Milestones from prototype to full game |
| 13 | [Open Questions](13-open-questions.md) | Decisions made and still open |
| 14 | [Expansion Points](14-expansion-points.md) | How each system grows after the MVP, content backlog |
| 15 | [Balance Report](15-balance-report.md) | Simulator results: edges, RTP, In-Between, Three Card Poker (Back Office and floor), Sette e Mezzo and Walk Out odds, whole nights, Clout |
| 16 | [Italian and Legendary Cards](16-italian-cards.md) | Built: Shoe Card twins at Gaetano's table, legendary cards, tiered tables (first pass). Planned: shady dealers |
| 17 | [Sal and Carmine's Games](17-sal-carmine-games.md) | Built: In-Between at Sal's Walk Out, Three Card Poker in the Back Office and on the floor, the shared deck across both card games, five poker items |
| 18 | [Slot Banks](18-slot-banks.md) | Built (screen pending): nine cabinets a slots table, hidden Easy/Medium/Hard settings, a progressive meter on each as the read |
| — | [Builds](builds.md) | Gaetano's build starters, partners and unlocks |
| — | [Deals](deals.md) | Gaetano's rope deals |
| — | [Future Unlockables](future-unlockables.md) | Unbuilt item and build ideas |

## Glossary

| Term | Meaning |
|------|---------|
| Run / Night | One attempt, 8 PM to dawn |
| Sucker | The randomly generated person you play each run |
| Archetype | The sucker's type (character): sets starting kit and rule twists |
| Shrine | San Gaetano's roadside shrine; the hub between runs |
| Gaetano | The impostor: a devil using the saint's name |
| Stan | The real San Gaetano, working the Bar. His folded name tag reads "S.TAN" |
| Carmine | Gaetano's enforcer in the Back Office |
| Corruption | Meta counter of winners walked out; changes the casino's look |
| Act | One section of the night (Main Floor, High Limit, Back Room, ...) |
| Node | One stop on the map: a table, the bar, a shop, an event |
| Session | Playing a table node: seat minimum, base length, hard cap |
| Seat fee | Cost to sit at a table (1× table minimum) |
| Color Up | Leave a table after the seat minimum |
| Bankroll | Your cash. Also your health bar |
| Table minimum | Smallest bet allowed. Rises through the night |
| Velvet Rope | Bankroll check to enter the next act |
| Marker | A loan from Gaetano. Repaid with interest |
| Scram | Leave early once you hold the house price |
| Walk Out | Sal's all-or-nothing contest you must win to scram |
| Shared deck | Shoe Cards play at blackjack and in the poker deck |
| Turn Back | Abandon a Walk Out and return to the floor (+Heat) |
| Back Office | Where Carmine takes you at Heat 100 to play Three Card Poker |
| High Water | Milestone rewards for leaving with $1M, $2M, $5M and up |
| Collected | Ending when you can't cover Gaetano's markers at dawn |
| Heat | How much casino security is watching you |
| Comps | Rewards earned from betting volume at a table |
| Rig | Your per-game loadout: Shoe (blackjack), Wheel (roulette), Reels (slots), Deck (poker, sharing the Shoe Cards) |
| Charm | Passive run item (the "relic" or "joker" slot) |
| Drink | One-use consumable |
| Favor | Powerful one-use effect from Gaetano, with strings attached |
| Clout | Meta currency for the Black Book tree |
| Feat | In-run achievement that adds something to the collection |
| House Tier | Difficulty: which house you're winning back ($250k to $1M) |
| Terms | Optional extra difficulty layers beyond the top tier |
