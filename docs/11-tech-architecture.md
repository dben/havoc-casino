# 11 — Tech Architecture

> **Scope**
> - **MVP:** everything in this doc except save export and daily seeds.
> - **Expands via:** the data-driven content files and hook list; see [14](14-expansion-points.md) for per-system checklists.

## Stack

- Plain HTML, CSS and JavaScript (ES modules).
- **Vite** for the dev server and production build. No UI framework; a small set of render helpers is enough for this kind of screen-based game.
- SVG and CSS for cards, chips, tables and UI. **Canvas** only for the roulette wheel spin and slot reels if DOM animation struggles.
- **Vitest** for unit tests. **Node** scripts for the balance simulator.
- Ships as a static site (GitHub Pages, itch.io, or any static host).

TypeScript is optional. A middle ground: plain JS with JSDoc types and `// @ts-check`, so the editor catches mistakes without a build step for types.

## Principles

1. **Game logic is UI-free.** Engines take a session and an action, update the session (plain, serializable data) and return events. They run in Node for tests and the sim.
2. **Content is data.** Every charm, card, pocket mod, symbol, encounter and unlock is a plain object in `src/content/`. Adding an item should never need engine changes, only a definition and (sometimes) a hook handler.
3. **Seeded randomness everywhere.** No `Math.random()` in game code.
4. **Whole-dollar integers** for all money.

## Folder layout

Files marked ✓ exist in the scaffold; the rest are planned.

```
index.html                ✓
vite.config.js            ✓ relative base for static hosting
public/img/               ✓ game-ready art (bg/ 1366×768 JPEG, portraits/ 256-color PNG)
art/source/               ✓ larger originals of generated art, for re-processing
src/
  main.js                 ✓ scaled frame, console bar, router, corruption switch
  play/
    freeplay.js           ✓ free play: bankroll, owned items, one session per game, saved after every action
  core/
    rng.js                ✓ seeded PRNG, named streams, save/restore
    hooks.js              ✓ hook bus with layer ordering
    payout.js             ✓ shared payout pipeline
    money.js              ✓ whole-dollar formatting
    state.js                run state shape, helpers
    save.js                 localStorage, versioned schema
  assets/
    manifest.json         ✓ image ids → files, per corruption stage
    assets.js             ✓ lookup with stage fallback
  themes/
    stage-0.css           ✓ one theme file per corruption stage (1 and 5 also present)
  run/
    run.js                ✓ the run: state, every action, table controller, saved after every action
    map.js                ✓ Act 1 map generation, validation, quirk/bounty/machine decoration
    economy.js            ✓ minimums, fees, session caps, comps, rewards, shop prices, Heat, clock
    walkout.js            ✓ Sal's Walk Out: moods, take-home, the In-Between solver for its odds
  games/
    blackjack/cards.js    ✓ deck, shoe, hand values
    roulette/wheel.js     ✓ pockets, weights, spin
    slots/reels.js        ✓ strips and any-size grids
    <game>/engine.js      ✓ rules and resolution (contract in docs/14): blackjack, roulette, slots, poker (floor), inbetween, settemezzo, threecard (Back Office)
    <game>/policies.js    ✓ sim bots: Random, Casual, Skilled, Expert
    blackjack/advice.js   ✓ blunder warnings and the Strategy Card chart
    threecard/table.js    ✓ exact hand odds in 100 buckets for the Back Office fold solver (generated)
    shared/settle.js      ✓ payout pipeline, result hooks and the item log for every engine
  content/
    charms.js             ✓ any-game charms, run charms (comps, fees, Heat), Sal's prizes, Stan's aids
    items/                ✓ per-game items (10 each) and index.js: lookup, hook bus per game
    archetypes.js         ✓ MVP 3, picked at the shrine; unlocks read from meta/profile.js
    suckers.js            ✓ random sucker generator
    quirks.js             ✓ table quirks (5 per game, 2 of them harsh for High Rollers)
    bounties.js           ✓ table bounties (3 per game)
    drinks.js             ✓ 7 drinks, 3 slots
    encounters.js         ✓ 7 encounters plus the Security Sweep
    offers.js             ✓ Gaetano's Offers
    favors.js, bosses.js, feats.js, black-book.js, ...
  meta/
    profile.js              collection, Clout, Respect, corruption, tier progress
  ui/
    dom.js                ✓ tiny h() helper
    widgets.js            ✓ buttons, plaques, cards, chips, slot symbols, dialogs, item receipts
    table.js              ✓ shared table plumbing: sitting down, session-over dialog
    settings.js           ✓ player settings (blunder warnings)
    screens/              ✓ title, freeplay, blackjack, roulette, slots, poker, settemezzo, run (dispatches by run screen)
    run/                  ✓ run screens: start (shrine, offer, act end, ending), map, nodes
                            (reward, encounter, bar, shop, booth), office (Back Office, Walk Out)
    styles/base.css       ✓ frame, console bar, thin bevels, felt, plaques
    styles/slots.css      ✓ slot cabinet (chrome, glass, reels, meters, button deck)
    styles/run.css        ✓ map, cards, pips, Walk Out felt, ending
tools/
  art/                    ✓ image generation scripts, prompts, pipeline notes
  sim/                    ✓ balance simulator (Node): lib.js runners, run-bot.js whole nights, sim.js CLI
tests/                    ✓ Vitest unit tests
docs/
```

