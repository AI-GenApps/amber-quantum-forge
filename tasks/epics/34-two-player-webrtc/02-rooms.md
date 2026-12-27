---
status: in-progress
commit_scope: two-player
depends_on: ["01"]
---

# 02 — Build the room Worker and signaling service

## Context

Read the [design](README.md) and [verification gates](STATUS.md) before starting. Requires 01.

## Files touched or referenced

apps/duo-worker, packages/duo-protocol, scripts/games/cloudflare.ts (reference only)

## Implementation checklist

- [x] Create the Worker workspace, static asset binding, staging and production configurations, SQLite class migration and local Wrangler tests. Keep production disabled.
- [x] Implement create, join, ticket, upgrade and leave as specified in the design. Apply per-source rate limits before allocating rooms. Limit pre-auth sockets and issue stable, non-sensitive errors.
- [x] Implement the signaling allowlist, socket attachments, reconnect generation and alarm cleanup. Keep only the next deadline scheduled. Check token expiry even after storage deletion.
- [ ] Race two joins in the Workers test runtime. Assert one success, one rejection, no seat takeover. Test stale sockets, origin mismatch, payload limits, alarm retries, hibernation recovery, expired tickets and missing rooms.
- [x] Build the app and run a Wrangler staging dry run. Verify assets, invite landing and JSON API errors locally.
- [ ] Run the shared checks, record evidence and update this task and the status table.

Local Wrangler verified origin and payload checks, unknown rooms, competing claims, cleanup, ticket replay, socket replacement and gameplay rejection. Staging dry run passed. Forced hibernation, alarm retry and timed expiry drills remain open.
