# 01 — Vision

## Premise

You gambled away your house. The bank took it this morning. Tonight you walk into the Havoc Casino with $10,000 (the last of your savings, plus your car's resale value) and a plan that only makes sense at 2 AM.

At the door you meet **Gaetano**: soft-spoken, beautifully dressed, and very interested in your situation. He offers help. His help always costs something.

You have until dawn to turn $10k into enough to buy your house back.

## One-line pitch

Slay the Spire's route-picking and Balatro's build-crafting, applied to blackjack, roulette, slots and Three Card Poker, where every upgrade is a way to cheat the house.

## Design pillars

1. **Bend the odds.** Casino games are rigged against the player. A run is the story of how you rigged them back: weighted wheels, stacked shoes, multiplied reels. A good build should feel like it has flipped the house edge, with numbers on screen that prove it.
2. **Rising stakes.** Table minimums climb all night. You can't sit on a pile of chips and wait; the night forces you to put real money on the table, and late-night bets can swing a whole run.
3. **Every route is a bet.** The map shows which games lie down each path. Choosing a path means choosing which of your rigs you'll get to use, and which risks you'll face.
4. **A huge collection.** Like Balatro, most content starts locked and opens up through play. New charms, cards, pockets, symbols, characters and games keep arriving for dozens of hours.
5. **Funny and kind.** The premise is a terrible decision and the game knows it. Tone is comedic noir. The game never uses real money and never sells randomized items.

## Player fantasy

- Early runs: a desperate amateur scraping by on the cheap tables.
- Mid game: a hustler with a favorite system ("I go magnets on 17 and ride the reds").
- Late game: a legend who walks into the Back Room with a shoe full of gilded aces and a wheel that only knows one number, while security sweats.

## Tone and setting

- **The Havoc Casino**: a loud, slightly tired 1990s casino. Teal-and-purple swizzle carpet, chrome trim, neon squiggles, a lounge singer on her third set.
- **The slow corruption**: every winner Gaetano walks out the door feeds his takeover. Across many runs the Havoc shifts from 90s teal and purple to red and gold, then to flames. Late in the game it is hell itself (see [10](10-gaetano-and-story.md)).
- **Gaetano**: charming, patient, ambiguous. Never cartoonishly evil, at least not early on. The player should take a long time to be sure what he is.
- **Humor**: dry. Item descriptions and event text carry most of the jokes.

## Art direction

**Style:** flat retro vector.

**Layout reference:** late-90s PC casino games such as Sierra's *Hoyle Casino* (1998). That means a big table view filling the screen, a chip rack and action buttons along the bottom, a status panel with bankroll and info, and a console bar along the bottom with the menus and the player's name and bankroll. The game fills the browser window with no desktop-style window frame, and bevels stay thin. The aim is the feel of that era's layout. No assets are copied.

**Palette by corruption stage:**

| Stage | Palette |
|-------|---------|
| 0 Opening Night | Teal, purple, magenta swizzle; chrome; felt green |
| 1–2 | Red creeping into accents; gold trim replaces chrome |
| 3–4 | Red and gold dominant; candlelight; heat shimmer |
| 5 | Black, ember red, fire. Hell itself |

**MVP art rules:**
- Minimal artwork. Placeholder-quality flat shapes are fine.
- Every image is a swappable file listed in an asset manifest, keyed by corruption stage (see [11](11-tech-architecture.md)).
- Colors come from theme variables, so a stage swap restyles the whole UI.
- Cards, chips and wheels are drawn in SVG/CSS so they scale to any screen.

**Motion:** the ball rattling around the wheel, reels slowing, the dealer flipping the hole card. Every reveal gets a short, skippable beat of suspense.

**Type:** a chunky 90s display face for headings, one clean sans for numbers and text.

## Audio (first pass)

- Synth lounge music early on, getting slower, lower and darker as the casino corrupts.
- Chip clacks, card snaps, wheel rattle, slot chimes. Big wins get a crowd reaction.
- Gaetano has no voice acting, only a short musical sting when he appears.

## Platform

- Runs in desktop and mobile browsers. No install, no server.
- Mouse/touch first, full keyboard support.
- Saves locally.

## Out of scope

- Real money, real-money odds, or links to gambling services.
- Purchases of any kind inside the game.
- Multiplayer.
