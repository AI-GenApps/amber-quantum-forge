---
status: in-progress
commit_scope: two-player
depends_on: ["05"]
---

# 06 — Handle interruptions and restore matches

## Context

Read the [design](README.md) and [verification gates](STATUS.md) before starting. Requires 05.

## Files touched or referenced

apps-games/two-player/src/{online,shell,loop}, apps/duo-worker/src, apps-games/two-player/e2e

## Implementation checklist

- [x] Use gameplay heartbeats and page lifecycle signals to pause and neutralize inputs. Distinguish temporary disconnect from failure. Keep the signaling socket free of periodic application traffic.
- [ ] Implement resume-token exchange for fresh tickets, host ICE restart, channel rebuild, snapshot baseline and ready countdown. Invalidate previous input generations and cap retry duration.
- [x] Handle storage expiry, explicit leave, tab reload, lost host and grace timeout with a clear abandoned result. Cancel timers and release sockets, listeners and RTC resources.
- [ ] Test signaling-only loss, background and return, Wi-Fi to cellular handoff, duplicate reconnect attempts and host termination. Verify no phantom win, duplicate move or stuck control.
- [ ] Run the shared checks, record evidence and update this task and the status table.

Local Chromium verified background pause, mutual resume with the previous board, explicit leave and recovery after forcing the reliable channel closed. Recovery rebuilds the peer connection for fresh ICE. Physical handoff and real host loss remain open.

On 28 December 2026 the full pairing job failed while requesting a replacement invite. The case passed alone. Run it with the reload and QR checks in a fresh local Worker so earlier matches do not consume its request budget. After reload, wait for both boards to accept input before clicking the guest's square. All three recovery checks passed locally together.
