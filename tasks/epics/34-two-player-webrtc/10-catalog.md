---
status: pending
commit_scope: two-player
depends_on: ["09"]
---

# 10 — Expand by tested game capability

## Context

Read the [design](README.md) and [verification gates](STATUS.md) before starting. Requires 09.

## Files touched or referenced

apps-games/two-player/src/{catalog,online,games}, apps-games/two-player-core/src/match, tasks/epics/34-two-player-webrtc

## Implementation checklist

- [ ] Generate a reviewed coverage matrix from current entries. Track adapter, action validator, projection, device evidence and exclusion reason. Create a separate follow-up task for each small batch.
- [ ] Prioritize public turn games, then discrete reaction and continuous movement where a pilot passed. Require per-game legal and invalid action tests, perspective checks, reconnect and rematch.
- [ ] Audit hidden games separately. Handle holdFor without a shared-device overlay. Test every guest frame including recovery and results for forbidden data. Keep 116-poker disabled until its FullTable and extra bot seats have a safe design.
- [ ] Verify every catalog entry is either independently enabled with evidence or explicitly local-only. Preserve the default-off behavior for new entries.
- [ ] Run the shared checks, record evidence and update this task and the status table.