## RNG

- Use a small, fast seeded PRNG (e.g. `sfc32` or `mulberry32`) written in `core/rng.js`.
- **Named streams** derived from the run seed. The run uses `map`, `sucker`, `offer`, `events`, `shop`, `rewards`, `heat`, `quirks`, `walkout`, `inbetween` and `cheats` (P1: Bump and Kick; the catch roll uses `heat`), plus each game's own (`shoe`, `wheel`, `reels`).
  - Shopping or picking a different reward won't change the next shuffle. This is how Slay the Spire keeps seeds fair and makes daily runs comparable.
- Seeds display as short codes (e.g. `GAE-7Q2K`) so runs can be shared.

## Hook system

Items work by registering handlers on named hooks. Engines fire hooks at fixed points and pass a mutable context.

```js
// content/charms.js
export const rabbitsFoot = {
  id: 'rabbits_foot',
  name: "Rabbit's Foot",
  rarity: 'common',
  tags: ['any'],
  hooks: {
    'session:start': ({ self }) => { self.state.used = false; self.state.offered = false; },
    'round:start': ({ self }) => { self.state.offered = false; },
    'bet:lost': ({ self, bet, refund }) => {
      if (self.state.used || self.state.offered) return;
      self.state.offered = true;
      // Spent only if the refund is actually paid (roulette may cap it to $0).
      refund(Math.ceil(bet.amount / 2), "Rabbit's Foot", () => { self.state.used = true; });
    },
  },
};
```

### Core hooks (first list)

| Hook | Fired when |
|------|------------|
| `run:start`, `run:end` | Run boundaries |
| `act:start`, `act:end` | Act boundaries |
| `node:enter`, `node:leave` | Map movement |
| `session:start`, `session:end` | Table session boundaries |
| `bet:placed` | Any bet is confirmed |
| `round:start`, `round:end` | Each hand / spin / pull |
| `bj:deal`, `bj:card`, `bj:dealerReveal`, `bj:resolve` | Blackjack steps |
| `roulette:mods`, `roulette:weights` | Each spin: change how mods work (The Physicist), then add pocket weights. The wheel panel calls these too, so they must only touch `ctx.weights` |
| `roulette:covers` | Before a bet is settled: `ctx.check.covered` can turn a miss into a win (Zero Tolerance) |
| `roulette:land` | After the ball lands |
| `slots:strips`, `slots:stop`, `slots:lines` | Strip build, reel stop, line evaluation |
| `poker:deal`, `poker:resolve` | Three Card Poker: after the deal (a dealer card may turn up), after the hand settles |
| `craps:weights`, `craps:roll`, `craps:resolve` | Craps: before a throw (`ctx.weights`, two dice of six face weights), after the dice land (`ctx.roll`: `dice`, `total`, `hard`, `comeOut`, `set`), after the roll settles (`net`, `results`) |
| `payout:base`, `payout:flat`, `payout:mult`, `payout:xmult` | Payout pipeline stages |
| `bet:won`, `bet:lost`, `bet:push` | Bet results |
| `heat:change`, `marker:change` | Resource changes |
| `shop:stock`, `reward:options` | Shop and reward generation |
| `run:seatFee`, `run:comp`, `run:reward`, `run:heat`, `run:move` | Built in M2. Fired by the run on owned items: change a seat fee, a comp rating, the number of reward picks, a Heat gain, Heat decay per move |

