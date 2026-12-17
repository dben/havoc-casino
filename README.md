# Havoc Casino

A roguelite casino game for the browser. You lost your house gambling. You have $10,000, one night at the Havoc Casino, and a mafioso named Gaetano who is far too happy to help.

Play blackjack, roulette and slots across a branching map, rig each game with cards, magnets and multipliers, and try to win your house back by dawn.

- Design docs: [docs/](docs/README.md)
- Art pipeline: [tools/art/](tools/art/README.md)
- Balance simulator: [tools/sim/](tools/sim/)

## Status

- **M0, done:** blackjack, roulette, slots and In-Between engines, Sal's Walk Out, and a balance simulator with four bot skill levels. Results are in [docs/15-balance-report.md](docs/15-balance-report.md).
- **M1, built:** blackjack, roulette and slots are playable in free play, with 10 items per game, blunder warnings and the Strategy Card. Open it from the title screen or **Night → Free Play**.
- **M2, built:** a full Act 1 night.
- **M3, built:** the whole night, from 8 PM to dawn: three acts, three bosses (Sal, Countess Valentina, Gaetano), the Cage, High Water milestones, and Frankie's tutorial night. **New Night** starts the tutorial the first time; replay it from **Night → Tutorial**. What's left out is listed in [docs/12-roadmap.md](docs/12-roadmap.md).
- **M4, built:** the meta layer. Feats open locked items, Clout buys Black Book nodes, the Collection tracks everything, and corruption follows your nights. Gaetano offers Favors at the Booth and deals Sette e Mezzo at dawn. Find the Black Book and Collection on the title screen or the **Night** menu.

## Run it

```bash
npm install
```

```bash
npm run dev
```

Open the printed URL. Use the console bar at the bottom to move between screens (Drinks replaces Tables during a run). **Options** previews a corruption stage (0, 1, and a stage 5 preview); by default the look follows your nights. Add `?stage=5` to the URL to start there.

```bash
npm test
```

```bash
npm run build
```

Balance simulator (about 7 minutes; `--scale 0.1` for a quick pass, `--game slots` for one game, `--game run` for whole nights):

```bash
npm run sim
```

```bash
npm run sim -- --report docs/15-balance-report.md
```

The build in `dist/` is a static site that works from any folder.
