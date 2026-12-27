---
status: in-progress
commit_scope: two-player
depends_on: ["06"]
---

# 07 — Measure timing fairness with Palm Slap

## Context

Read the [design](README.md) and [verification gates](STATUS.md) before starting. Requires 06.

## Files touched or referenced

apps-games/two-player/src/{online,games/34-palm-slap}, apps-games/two-player/test

## Implementation checklist

- [x] Estimate offset and uncertainty from monotonic round trips. Schedule countdown sufficiently ahead for both clients, wait for acknowledgments and reschedule missed starts.
- [x] Queue both seats against the same host tick window. Bound client timestamps, reject stale input, preserve core rules for ties and pause when timing quality exceeds the tested envelope.
- [ ] Replay identical scripted actions with roles reversed under 20, 80 and 150 ms RTT, asymmetric delay, jitter and loss. Measure start skew and outcome differences.
- [ ] Require identical outcomes for mirrored non-boundary fixtures and p95 start skew below 50 ms at 80 ms RTT on the pilot matrix. Keep the game disabled if fairness fails. Test switching from game 33 without re-pairing.
- [ ] Run the shared checks, record evidence and update this task and the status table.

Local tests exercise 20/80/150 ms synthetic RTT, jitter and asymmetric delay. Chromium peers switched from Tic-Tac-Toe to Palm Slap and reached the same exchange result. Mirrored outcome and physical p95 qualification remain open. No production enablement.
