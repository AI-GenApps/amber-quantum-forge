---
status: in-progress
commit_scope: two-player
depends_on: ["03"]
---

# 04 — Deliver QR pairing and the shared lobby

## Context

Read the [design](README.md) and [verification gates](STATUS.md) before starting. Requires 03.

## Files touched or referenced

apps-games/two-player/src/{main.tsx,shell,online}, apps-games/two-player/e2e

## Implementation checklist

- [x] Add a web-only feature flag, capability checks, host screen, locally generated QR, accessible share link and join landing page. Read the fragment before app routing or telemetry.
- [x] Implement expiring invites, cancellation, regeneration, ready checks, version mismatch, retry and leave. Keep the session above PlayScreen so route changes preserve the connection.
- [x] Negotiate game selection from the intersection of enabled compatible adapters. Require both approvals and increment match generation before loading a new match.
- [ ] Test QR decoding to the intended HTTPS origin, link previews, consumed and expired links, double taps, old builds, offline fallback and navigation cleanup. Verify real scans with iOS Camera and Android Camera.
- [ ] Run the shared checks, record evidence and update this task and the status table.

Local Playwright paired two isolated Chromium contexts through the Worker and verified fragment removal and mutual readiness. Physical scans remain open.
