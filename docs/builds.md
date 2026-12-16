# Gaetano’s builds

On a new night, light the candle and open **Gaetano’s builds**. You can inspect every pair, including locked ones, and switch back to the three regular offers before choosing. The starter replaces the opening offer. It stacks with your archetype.

The first table that awards Silver or Gold comps puts your partner in the last reward slot. You still pick one reward. Skipping the partner spends that opportunity. Each Gift Shop and reroll uses one general slot for an unowned item from another unlocked build. Buying a starter there gives the item alone, without Gaetano’s opening terms or another Silver invitation.

| Build | Unlock for future nights | Starter | Silver partner |
| --- | --- | --- | --- |
| Martyr | Available immediately | Grudge banks a third of lost money up to three table minimums. It cashes only on a win at that table that bets more than the last losing round fed it, so you have to press your bet. | Last Laugh boosts wins after losing twice the current stake. Consider betting smaller after losses. |
| Card Sharp | Available immediately | Marked Deck shows upcoming aces and kings during play. | Cold Read pays more when you saw the hole card or drew a marked card. |
| Mechanic | Make five paid slot pulls across nights | Parts Bin saves a visible symbol for a swap on the same reel during a later pull. | Flywheel restores a spent control after five paid pulls with no payout. |
| Inside Man | Finish a table at 50+ Heat | Start with 35 extra Heat. At 50+, cheat actions cost half Heat rounded up. | Dirty Money boosts wins at 50 and again at 75 Heat. |
| Debtor | Finish a table owing markers | Borrow $5,000. Loan Shark boosts wins for each $2,500 owed up to $7,500. | Line of Credit doubles comp action while owing at least $7,500. |
| High Roller | Finish a High Roller table | Big Spender rewards risking at least a quarter of your bankroll. | All In adds a fifth of the amount risked when staking at least half. |

A table where you get caught doesn't count toward any unlock.

The Ex-Dealer starts at 15 Heat, so the Inside Man build takes him to 50 at the door: the half-price cheats work from the first table. Watch this pairing in playtests.

Ideas for more build items and new builds are in [future-unlockables.md](future-unlockables.md).

## Playtesting

Start the dev server with `npm run dev`. Append `?builds=1` to the local URL before the hash, then start a **new night**. All six builds and every archetype are available. Test nights have a separate save slot and survive reloads. Test nights do not write unlock progress or the remembered archetype. Remove the query and reload to return to your regular save.

Run `npm run sim -- --game builds --scale 0.4` to compare 200 identical seeds per opening. The skilled bot takes the partner and uses visible marked cards and slot swaps. It keeps its normal betting, borrowing and Heat decisions. These results measure how the openings work with that policy. They do not estimate the win rate of players specializing in each build.
