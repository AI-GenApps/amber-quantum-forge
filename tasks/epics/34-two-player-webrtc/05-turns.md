---
status: pending
commit_scope: two-player
depends_on: ["04"]
---

# 05 — Ship a private Tic-Tac-Toe vertical slice

## Context

Read the [design](README.md) and [verification gates](STATUS.md) before starting. Requires 04.

## Files touched or referenced

apps-games/two-player/src/{shell/PlayScreen.tsx,catalog/module.ts,online,games/33-tic-tac-toe}, apps-games/two-player-core/src/match/runner.ts (reference)

## Implementation checklist

- [ ] Extract a presenter seam around the local runner. Keep existing same-device and bot paths unchanged. Add one upright responsive Seat per phone and a separate online result display.
- [ ] Implement adapter 33, host-only runner, guest action validation, turn revision, rejection handling and projected reliable snapshots. Synchronize phase transitions, alternating starts, scores and final results.
- [ ] Add consent-based rematch and a fresh host seed. Ignore stale frames and exclude online matches from the local tournament tally.
- [ ] Run two-browser matches covering win, draw, illegal move, double submission, late old-round actions and rematch. Assert identical scores after each turn and no second QR scan.
- [ ] Run the shared checks, record evidence and update this task and the status table.