Handlers run in a stable order: character → charms (in slot order) → rig items → drinks/favors. The UI can show charms triggering in that order, Balatro-style.

Every handler's context has `self` (the item, with its saved `state` and `params`), `run`, `table`, `rng` and `note(text, source)`. Result hooks add `refund(amount, source, onPaid?)` (gives back lost stake; `onPaid` runs only if it is paid, for one-use items; a negative amount is an extra loss) and `pay(amount, source)` (a real payout on a lost bet, like Neighbors). Roulette's bet context also carries `bet.designated`, true only on the layout's first positive straight-up (`designatedStraight` in `games/roulette/engine.js`), the one bet Neighbors pays on. Roulette and craps queue refunds and pay them after the spin or roll, together never more than it lost (`settleRefunds` in `games/shared/settle.js`); other games pay them at once. Roulette also splits payout handlers: its own items pay per winning bet, everything else once per winning spin (see [05](05-roulette.md#rounds-bets-and-triggers)). When the engine's env carries a `log` array, payouts (with each item's flat, Mult and ×Mult), refunds and notes are recorded there; the table screens show them under the result.

Items that change a session before it starts (rules, Move charges, Shoe Cards, strips, lines) use `setup(config, self)` instead of a hook. It runs when you sit down, so those changes apply from the next session.

## State

- One `RunState` object: seed, character, tier, act, row, map, bankroll, markers, heat, clock, charms, rigs, drinks, favors, item states, stats for feats.
- One `Profile` object: Clout, Deeds, Respect, Black Book nodes owned, collection status, character tier progress, settings, history.
- State changes through actions (`placeBet`, `hit`, `spin`, `buyItem`, ...). Each action returns events used by the UI to animate.

## Saving

- `localStorage`, JSON, with a `schemaVersion` and migration functions.
- Run state saves **after every action** (each bet, hit, spin, pull, purchase, map move), including the RNG stream positions and any in-progress round. Closing the tab and coming back resumes exactly where you left off, mid-hand if needed.
- There's one save slot per run and no way to load an earlier state, so reloading can't change an outcome. Shoes are shuffled and reel stops drawn from the saved RNG state, so a reload deals the same cards.
- Writes are small (one JSON blob, a few KB) and debounced to the end of each animation frame.
- Built in M2: the run saves to `localStorage` after every action. Free play keeps its own key.
- Built in M3: the run key is `havoc:run:v2` (version 2; older saves are dropped). The profile, so far only `{ tutorialDone }`, lives at `havoc:profile:v1` (`src/meta/profile.js`).
- Profile saves after every run and every unlock.
- Export/import save as a text string (backup and moving between devices).

## Table controller

The table screens don't know whether they're in free play or a run. Both `src/play/freeplay.js` and `run.ctl` in `src/run/run.js` give them the same object:

| Member | What it does |
|--------|--------------|
| `mode` | `'free'` or `'run'` |
| `state`, `rng`, `env(game, log)` | Saved state, RNG streams, the hook env for the engine |
| `session(game)`, `sit(game, opts)`, `act(game, action)`, `leave(game)` | Session lifecycle |
| `table(game)` | Minimum, maximum, rules, quirk and bounty for the seat |
| `canLeave(s)`, `midRound(s)`, `seatedAt()` | Leave rules (the run enforces the seat minimum) |
| `bankroll()`, `owns(id)`, `item(id)` | Cash and owned items |
| `machines()`, `canSwitch()`, `switchMachine(id)` | Slot cabinets on this node |
| `dealer()` | Dealer plaque (Sal at the boss table) |
| `collect()`, `result()` | Run only: end the session and go to rewards |
| `canCheat(type)`, `heatCost(type)`, `catchChance(type)` | Run only (P1): whether a cheat fits under the Heat ceiling, its Heat after modifiers, and the chance it gets you pulled aside |
| `tableProgress()` | Run only (P1): the table rail's numbers: profit, comp rating and action to the next tier, bounty progress, distance to the rope or house |

Pending decisions live in the session, so they save and reload like any other state: roulette's `review` phase holds `pendingSpin` until Keep or Bump, and slots' `adjust` phase holds the stopped reels until Collect. Engines only offer cheats when `session.cheats` is set, which the run does on every non-tutorial table; Free Play never sets it. Screens call `tableRail(fp, game, controls)` (`src/ui/table.js`) for the left column: in a run it adds the goals panel, in Free Play it returns the old controls and item list as one fragment.

## Balance simulator

A command-line tool in `tools/sim/` that uses the same engines as the game. It measures luck and skill: a skilled player should get significantly farther than a random one, and the sim is how we prove it.

### What it measures

- Per game: edge/RTP, variance, hit rate, average comps, Heat per session.
- Per build file (archetype + charms + rig): edge against the targets in [03](03-economy.md).
- Full runs: win rate, average act reached, median peak bankroll, cause of loss.
- Special games: Walk Out success by mood, In-Between win rate.

### Skill levels

Every decision in the game goes through a **policy** interface, so a bot is just a set of policies. Four standard bots:

| Bot | Plays like |
|-----|------------|
| Random | Picks uniformly among legal choices everywhere: bets, actions, routes, rewards |
| Casual | A typical tourist. Flat small bets, hits to 16 regardless of dealer card, red/black only, takes the first reward, ignores Heat, scrams the moment it can |
| Skilled | Basic strategy adjusted for the rig. Sizes bets as a fraction of bankroll scaled to its edge. Scores rewards for build synergy and routes toward games it has built. Uses moves, nudges and holds well. Manages Heat, avoids expensive markers, scrams with a sensible cushion, turns back when the odds drop, passes correctly at In-Between |
| Expert | Skilled, plus card counting, croupier-bias detection, and a lookahead over the act map when routing. Built (P1): Hi-Lo counting of the cards it has seen (the whole pit with the Count Book) with a 1–8 unit spread of 2% of bankroll, index plays, staying on for one more hand at a true count of +2, routing to blackjack by the pit count with the Count Book, and a Bayesian read of the roulette board for the croupier's sector (`readCroupier`), bet as a sector bet. Map lookahead is not built |

### Decision points the policies cover

Route choice, reward picks, shop purchases, bet sizing, blackjack actions and moves, roulette bet layout, slot nudges and holds, drink and favor timing, markers, Heat management, when to scram, when to turn back, In-Between passes.

### Skill targets (tier 1 win rate)

| Bot | No unlocks | Mid unlocks | Full unlocks |
|-----|------------|-------------|--------------|
| Random | < 1% | ~1% | ~3% |
| Casual | ~5% | ~8% | ~15% |
| Skilled | ~15% | ~25% | ~50% |
| Expert | ~25% | ~35% | ~65% |

P1 raised the no-unlock targets for Casual, Skilled and Expert from about 2%, 10% and 15% (Expert first to 25%, then 20%, and back to 25% once the sector bet gave it edges of its own). P1 measured, no unlocks, 2,500 nights each: Random 0.24%, Casual 5.08%, Skilled 14.88%, Expert 19.16% ([15](15-balance-report.md)). With counting and croupier bias: Random 0.48%, Casual 5.6%, Skilled 15.84%, Expert 20.56% (`PACE` seeds); pooled over three seed sets about 16% and 19%. With the sector bet the Expert is at 26.04% (`PACE`), about 25% pooled.

**Cheating bots (P1).** Bots decide from what a player can see. Each style keeps a Heat budget and stops cheating past it: Casual 25, Skilled 48, Expert 74 for Bump and 32 for Sleight and Kick. Bots Bump a losing roulette spin when a neighbor within two pockets would cover a bet. The Expert also uses Sleight on a hard 14–16, kicks a dead pull at $1,000+ machines, and bets 20% of its bankroll (instead of 5%) on an even-money spin while a Bump is still available, because that bet is strongly in its favor. Careful styles read the catch chance on the button: Skilled skips a cheat above 5%, the Expert accepts up to 12% (it's the riskier player). Casual and Random ignore it. A fifth style, **Cheater**, plays like the Expert but spends Heat up to 99. It ignores the catch chance too. It isn't a balance target: it measures how often heavy cheating ends in the Back Office.

**Acceptance check:** Skilled should win at least 5× as often as Random and reach about one act farther on average. If a game shows little gap between Casual and Skilled, it doesn't offer enough real decisions and needs design work.

Roulette and slots have few choices inside a round, so their skill gap has to come from bet sizing, rig building, routing, and nudge/hold use. The sim reports the gap per game so this is visible.

```
npm run sim -- --game blackjack --rig rigs/gilded-shoe.json --bot skilled --sessions 100000
npm run sim -- --run --tier 1 --archetype regular --bot random,casual,skilled,expert --runs 5000
```

## Rendering and input

- Screen router: Title → Shrine (hub) → Sucker setup (archetype, tier, generated identity) → Map → Node screen → Results.
- **Frame.** Every screen is laid out in an 800×600 safe area. The frame widens to as much as 1120 logical px on wide windows, adds a 32 px console bar, and the whole frame scales to fit the browser (up or down). Backdrops are 16:9 and cover the full width, so wide windows show more of the room.
- **Edges and center.** Panels that belong at the edge (status panel, chip rack, menus) anchor to the frame's edges. Tables and machines sit in a centered `.safe` box or a centered 640 px felt box.
- Portrait phones get a compact layout later (post-MVP).
- Keyboard: number keys for chip sizes, `H/S/D/P` for blackjack actions, `Space` to spin/deal, `R` to repeat bet.
- Animation through CSS transitions and the Web Animations API. A global speed setting (1×, 2×, 4×, instant).
- Slots render any grid from 3×3 up to 8×5; the engine treats width, height and lines as data.

## Sound

`src/ui/sound.js` synthesizes every effect with Web Audio, so there are no sound files. `sfx(name, { delay })` plays one; the screens call it where their animations already run.

| Sound | Where |
|-------|-------|
| `card` | Blackjack deals and the hole card, Sette e Mezzo, In-Between and Walk Out calls |
| `chip`, `chips` | Chips flying to or from a bet; blackjack winnings |
| `lever`, `reelStop` | A slot pull, each reel locking (nudges too) |
| `ding` | A winning pull; a run of four for 3+ lines or free spins; a natural at blackjack |
| `ballRoll` | The roulette ball around the track, then the drop into a pocket |
| `cash` | Taking a cash reward or comp |
| `page` | Each page of a character scene |

- Quiet by design: peaks of about −24 to −16 dBFS at the default volume, through a compressor.
- Settings: **Sound effects** on the title screen and in Options (`sound`, `volume` in `havoc:settings:v1`).
- Silent where there's no AudioContext (tests, the sim), and before the first click (browser autoplay rules).

## Theming and assets

The casino's look changes with corruption stage (see [10](10-gaetano-and-story.md)), and MVP art is placeholder. Both point to the same setup:

- **Theme variables.** All colors, borders and fonts come from CSS custom properties. Each corruption stage is one theme file (`themes/stage-0.css` ... `stage-5.css`). Switching stage swaps one stylesheet.
- **Asset manifest.** Every image is referenced by id through `assets/manifest.json`, never by file path in code:

```json
{
  "table.felt":      { "default": "img/felt.svg", "stage-3": "img/felt-red.svg" },
  "dealer.portrait": { "default": "img/dealer.png", "stage-3": "img/dealer-horns.png" },
  "chip.100":        { "default": "img/chip-100.svg" }
}
```

  Lookup falls back from the current stage to the nearest earlier stage, then to `default`. Replacing art means dropping in a file and editing one line.
- **Text variants.** Encounter and item text can carry per-stage variants the same way.
- **Layout.** The late-90s PC casino layout from [01](01-vision.md): table view filling the screen, chip rack and action buttons along the bottom, status panel with bankroll, Heat, clock and charms.

## Accessibility

- Color is never the only signal (suits, red/black pockets also use shape or pattern).
- Reduced motion setting.
- Text size setting.
- All interactions reachable by keyboard.
