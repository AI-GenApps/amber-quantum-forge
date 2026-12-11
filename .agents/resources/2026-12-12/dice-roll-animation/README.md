# Dice roll animation (HUD die)

`strip.png`: the roll pad's die rendered every 90ms after a roll of 6 (from 2):
it wobbles through other faces for ~650ms, then lands on 6 with a settle
bounce (~180ms). Rendered from `LudoRollingDie` in a widget test at 120x120.

Cause of the missing animation: the board's animated `LudoDiceComponent` has
`paintsOnCanvas: false` (it only times the roll before tokens move); the
visible dice (roll pad + pod last-roll chips in all four layouts) were static
`CustomPaint`s that swapped straight to the new face.
