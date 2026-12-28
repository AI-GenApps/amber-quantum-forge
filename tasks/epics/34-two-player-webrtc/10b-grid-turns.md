---
status: in-progress
commit_scope: two-player
depends_on: ["05", "06"]
---

# 10b — Forced boards and bonus turns

- [x] Verify public projections for Super Tic Tac Toe, Mancala and Dots and Boxes.
- [x] Bound actions and views, preserve forced boards and extra turns, test rejection and rematches.
- [x] Pair two browser contexts per game and recover after disconnect.
- [ ] Verify physical device controls and scans before production.

## Local evidence

All three grid games use public state with separate seat identities. The match tests rejected a move outside the forced board, verified a bonus move after sowing into the Mancala store, and preserved the guest's turn after completing a box. Each match reached a shared result and reset for a rematch.

All 1,513 app tests passed. All 14 multiplayer browser cases passed with the redesigned game tiles, including QR decoding and interrupted turns. The three new games passed 126 rule tests. Three protocol and eight Worker tests passed. Repository checks, all 68 typecheck tasks, root tests, the asset check and Worker dry runs passed.

Protocol duo-1.2 requires the web app and Worker to ship together. This batch was verified locally. The previous hosted result in the parent task covers the six-game build only.
