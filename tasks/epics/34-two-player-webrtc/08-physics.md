---
status: in-progress
commit_scope: two-player
depends_on: ["06"]
---

# 08 — Validate fast motion with Air Hockey

## Context

Read the [design](README.md) and [verification gates](STATUS.md) before starting. Requires 06.

## Files touched or referenced

apps-games/two-player/src/{online,games/73-air-hockey}, apps-games/two-player/test

## Implementation checklist

- [x] Map touch positions into the existing seat coordinate system. Normalize unequal screen sizes. Verify both players see the needed arena and can control only their paddle.
- [x] Separate 60 Hz simulation from network cadence. Add sequenced movement, reliable releases, held-input expiry, bounded interpolation and periodic full projected frames. Keep collisions and scores authoritative.
- [ ] Measure bufferedAmount, snapshot size, correction distance, frame time and bytes per match. Drop superseded motion before it queues. Never drop a scoring event.
- [ ] Test 0%, 2% and 5% loss, reordered motion, stale release, reconnect during a rally and a slow receiver. Require bounded queues, no stuck paddle, identical final scores and smooth play on physical phones.
- [ ] Run the shared checks, record evidence and update this task and the status table.

Local Chromium verified both upright seats on unequal viewports and reliable release. All 63 hockey core tests passed. Synthetic 0%, 2% and 5% movement loss tests cover coalescing, refresh and expiry. Real rally recovery, bandwidth and device smoothness remain unqualified.
