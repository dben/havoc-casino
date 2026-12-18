# 18 — Slot Banks

> **Status:** built: engine, run, sim and screen.
> **Why:** picking a machine at a slots table is a one-click choice with no information behind it. A bank of cabinets with hidden settings, and a meter on each that hints at the setting, turns it into a read, the slots version of the croupier bias at roulette. It also gives tiered slots tables ([02](02-run-structure.md#tiered-tables)) a harder bank instead of a flat penalty.

## The bank

- A slots table is a row of **9 cabinets**: the three machines (Standard, Lucky Sevens, Fruit Stand) in a shuffled order, looped three times.
- Left and right step through the row and wrap at the ends.
- Each cabinet has a hidden **setting**: Easy, Medium or Hard.
- Switch freely before your first pull, as before. After that you're seated.
- You sit down at the first cabinet.

Example rows (1, 2, 3 are the machines):

| Table | Cabinets 1–9 |
|-------|--------------|
| Ordinary | 1E 2M 3E 1M 2E 3E 1E 2E 3M |
| Tiered | 1H 2H 3M 1E 2H 3H 1H 2M 3H |

## Settings

A setting scales line pays. Returns are measured with the meter included (3×3, minimum bets):

| Setting | Pays | Meter starts (minimums) | Return | From the meter |
|---------|------|-------------------------|--------|----------------|
| Easy | ×0.97 | 10–60 | 89% | 3% |
| Medium | ×0.93 | 20–70 | 88% | 4% |
| Hard | ×0.87 | 30–80 | 83% | 5% |

The mix, by weight:

| Table | Easy | Medium | Hard |
|-------|------|--------|------|
| Ordinary (and High Roller) | 5 | 3 | 1 |
| Tiered (Tight bank quirk) | 1 | 2 | 6 |

**Tight bank** is a harsh slots quirk ("Most machines here are set to pay less."). An ordinary slots table that rolls harsh always gets it, which makes it a tiered table. High Roller slots tables never get it; they keep Cold machine and Lemon-heavy reels.

## The meter (the read)

Every cabinet has a **jackpot meter**, labeled JACKPOT on the cabinet.

- **Start:** random in its setting's range, in slot minimums. The ranges overlap, so a Hard cabinet can show a low meter and an Easy one a high meter.
- **While you play:** each losing pull adds 5% of its stake.
- **Pays:** the whole meter when the machine's jackpot symbol fills the middle row, then restarts at its setting's low end. Paid as it stands, outside the item pipeline.

| Machine | Jackpot | About once in |
|---------|---------|---------------|
| Standard | Sevens across the middle row, Wilds count | 1,000 pulls |
| Lucky Sevens | Sevens across the middle row, no Wilds | 1,500 pulls |
| Fruit Stand | Double Bars across the middle row | 1,000 pulls |

The jackpot is the middle row only. "Sevens on any line" hits about once in 250 pulls, which made a 45-minimum meter worth about 18 points of return.

A high meter means "probably tight" and "a bigger prize if it hits". The read below still lands on a Hard cabinet when its meter is high enough.

The planned **Havoc Jackpot** in [06](06-slots.md#progressive-jackpot-per-run) is separate: one run-wide meter, not built yet. These cabinet meters are local and small.

## Bots and sim

- Casual and Skilled sit at the first cabinet.
- Expert walks the bank and weighs each setting by how likely the cabinet's meter is under it (each range is uniform, weighted by the table's mix), plus the meter's own value (`readBank` in `src/games/slots/policies.js`).

Sim, 20,000 twenty-pull sessions:

| Bank | Blind pick | Meter read | Read lands on Hard |
|------|------------|------------|--------------------|
| Ordinary | 87.4% | 89.9% | 12% |
| Tight | 84.4% | 86.6% | 36% |

Whole nights (1,000 a line): Skilled 17.5% → 16.7%, Expert 23.8% → 22.2%, both inside the noise. Skilled slots return by act went from 9% / 27% / 46% to 9% / 29% / 39%. The read is worth about 2.5 points of slot return, too small to show up in whole nights. Slots are a small share of a night.

The first tune (pays ×1.00 / ×0.96 / ×0.90) left slots about 3 points looser than before once meters paid, so every setting came down 3 points.

## Saves and Free Play

- Old saves: a node's `machines` list becomes Medium cabinets with a meter of 45 minimums (`bankOf` in `src/run/map.js`). A session saved mid-play before this change keeps its old rules.
- The tutorial and boss tables have no settings or meters.
- Free Play is unchanged: no settings, no meters.

## API

- `run.ctl.bank()`: each cabinet's machine and meter in dollars, never its setting.
- `run.ctl.cabinet()`: the seated cabinet's index.
- `run.ctl.switchMachine(to)`: a cabinet index, or a machine id (the next cabinet of that machine to the right, else to the left).
- `run.ctl.machines()`: the seated machine, then the machines either side. The current screen shows those two as neighbors, so clicking one already steps through the loop.

## Screen

- **‹ ›** beside the seated cabinet step left and right; clicking a dimmed neighbor does the same. Both lock after the first pull.
- **Jackpot** meter over each cabinet's crown. A neighbor's sits at the edge nearest the seated cabinet, so it shows on narrow screens.
- Nine lights under the seated meter mark your place in the row.
- A jackpot adds "Jackpot! $X." to the pull's message.
- Free Play has the arrows but no meters or lights.

## Open

- Should a tell beyond the meter exist (a Black Book node, or a charm that names one cabinet's setting)?
- Does a bounty or feat fit the meter, such as hitting a meter over 100 minimums?
- Should Jackpot Fever ([08](08-run-items.md)) feed these meters faster?
