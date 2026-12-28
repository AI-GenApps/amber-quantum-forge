---
status: in-progress
commit_scope: two-player
depends_on: ["05", "06"]
---

# 10a — Public turn games

- [x] Review Bubble Nim, Reversi and Four in a Row. All use the grid engine with public boards, one active player and no device handoff.
- [x] Validate ordered runs on the six-by-six sheet, squares on the eight-by-eight board and drops in seven columns. Preserve the nine-square bound for Tic Tac Toe. The host checks the active seat and current board before accepting a move.
- [x] Validate each projected frame for both seats. Exercise invalid and legal actions, restore from the host, play to a shared result and reset the match.
- [x] Decode the QR and take a turn on each side in two Chromium contexts. Verify diagnostics are absent by default and enabling them on the guest leaves the host unaffected.
- [x] Verify recovery after a forced channel close for each new game.
- [ ] Check physical QR scans, touch controls, orientation and recovery on the phase 09 device matrix before production.

## Verification

Repository checks, all 68 typecheck tasks and the root tests passed. The app passed 1,481 tests. The six pilot rule suites passed 280 tests, the protocol passed three, the Worker passed eight and the browser suite passed eleven. The static assets and staging dry run passed.

Cloudflare staging version `daa4165c-d50f-4457-9ddb-3784628fcdde` serves protocol duo-1.1. Refresh both tabs before creating an invite. The first hosted check timed out opening the game before room creation. Two subsequent normal Four in a Row sessions passed with diagnostics hidden on both sides. A forced TURN session passed with relay confirmed on the opted-in guest and diagnostics hidden on the host. Both sides played a move before leaving in each session. These were isolated Chromium contexts on one machine.
