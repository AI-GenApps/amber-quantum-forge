---
status: in-progress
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

The path-scoped workflow verifies the pilot and supports a manual staging deploy from main. [Runbook](runbook.md) covers secrets, redacted diagnostics, billing alerts, incident response, cohort controls and rollback. Staging and production have separate Worker names and bindings. The initial production configuration had an empty allowlist and zero admission. The rollout, game and ICE switches have local tests.

## Staging deployment on 2026-12-28

Published commit `a17bb28b` with 259 validated assets to [duo-pilot-staging](https://duo-pilot-staging.apis.workers.dev). Initial admission was closed and returned HTTP 403. The active Worker version is `f42e7622-8971-44d3-8d9c-a51f674737eb`. The staging allowlist includes Tic Tac Toe, Palm Slap and Air Hockey. Production was unchanged.

Eight local Worker tests and seven local multiplayer browser tests passed. Two isolated Chromium contexts on the same machine created a room, joined, played a Tic Tac Toe move and left successfully on each path. The browser test restricted candidate choices without changing deployed code.

| Path | Observed connection time |
| --- | --- |
| Direct | 224 ms |
| Forced relay | 334 ms |
| TURN over UDP only | 372 ms |
| TURN over TLS on port 443 only | 293–295 ms |

These single samples measure connection time after pairing notification. They do not measure gameplay latency or count as device qualification. Verify physical scans, access controls, billing alerts, rotation, CI credentials, rollback and the device matrix before production.

## Production on 2026-12-28

The release owner approved all nine two-phone adapters at 100% admission on duo-pilot-production.apis.workers.dev. Parties remain off. Production builds tag opt-in analytics as production and ignore the developer-mode flag. The owner will handle billing alerts directly in the Cloudflare account. The physical-device matrix and rollback drill remain open.

[GitHub Actions](https://github.com/AI-GenApps/amber-quantum-forge/actions/runs/52234095981) published `2e9c957f` to the original production Worker as Worker version `a8fab514-89bf-4ca4-8a67-b30a0b6bc9f2`. The first run stopped before publishing on an obsolete empty-allowlist assertion. The corrected test checks the nine games, TURN and party isolation. All 1,517 app tests passed.

Live room creation and cleanup succeeded for all nine games. Party creation returned 404. Two isolated Chromium sessions paired, exchanged a Tic Tac Toe move and left on both direct and forced TURN paths. Diagnostics remained hidden with the developer flag set. Production analytics tags and redaction were verified using intercepted SDK requests. Live PostHog ingestion was not tested.

## Consolidated production origin

[Production](https://w3games-two-player.apis.workers.dev) now serves the entire game catalog and the two-phone Worker. [Deployment](https://github.com/AI-GenApps/amber-quantum-forge/actions/runs/52237747191) published `f1a3178f` as version `003d0f4a-ba3e-4b8c-b018-9beb5caf6813`. The static publisher excludes this game.

All nine games opened and closed rooms. Direct and forced TURN play passed with diagnostics hidden. An existing browser profile retained sound and frame-rate settings. Intercepted analytics requests passed production tagging, consent and privacy checks. The party endpoint remained closed.

[Retirement](https://github.com/AI-GenApps/amber-quantum-forge/actions/runs/52239270058) removed the separate production Worker after these checks. Its invites no longer work. Browser storage from that separate origin does not transfer. Staging remains independent.
