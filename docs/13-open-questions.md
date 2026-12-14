# 13 — Open Questions

## Decided

| # | Topic | Decision | Where |
|---|-------|----------|-------|
| 1 | Leaving tables | Seat minimum, then Color Up any time. Seat fee on entry. Hard cap per session | [02](02-run-structure.md) |
| 2 | Leaving the casino early | Allowed once you hold the house price. You must get past Sal's Last Table, which gets harder the more you carry. Staying earns High Water milestones | [02](02-run-structure.md) |
| 3 | Run length | 30–90 minutes, saved after every action | [02](02-run-structure.md), [11](11-tech-architecture.md) |
| 4 | Map | Fixed per act; each node leads to 1–3 next options | [02](02-run-structure.md) |
| 5 | Carryover between runs | None besides meta progress. Each run is a fresh sucker | [02](02-run-structure.md), [10](10-gaetano-and-story.md) |
| 7 | Bet sizing UI | Free chip stacking plus presets (min, 2×, 5×, 10%, 25%, all in); presets favored on mobile | — |
| 15 | Player character | A random, hopelessly underwater person each run. Archetypes set the kit | [09](09-meta-progression.md) |

## Still open

### Run structure

- **Sal's Last Table.** Not fully committed. Things to test: the mood table in [02](02-run-structure.md), Sal picking your weakest game, and what happens when he sends you back. Fallback if it doesn't play well: a simple walk-out that pays out less Clout.
- **Milestone payout timing.** Current: milestones are only awarded if you get out with the money. Alternative: award on reaching, so greedy runs that crash still pay something.
- **Repeat Offender mode.** Bring a winning sucker back at the next tier with their bigger, newly lost house. Fits the tier ladder; needs a decision on what (if anything) they keep.

### Economy

- **6. Heat at 100.** Run loss, or a showdown with a chance to survive? Current lean: a showdown.

### Games

- **8. Slots grid.** 5×3 with paylines (current) vs. 3×3 for clarity. Could start 3×3 and let a Black Book node open the 5×3 machines.
- **9. Shoe Cards going to the dealer.** Fun risk or frustrating? Current lean: keep, with the Loyal enhancement as an answer.
- **10. Strategy hints.** On by default, or off with an unlock? Current lean: on by default. The challenge should come from the run; memorizing basic strategy adds nothing.

### Meta

- **11. Starting content.** About a third of content unlocked at first boot. Too little, too much?
- **12. Archetype count at launch.** 12 is a lot of tuning. Could launch with 6 and add more.
- **13. Black Book vs. feats balance.** Should most power come from the tree (Clout grind) or from feats (play style)? Current lean: feats open content, tree opens options and small power.

### Story

- **14. Gaetano's secret.** Deal-with-the-devil direction is set. Which twist? See the three options in [10](10-gaetano-and-story.md). Current lean: option 1 (impostor devil, the real saint as the shrine keeper).
- **Former suckers.** Should Collected suckers from past runs appear as regulars in later runs?

### Presentation

- **16. Art style.** Flat retro vector, pixel art, or painted illustration? Flat vector is the cheapest to build and scales well in a browser.
- **17. Name.** "Havoc Casino" is the working title for both the game and the casino.
