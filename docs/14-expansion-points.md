# 14 — Expansion Points

How to add content after the MVP. Almost everything in the game is a data entry plus, when needed, a few hook handlers. Adding a charm, a card or an encounter should never mean touching an engine.

## The general recipe

Every content entry has:

| Field | Purpose |
|-------|---------|
| `id` | Stable, never reused (saves and the collection depend on it) |
| `name`, `text` | Display strings. Optional per-stage variants for corruption |
| `rarity` | Common, Uncommon, Rare, Legendary, Made |
| `tags` | Game, Cheat, Debt, Night, Streak, Comp |
| `unlock` | `start`, a feat id, a Black Book node, a milestone, or a corruption stage |
| `game`, `family` | `any`, `blackjack`, `roulette`, `slots`, `poker` or `craps`; and the item family (charm, Shoe Card, Move, pocket mod, chip, control, reel kit, multiplier, deck edit, dice) |
| `hooks` | Handlers on the hook list in [11](11-tech-architecture.md) |
| `setup` | Optional `setup(config, self)`: changes the session config when you sit down (rules, charges, Shoe Cards, strips, lines) |
| `params` | Optional choices made when the item is gained, e.g. a pocket mod's `{ pocket, level }` |
| `art` | Asset manifest id (optional; placeholder art is generated from rarity and name) |

Checklist for any new entry:

1. Add the data entry in the matching `src/content/` file.
2. Use existing hooks. If a new hook is needed, add it to the engine and to the hook list in [11](11-tech-architecture.md).
3. Set an unlock source and add the feat if it's new.
4. Run the sim with a build that includes it; compare edge and Heat with and without.
5. Add a unit test if it has its own logic.

### Writing text

