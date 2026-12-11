# 3D dice throw (HUD die)

`throw-frames.png`: the roll pad's die rendered every 90ms after a roll of 6
(read left to right, top row then bottom). It is thrown in, hops toward the
player three times with decaying height, spins on all three axes, and lands
flat on the result after 1s, the same time the board waits before tokens
move. Rendered from `LudoRollingDie` inside `DiceZone` in a widget test.

Previewed and approved by the user in the "Ludo Vortex dice roll preview"
artifact before it was built.
