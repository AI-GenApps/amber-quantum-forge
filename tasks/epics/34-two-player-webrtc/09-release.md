---
status: blocked
commit_scope: two-player
depends_on: ["07", "08"]
---

# 09 — Stage, measure and roll back the pilot

## Context

Read the [design](README.md) and [verification gates](STATUS.md) before starting. Requires 07 and 08.

## Files touched or referenced

apps/duo-worker, .github/workflows, apps-games/two-player/e2e, docs-internal/setup

## Implementation checklist

- [ ] Add path-scoped CI for protocol, Worker, app, core, Playwright and staging dry runs. Deploy staging first. Confirm HTTPS origin, scoped CI access, namespace separation, TURN billing and secret rotation before production.
- [x] Publish a runbook with redacted metrics, abuse response, billing alerts, privacy disclosures, on-call checks and rollback. Validate disabling individual games, new rooms and TURN issuance independently.
- [ ] Run the device and network matrix in STATUS.md. Record failures and costs, including failed attempts. Separate deliberate failure tests from ordinary success rates.
- [ ] Release only passing adapters to an internal cohort, then 5%, 25% and all eligible hosts. Honor existing invitees regardless of host rollout sampling. Review each gate before increasing exposure.
- [ ] Rehearse restoring the previous compatible Worker and asset build without deleting the namespace. Drain active rooms before incompatible migrations. Verify local modes with the Worker unavailable.
- [ ] Run the shared checks, record evidence and update this task and the status table.

## Local delivery

The path-scoped workflow verifies the pilot and supports a manual staging deploy from main. [Runbook](runbook.md) covers secrets, redacted diagnostics, billing alerts, incident response, cohort controls and rollback. Staging and production have separate Worker names and bindings. Production has an empty allowlist and zero admission. The rollout, game and ICE switches have local tests.

## Blocked Reason

Wrangler reported an expired login that could not be refreshed and the workspace supplied no Cloudflare or TURN environment credentials. A live deployment, forced relay test, device trials, account-level alerts, secret rotation, rollback rehearsal and production cohorts remain outstanding. Keep production off.