- Item, drink, offer and encounter text goes through `describe()` in `src/ui/terms.js`. It styles game terms and gives each a tooltip: Heat, Mult, shoe and Shoe Cards, Chips, Nudge, Hold, markers, Cheat, Move and Control. Amounts stick to their term (`+0.5 Mult`, `Heat −5`, `+1 Heat`).
- Terms match on spelling and case, so write `Heat`, `Chip`, `Nudge`, `Hold`, `Cheat`, `Move` and `Control` capitalized only when you mean the game term. `marker` and `shoe` match in either case.
- Limited-use items say "N uses per session" instead of naming their family; the card shows the family.
- To add a term, add an entry to `TERMS` and a `.term-<key>` style in `src/ui/styles/terms.css`.
- Character dialogue lives in pools in `src/content/lines.js`, a few lines per situation. `say(path, key)` picks one from a key (the UI's `talk()` keys it to the night and the stop), so a line holds still while its screen redraws and changes on the next visit. Gaetano's offers carry their own `lines`.

## Per-system notes

### Charms

- **File:** `src/content/charms.js`
- **Hooks used most:** `bet:won`, `bet:lost`, `payout:*`, `session:start`, `round:end`
- **Ideas pool:** any effect that changes a decision. Cross-game charms that reward owning more than one rig are the most valuable to add.
- **Flat cash:** size it from `table.minimum`, never a fixed dollar amount, and pay it once per round. Slots minimums are a quarter of the table's and acts raise minimums 10× or more, so a fixed amount swings from overpowered to worthless. Check it with `npm run sim -- --game items`.

### Rig items

M1 keeps each game's items in one file, `src/content/items/<game>.js`. Split a file by family (the table below) once it passes about 40 items.

| Game | File | Typical hooks |
|------|------|---------------|
| Blackjack Shoe Cards | `shoe-cards.js` | `bj:card`, `bj:resolve` |
| Blackjack enhancements | `enhancements.js` | Same, applied to a card instance |
| Roulette pocket mods | `wheel-mods.js` | `roulette:weights`, `roulette:land` |
| Slots symbols | `reel-symbols.js` | `slots:strips`, `slots:lines` |
| Slots grid and line items | `reel-kit.js` | `slots:strips` (grid size, pattern lines) |

New games bring their own rig item file (Three Card Poker: `poker.js`; craps: `craps.js`).

**One item, two games.** An item plays at another game when `appliesTo` says so: a `twin` takes a Shoe Card to Gaetano's table, a `poker` field (true, or the poker text) takes it to Three Card Poker. Hooks that differ between games branch on `session.game`. `forGame(item, game)` decides map weights, rewards and shop stock the same way.

### Active abilities (Moves, Chips, Controls)

- **File:** `src/content/abilities.js`, one list with a `game` field.
- Each ability declares `charges`, `when` (before deal, mid-round, after result) and an `apply` handler.
- The UI builds buttons from this data, so new abilities need no UI work beyond an icon.

### Charms that change over the night

- **File:** `items/nightlong.js`
- Keep the count in `self.state`. It stays on the owned item all night, so only reset it in `session:start` if it should restart at each table.
- `status(it)` returns a short label for the item lists, or null.
- Set `self.state.gone = true` in `run:move` to remove the item (Ice Swan).
- `self.elsewhere` is how many owned items don't work at this table's game.

### Drinks and Favors

- **Files:** `drinks.js`, `favors.js`
- Built in M2: a drink is `{ id, name, text, price, use(ctx), hooks? }`. `use` runs when you drink it; `hooks` stay live while `self.state` (the run's `effects[id]`) exists, and the drink ends itself by setting `done`.
- Favors also declare their `cost` (what Gaetano asks later) as a scheduled event. Not built yet.

### Table quirks and bounties

- **Files:** `quirks.js`, `bounties.js`, each tagged by game and act.
- Quirks change rules through the same hooks as items. Bounties are a condition plus a reward tier.
- Built in M2: a quirk is `{ id, name, text, game, harsh?, params?, setup?, hooks? }`; `setup(config)` changes rules at sit-down, `hooks` work like an item's. Harsh quirks go to High Roller tables. A bounty is `{ id, game, text, check(track, events, session) }` and pays 3× the minimum (10× in M2). Since M3, harsh quirks also appear on regular tables in later acts (40% of tables in Act 2, 60% in Act 3). After M4 those are tiered tables: picks a tier up, never cash. A new harsh quirk makes a tiered table automatically.
- Cheap content: a new quirk or bounty is usually a few lines.

### Games

Each game is a module under `src/games/<name>/` that follows one contract:

| Part | What it provides |
|------|------------------|
| `engine.js` | `createSession(config, env)`, `legalActions(session)`, `apply(session, action, env)` → events, `isOver(session)`. No DOM. The session is plain data; `env` carries the RNG and hook bus |
| `rig.js` | The rig schema (what the player owns for this game) and how rig items attach |
| `view.js` | Renders the table in the standard layout (status panel, felt, controls) |
| `policies.js` | Sim bot policies for Random, Casual, Skilled, Expert |
| `content/` | Rig items, abilities, quirks, bounties for this game |

Registering a game adds it to the map's game weights and the collection. As built for poker and craps: `ENGINES` and `GAME_NAMES` in `economy.js` and `freeplay.js`, `GAMES`, `GAME_BASE` and `GAME_MIN` in `map.js`, `SESSION`, the shop's game list, quirks and bounties, a screen in `TABLES` (run) and `SCREENS` (main), the Collection tab, a venue icon, `roundStake` in `stakes.js`, and the run bot's `BOTS` and `sized()`. A game that leaves chips on the felt between rounds (craps) exports `clearTable(session)`, which the run and free play call when a session ends, and keeps its phase off `'bet'` while a bet can't come down, so `midRound` stops you leaving.

**Planned order:** Baccarat, Big Six, Keno, Video Poker (see [07](07-more-games.md)). Craps is built.

### Slot machines

- **File:** `machines.js`. A machine is a base strip plus a twist (a hook handler).
- Cheap content, good for themed drops (a corruption-stage machine, a holiday machine).
- A new machine needs a `jackpot` (symbol across the middle row, Wilds or not) for its cabinet meter, tuned to hit about once in 1,000 pulls, and an entry in `JACKPOT_ODDS` for the Expert's read ([18](18-slot-banks.md)).

### Archetypes

- **File:** `archetypes.js`
- Fields: starting bankroll, starting items, rule twists (hooks), unlock condition.
- Each archetype gets its own tier progress automatically.
- **MVP:** The Regular, The Ex-Dealer, Nonna Rosa. **Next:** The Physicist (roulette needs an archetype), then the rest of the list in [09](09-meta-progression.md).

### Repeat Offenders

- **File:** `repeat-offenders.js`
- Fields: base archetype, small twist, written backstory per appearance, appearance conditions.
- Post-MVP. Frankie (from the tutorial) is the first.

### Encounters

- **File:** `encounters.js`
- An encounter is text, 2–4 choices, and outcomes (cash, items, Heat, Respect, a scheduled follow-up).
- Built in M2: each choice gets an `api` (`cash`, `heat`, `give`, `drink`, `pick`, `marker`, `roll`, `cheats`, `remove`, `owns`, `money`, `effect`, `bankroll`, `minimum`), listed at the top of `encounters.js`. A choice can carry `costFn` to show its price. Gaetano's Offers (`offers.js`) use the same api.
- Built in M3: the api adds `act`, `charms()` and `rigs()`, and `give` only gives when a slot is free. An encounter can set `acts: [2, 3]` to appear only in those acts, and `portrait` to show a character plaque (Collection uses Carmine's).
- Built in M3: a boss is an entry in `BOSSES` (`src/run/economy.js`) with a game and portrait, plus a `bossPick` case in `src/run/run.js` that picks its per-round state (Valentina's pocket, Gaetano's held item) and the hooks that state registers. The table screens read it through `ctl.dealer()`.
- Tag by act and minimum corruption stage. Optional per-stage text variants.
- Cheapest content in the game to write. Aim for steady additions.

### Former players

- **File:** `former-players.js`
- Line templates keyed by ending, filled from run history (name, archetype, peak bankroll).
- Adding lines is pure writing.

### Bosses

- **File:** `bosses.js`
- A boss is a game, a rule set (hooks), a minimum-bet rule, dialogue and a reward pool. Alternate bosses share an act slot and rotate.
- House rules that change by night: `src/content/twists.js` ([02](02-run-structure.md#boss-twists)).

### Node types

- **File:** `src/run/nodes.js` plus a screen in `src/ui/screens/`
- Fields: map weight, row limits, generation constraints, handler.
- **Planned:** Pawn Shop, Wedding Chapel, Rooftop, Lounge (Keno).

### Meta: feats, Black Book, challenges, Terms

| System | File | Notes |
|--------|------|-------|
| Feats | `feats.js` | A condition over run stats plus what it unlocks |
| Black Book nodes | `black-book.js` | Branch, prerequisites, cost, effect (usually a flag other systems read) |
| Challenges | `challenges.js` | A run setup override plus a reward |
| Terms | `content/terms.js` | Ordered list with wording; each rule is read where it applies through `terms(n)` in `run.js` (and map options for 7 and 14) |
| House tiers | `tiers.js` | Target, acts, stake multiplier |

### Corruption stages

- **Art:** an asset manifest variant per stage. Missing variants fall back to the earlier stage, so a stage can ship with only a few new images.
- **Theme:** one CSS theme file per stage.
- **Content:** items with `unlock: 'stage:N'` and encounters with `stage: N` join the pool at that stage.
- **Text:** per-stage line pools (`stageN` in `lines.js`); `talk()` falls back stage by stage to the plain pool.

## Expansion backlog

Counts at MVP and the full-game target (from [09](09-meta-progression.md)).

| Content | MVP | Full | Notes |
|---------|-----|------|-------|
| Charms | ~40 | 150 | Biggest ongoing content stream |
| Shoe Cards | ~15 | 50 | |
| Enhancements | 1 (Loyal) | 5+ | Unlocked through feats |
| Pocket mods + chips | ~10 | 50 | |
| Slot symbols + reel kit | ~10 | 50 | Grid sizes 5×3 → 8×5 |
| Moves / chips / controls | ~10 | 30 | |
| Drinks | 8 | 25 | |
| Favors | 3 | 15 | |
| Machines | 3 | 10+ | |
| Quirks / bounties | ~10 each | 40+ each | |
| Archetypes | 3 | 12 | |
| Games | 3 + In-Between | 3 + 6 + 2 special | |
| Bosses | 3 (Sal, Valentina, Gaetano) | 10 | |
| Encounters | ~15 | 60 | |
| Node types | 10 | 14 | |
| Black Book nodes | ~30 | ~130 | |
| Feats | ~40 | 150+ | Grows with every item |
| Corruption stages | 0–1 | 0–5 | Art-heavy |
| Challenges | 0 | 20 | |
| Terms | 0 | 15 | |
