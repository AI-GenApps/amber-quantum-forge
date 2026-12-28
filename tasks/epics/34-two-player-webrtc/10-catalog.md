---
status: in-progress
commit_scope: two-player
depends_on: ["09"]
---

# 10 — Expand by tested game capability

## Context

Read the [design](README.md) and [verification gates](STATUS.md) before starting. Requires 09.

## Files touched or referenced

apps-games/two-player/src/{catalog,online,games}, apps-games/two-player-core/src/match, tasks/epics/34-two-player-webrtc

## Implementation checklist

- [x] Generate a reviewed coverage matrix from current entries. Track adapter, action validator, projection, device evidence and exclusion reason. Create a separate follow-up task for each small batch.
- [ ] Prioritize public turn games, then discrete reaction and continuous movement where a pilot passed. Require per-game legal and invalid action tests, perspective checks, reconnect and rematch.
- [ ] Audit hidden games separately. Handle holdFor without a shared-device overlay. Test every guest frame including recovery and results for forbidden data. Keep 116-poker disabled until its FullTable and extra bot seats have a safe design.
- [x] Verify every catalog entry is either independently enabled with evidence or explicitly local-only. Preserve the default-off behavior for new entries.
- [ ] Run the shared checks, record evidence and update this task and the status table.

## Progress

[Generated catalog matrix](coverage.md) • [Public turns batch](10a-public-turns.md) • [Forced boards and bonus turns](10b-grid-turns.md) • [Privacy audit](10c-private-games.md)

Nine games can opt in on the pilot build. The remaining 95 are local only. The catalog test compares the client build, Worker environments and protocol list, checks every entry against the default-off rule and regenerates the matrix with `bunx vitest run test/online.test.ts -u` from the web game directory. Review every changed row before accepting an update.

Phase 09 device and cost gates remain open. Keep additional reaction and continuous games local until the relevant pilots pass. Review private handoff games, hidden cards and Poker separately before enabling them.

## Main branch integration

Merged origin/main at `d393d534` before expanding beyond six pilot games. The pilot uses the Thumbfoolery home, favourites, game thumbnails, dock and updated poker controls. Its main stylesheet matches the production asset byte for byte. The QR flow uses the game tile’s open button so the new favourite button cannot intercept selection. Verify the hosted home and play a normal and forced relay match before resuming the catalog rollout.

Staging version `0403d719-ff8a-40f7-866e-58d18a3f5660` passed the hosted home and Four in a Row checks on both normal and forced TURN connections. The guest opted into diagnostics for the relay check. Player tabs showed none. Local checks passed for all 1,510 app tests, 20 offline browser cases and 11 multiplayer cases, including three rerun with the updated turn prompts. Physical phone qualification remains open.
