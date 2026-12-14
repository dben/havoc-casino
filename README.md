# Havoc Casino

A roguelite casino game for the browser. You lost your house gambling. You have $10,000, one night at the Havoc Casino, and a mafioso named Gaetano who is far too happy to help.

Play blackjack, roulette and slots across a branching map, rig each game with cards, magnets and multipliers, and try to win your house back by dawn.

- Design docs: [docs/](docs/README.md)
- Art pipeline: [tools/art/](tools/art/README.md)

## Status

Layout preview. The screens show the late-90s look with sample data; game logic arrives with the M0–M2 milestones in [docs/12-roadmap.md](docs/12-roadmap.md).

## Run it

```bash
npm install
```

```bash
npm run dev
```

Open the printed URL. Use the console bar at the bottom to move between screens. **Options** switches the corruption stage (0, 1, and a stage 5 preview). Add `?stage=5` to the URL to start there.

```bash
npm test
```

```bash
npm run build
```

The build in `dist/` is a static site that works from any folder.
