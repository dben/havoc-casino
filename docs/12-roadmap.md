# 12 — Roadmap

Each milestone ends with something playable.

## M0 — Engines and simulator

- Repo setup: Vite, Vitest, folder layout from [11](11-tech-architecture.md)
- Seeded RNG with streams
- Payout pipeline and hook bus
- Blackjack, roulette and slots engines (no UI), with tests
- Sim tool: base edge/RTP of each game matches known values

**Done when:** the sim reports ~0.6% blackjack edge, 5.26% American roulette edge, and a stable slots RTP.

## M1 — Playable tables

- Blackjack, roulette and slots screens with bet placement and animations
- A "free play" mode to sit at any table with a set bankroll
- First 10 items per game wired through hooks

**Done when:** each game is fun for 10 minutes on its own.

## M2 — One act

- Map generation for Act 1
- Node types: tables, Bar, Gift Shop, Encounter (5 events), Gaetano's Booth
- Bankroll, minimums, comps, rewards, markers, Heat
- Seat fees, seat minimums and session caps
- Sal the Pit Boss (Act 1 boss and exit table)
- Scram flow, using a temporary low house price for testing
- Save after every action, resume on reload
- Run start (Shrine, generated sucker, Gaetano's Offer) and run end screens

**Done when:** a full Act 1 run takes ~20 minutes and feels like a roguelite.

## M3 — Full run

- Acts 2 and 3, Velvet Ropes, Countess Valentina, Gaetano with Sette e Mezzo
- ~40 charms, ~15 rig items per game, 15 encounters
- House tier 1 win/lose flow

**Done when:** tier 1 is winnable and the sim win-rate targets are close.

## M4 — Meta layer

- Profile save, Clout, the Black Book (first ~40 nodes)
- Collection screen and feats (first ~40)
- Characters 2–5
- House tiers 2–4, Deeds

**Done when:** 10 consecutive runs each open something new.

## M5 — Content expansion

- Push toward content targets in [09](09-meta-progression.md)
- Additional games in the order from [07](07-more-games.md)
- More bosses and encounters
- Gaetano's Respect track and shrine scenes
- Former suckers as recurring encounters

## M6 — Polish and release

- Audio, music by time of night
- Art pass, juice on big wins
- Terms, challenges, daily run
- Settings, accessibility, save export
- Release on itch.io / GitHub Pages
