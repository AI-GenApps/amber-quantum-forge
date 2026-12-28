# Release D · Shared-room catalog expansion

- [x] 01 · Add all eight remaining public turn games to the server table with strict actions, seat views and browser coverage. Preserve Quick pair, offline play and direct game isolation.

Use the existing board components and pure engines. Keep full Chess repetition history on the server. Test wrong-seat and stale moves, both player orders, dice, legal moves, rematch and reload. Realtime games outside the existing pilot need per-game timing, transport and device qualification before rollout.

Chess, Checkers, Wall Dash, Dot Bloom, Backgammon, Dice Sheet, Dice Sheet 2 and Shut the Box bring the shared catalog to 24 games for two, including two options for groups of three to five. All 16 opening-order simulations reached a result with serialized views and stale input checks. Browser tests opened all eight and played both sides of Chess across a host reload. The production Worker dry run and all 41 Worker tests passed.
