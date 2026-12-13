# Solitaire pack — economy and progression

There is **no currency**: no coins, no hint tokens, no ads, no purchases. Cosmetics are unlocked with
stars and are never sold. Numbers below are provisional until M3 implements them; a test then asserts
that this file and the code constants agree.

## Stars (per win)

| Result | Stars |
|---|---|
| Win with 0 hints | 3 |
| Win with 1 to 2 hints | 2 |
| Win with 3 or more hints | 1 |
| Loss, abandoned deal, or a deal replayed after the first win | 0 |

Only the first win of a given deal counts. A solved daily deal adds the same stars once. Total stars are
the sum over all deals won.

## Cosmetic unlocks (total stars)

| Kind | Name | Stars |
|---|---|---|
| Table theme | Lamplit Teal (default) | 0 |
| Table theme | Plum Velvet | 15 |
| Table theme | Slate Linen | 40 |
| Table theme | Walnut Dusk | 80 |
| Table theme | Paper Day (light) | 0 (accessibility, always open) |
| Card back | Brass Lattice (default) | 0 |
| Card back | Moth Wing | 10 |
| Card back | Tidepool | 30 |
| Card back | Quilt | 60 |
| Card back | Constellation | 100 |
| Card face style | Parchment (default) | 0 |
| Card face style | Ink and Ember (two-colour, high contrast) | 0 (accessibility) |
| Card face style | Four-colour suits | 0 (accessibility) |

## Daily deal and streak

- One deal per variant per local calendar day, generated on device from the date (generator id
  `sol-daily-1`), always solver-proven winnable (Klondike draw 1, Spider 2 suits, FreeCell) with a
  harder rotation on weekends (Klondike draw 3, Spider 4 suits).
- The daily streak counts consecutive days with at least one daily deal won.
- Freeze: 1 per ISO week (cap 1), spent automatically on exactly one missed day.
- Medallions at 3, 7, 14, 30, 60 and 100 days.
- 30-day archive; archive wins give stars but do not extend the streak.

## Leaderboard (online, optional)

Daily-deal ranking by fewest moves, then time, validated server-side by replaying the move log. No
rewards attach to rank.
