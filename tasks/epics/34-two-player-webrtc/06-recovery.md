---
status: pending
commit_scope: two-player
depends_on: ["05"]
---

# 06 — Handle interruptions and restore matches

## Context

Read the [design](README.md) and [verification gates](STATUS.md) before starting. Requires 05.

## Files touched or referenced

apps-games/two-player/src/{online,shell,loop}, apps/duo-worker/src, apps-games/two-player/e2e

## Implementation checklist

- [ ] Use gameplay heartbeats and page lifecycle signals to pause and neutralize inputs. Distinguish temporary disconnect from failure. Keep the signaling socket free of periodic application traffic.
- [ ] Implement resume-token exchange for fresh tickets, host ICE restart, channel rebuild, snapshot baseline and ready countdown. Invalidate previous input generations and cap retry duration.
- [ ] Handle storage expiry, explicit leave, tab reload, lost host and grace timeout with a clear abandoned result. Cancel timers and release sockets, listeners and RTC resources.
- [ ] Test signaling-only loss, background and return, Wi-Fi to cellular handoff, duplicate reconnect attempts and host termination. Verify no phantom win, duplicate move or stuck control.
- [ ] Run the shared checks, record evidence and update this task and the status table.
