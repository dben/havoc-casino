# Gaetano's Deals

Once a night, Gaetano can rescue a run that is too short at the Velvet Rope.
Code: `dealOffer` / `takeDeal` in `src/run/run.js`. UI: the rope screen (`actEnd` in `src/ui/run/start.js`).
Tests: `tests/deals.test.js`.

## When he offers

All of these must hold:

- All archetypes qualify outside the tutorial.
- At the Act 1 or Act 2 rope. No deal has been taken yet this night.
- The rope gap is larger than your available credit (`credit − markers`).
- The excess past your credit is no more than **2× the act's fixed boss base minimum**
  (`BOSS_MINIMUM`: $2,000 at Act 1, $20,000 at Act 2).

Otherwise the rope works exactly as before: step past it, take a gap marker within credit, or call it a night.
Sal's Last Stand ([02](02-run-structure.md#last-stand)) can show beside a deal; you pick one.

## Terms

Every deal spends all your available credit as an ordinary rope marker. Like a rope loan, it skips the
next act's vig, but older markers still pay vig, and Collection follows if you end up past your credit.
The rest of the gap is waived and you get no cash for it. The screen previews the marker, the waived
amount and each deal's cost. To decline, call it a night.

He offers two different deals that you can actually pay. If only one is payable, he offers that one.
The order comes from the seed and the act, so reloading never rerolls the pair.

| Deal | Cost |
| --- | --- |
| The Pawn | Forfeit this act's boss charm (Sal's at Act 1, Valentina's at Act 2). Only offered if you own one. |
| The Favor | +40 Heat at once, paid in full. Only offered if your Heat stays under 100 and under your Heat cap (74 with Mirror Shades). |
| The Partnership | Gaetano takes 25%, rounded up, of each positive table net during the next act (that act's boss table included). Bounties don't count, and nothing is taken from a table where you're caught. It expires when that act ends. |

While The Partnership is active, the table rail shows Gaetano's share, the act it ends with, and the cut so far.
Profit and the Rope/House gap already have the cut taken off, and the session summary lists it.

## Save state

`S.deal = { id, act, credit, waived, charm?, until?, cut? }`. If it's present, the night's deal has been used.
Saves without it have no deal yet.
