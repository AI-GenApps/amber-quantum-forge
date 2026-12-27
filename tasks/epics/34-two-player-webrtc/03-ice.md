---
status: in-progress
commit_scope: two-player
depends_on: ["02"]
---

# 03 — Connect peers through managed STUN and TURN

## Context

Read the [design](README.md) and [verification gates](STATUS.md) before starting. Requires 02.

## Files touched or referenced

apps/duo-worker/src, apps-games/two-player/src/online, apps-games/two-player/e2e

## Implementation checklist

- [ ] Provision separate staging TURN credentials through the Cloudflare dashboard and Worker secret bindings. Mock Cloudflare in CI. Validate upstream responses, timeouts, redaction and issuance budgets.
- [x] Implement the authenticated ice route, offerer-only negotiation, candidate queue, negotiation generations and both data channels. Add a staging-only relay policy for tests.
- [ ] Use two isolated browser contexts to exchange a nonce and response in both directions. Verify gameplay data never enters the signaling Worker. Test delayed candidates, duplicate offers and channel closure.
- [ ] On staging prove direct and forced TURN paths using selected candidate stats. Exercise UDP and restricted-network TCP/TLS where available. Confirm denied credentials surface an actionable retry and no permanent key appears in assets or logs.
- [ ] Run the shared checks, record evidence and update this task and the status table.

Local Worker tests exercise TURN response filtering, failure paths and TTL. Wrangler login expired and no TURN credentials were supplied. Hosted relay and UDP restriction tests remain open. Local direct tests can proceed independently.
