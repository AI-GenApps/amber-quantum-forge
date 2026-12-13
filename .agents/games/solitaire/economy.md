# Solitaire pack — economy and progression

There is **no currency**: no coins, no hint tokens, no ads, no purchases. Cosmetics are unlocked with
stars and are never sold. The numbers below are implemented in `apps-games/solitaire-core/src/economy.ts`
and `src/progress/*`; `test/economy-sync.test.ts` fails if this file and the code constants disagree, so
change both in the same commit and add a line to `decisions-log.md`.

## Stars (per win)

| Result | Stars |
|---|---|
| Win with 0 hints | 3 |
| Win with 1 to 2 hints | 2 |
| Win with 3 or more hints | 1 |
| Loss, abandoned deal, or a deal replayed after the first win | 0 |

Only the first win of a given deal counts (the deal id is `<option key>:<seed>`, for example
`klondike-d1:482`). A solved daily deal adds its stars once, like any other deal. Total stars are the sum
over all deals won. Undo and redo never cost stars; only hints do.

## Cosmetic unlocks (total stars)

| Kind | Name | Stars |
|---|---|---|
| Table theme | Lamplit Teal (default) | 0 |
| Table theme | Paper Day (light, accessibility) | 0 |
| Table theme | Plum Velvet | 15 |
| Table theme | Slate Linen | 40 |
| Table theme | Walnut Dusk | 80 |
| Card back | Brass Lattice (default) | 0 |
| Card back | Moth Wing | 10 |
| Card back | Tidepool | 30 |
| Card back | Quilt | 60 |
| Card back | Constellation | 100 |
| Card face | Parchment (default) | 0 |
| Card face | Ink and Ember (two-colour, high contrast, accessibility) | 0 |
| Card face | Four-colour suits (accessibility) | 0 |

Accessibility options are never locked behind stars.

## Daily deal and streak

- One deal per variant per UTC calendar day. Generator id `sol-daily-1`: the day number picks an entry from
  a seeded permutation of the variant's certified deal list (`apps-games/solitaire-core/src/content`), so
  every daily deal is solver-certified winnable and no deal repeats within any run of days as long as the
  certified list (400 deals for most variants). Daily variants: Klondike draw 1, Spider with the highest suit count that has at least
  200 certified deals (currently 2 suits), FreeCell.
- The daily streak counts consecutive UTC days with at least one daily deal won (any variant).
- Freeze: 1 per ISO week (Monday start, cap 1), spent automatically on exactly one missed day.
- Medallions at 3 (Spark), 7 (Ember), 14 (Brass), 30 (Lantern), 60 (Hearth) and 100 (Crown) days.
- 30-day archive; archive wins give stars and a result row but do not extend the streak.

## Scoring (display only, never affects stars, timer-independent)

| Variant | Rule |
|---|---|
| Klondike | Waste to tableau +5, to foundation +10, tableau to foundation +10, turning a tableau card face up +5, foundation to tableau -15. Draw 1: each recycle -100. Draw 3: the first two recycles are free, each later recycle -20. Never below 0. |
| Spider | Starts at 500, -1 per move (a stock deal counts as a move), +100 per completed run. Never below 0. |
| FreeCell | +10 per card on a foundation; a win adds max(0, 500 - moves). |

## Leaderboard (online, optional)

Daily-deal ranking by fewest moves, then time, validated server-side by replaying the move log with
`replay()` from the core. No rewards attach to rank.
