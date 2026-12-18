# 18 — Slot Banks

> **Status:** plan. Nothing built yet.
> **Why:** picking a machine at a slots table is a one-click choice with no information behind it. A bank of cabinets with hidden settings, and a meter on each that hints at the setting, turns it into a read, the slots version of the croupier bias at roulette. It also gives tiered slots tables ([02](02-run-structure.md#tiered-tables)) a harder bank instead of a flat penalty.

## The bank

- A slots table is a row of **9 cabinets**: the three machines (Standard, Lucky Sevens, Fruit Stand) three times over, in a loop.
- Left and right step through the row and wrap at the ends.
- Each cabinet has a hidden **setting**: Easy, Medium or Hard.
- Switch freely before your first pull, as now. After that you're seated.

The layout repeats the machines; the settings don't. Example rows:

| Table | Cabinets 1–9 |
|-------|--------------|
| Ordinary | 1E 2M 3E 1M 2E 3E 1E 2E 3M |
| Tiered | 1H 2H 3M 1E 2H 3H 1H 2M 3H |

## Settings

A setting scales the pays, the way the Cold machine quirk does now. Starting values, to tune in the sim:

| Setting | Pays | 3×3 return (machine at 89%) |
|---------|------|------------------------------|
| Easy | ×1.04 | about 92% |
| Medium | ×1.00 | about 89% |
| Hard | ×0.94 | about 84% |

The mix by table:

| Table | Easy | Medium | Hard |
|-------|------|--------|------|
| Ordinary | 5 | 3 | 1 |
| Tiered | 1 | 2 | 6 |

On tiered slots tables the bank is the harsh part, so they roll no Cold machine or Lemon-heavy quirk. Those two stay on High Roller slots tables.

## The meter (the read)

Every cabinet shows a **progressive meter**.

- **Start:** random, in slot minimums. Easy 10–60, Medium 20–70, Hard 30–80. The ranges overlap: a Hard cabinet can show a low meter and an Easy one a high meter.
- **While you play:** each losing pull adds 5% of its stake.
- **Pays:** the whole meter on the machine's top line (three Sevens; three Bells at Fruit Stand), then it resets to its setting's low end.
- **Shown:** the amount only, never the setting.

A high meter means "probably tight" and "a bigger prize if it hits", which makes the choice more interesting than "avoid Hard". The meter adds return, so the settings get tuned with it switched on.

The planned **Havoc Jackpot** in [06](06-slots.md#progressive-jackpot-per-run) is separate: one run-wide meter, not built yet. These cabinet meters are local and small.

## Bots and sim

- Skilled and Casual pick a cabinet at random, as now.
- Expert reads the meter: it takes the lowest meter among the cabinets it can see, unless one is high enough that the prize outweighs the setting.
- Targets: an Easy cabinet is worth a few points of return over Hard. The Expert's read lifts it about a point of nights won, as croupier bias does, and Skilled stays within noise.

## Saves and Free Play

- Old saves: a node's `machines` list of 2–3 names becomes a 9-cabinet bank of Medium cabinets with meters rolled on load.
- Free Play: one Medium cabinet of each machine, meters shown, so the screen looks the same.

## Work split

| Part | Where | When |
|------|-------|------|
| Bank data, settings, meter, quirk change | `src/run/map.js`, `src/run/run.js`, `src/games/slots/engine.js`, `src/content/quirks.js` | Now; no screen changes |
| Sim: settings mix, meter, Expert read | `tools/sim/` | With the engine work |
| Carousel with left and right, meter on each cabinet | `src/ui/screens/slots.js` | After Codex's slots cleanup lands, as one small change |

Until the carousel lands, the current screen shows the seated cabinet and its neighbors, which already steps through the row.

## Open

- Should a tell beyond the meter exist (a Black Book node, or a charm that names one cabinet's setting)?
- Does a bounty or feat fit the meter, such as hitting a meter over 100 minimums?
- Should Hard cabinets hit the top line more often, so the meter is the tempting part?
