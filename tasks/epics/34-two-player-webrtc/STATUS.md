# Epic 34 — Two phones with WebRTC

[Mobile packaging and store distribution](../42-two-player-mobile/STATUS.md) are tracked in Epic 42.

[Architecture and pairing contract](README.md) • [Pilot runbook](runbook.md) • [Production · 24 shared games and nine Quick pair games](https://w3games-two-player.apis.workers.dev) • [Release evidence](09-release.md#consolidated-production-origin)

| Task | Depends on | Status |
| --- | --- | --- |
| [01 Define the online boundary and test harness](01-contracts.md) | — | [x] completed |
| [02 Build the room Worker and signaling service](02-rooms.md) | 01 | [~] in-progress |
| [03 Connect peers through managed STUN and TURN](03-ice.md) | 02 | [~] in-progress |
| [04 Deliver QR pairing and the shared lobby](04-lobby.md) | 03 | [~] in-progress |
| [05 Ship a private Tic-Tac-Toe vertical slice](05-turns.md) | 04 | [x] completed |
| [06 Handle interruptions and restore matches](06-recovery.md) | 05 | [~] in-progress |
| [07 Measure timing fairness with Palm Slap](07-reaction.md) | 06 | [~] in-progress |
| [08 Validate fast motion with Air Hockey](08-physics.md) | 06 | [~] in-progress |
| [09 Stage, measure and roll back the pilot](09-release.md) | 07,08 | [~] in-progress |
| [10 Expand by tested game capability](10-catalog.md) | 09 | [~] in-progress |
| [10B Multiplayer analytics](10B-analytics.md) | 09 | [x] completed |
| [11 Party rooms for 2–5 players](11-party-multiplayer.md) | 10 | [~] in-progress |
| [12 Unified multiplayer](12-unified.md) | 10,11 | [x] completed |
| [13 Browser navigation and recovery](13-navigation.md) | 12 | [x] completed |

[Coverage across 104 games](coverage.md) • [First public turn batch](10a-public-turns.md) • [Forced boards and bonus turns](10b-grid-turns.md) • [Privacy audit](10c-private-games.md)

## Milestones

- **First playable pair (01–05)**. Scan a QR and finish Tic-Tac-Toe in two browsers through direct and forced relay paths. Local development uses mocked credentials until staging is available.
- **Resilience and latency (06–08)**. Restore interrupted games and qualify timing and physics independently. A completed experiment can exclude a game. Record why and keep its flag off.
- **Launch and coverage (09–10)**. Release qualified games only. Scope later batches from measured results.

## Verification

Run from the repo root. Use targeted suites while iterating and run the complete affected suites before release. Add test and typecheck scripts to the proposed workspaces when created.

```sh
bun run check
bun run typecheck
bun run test
(cd apps-games/two-player-core && bun run test)
(cd apps-games/two-player && bun run test && bun run build && bun run e2e)
(cd packages/duo-protocol && bun run test)
(cd apps/duo-worker && bun run test && bunx wrangler deploy --env staging --dry-run)
```

Record commit, browser and OS versions, device pair, game, network, selected path, outcome and redacted metrics. Keep real TURN tests separate from ordinary CI. Use test-only controls for path selection and repeatable network impairments.

| Physical pair | Network | Required checks |
| --- | --- | --- |
| iOS Safari ↔ Android Chrome | Same Wi-Fi, then Wi-Fi ↔ cellular | Scan both ways, rotate host, rematch, game switch and interruption |
| iOS ↔ iOS and Android ↔ Android | Separate mobile networks | Pair, background, reconnect and finish |
| Phone ↔ desktop browser | Forced TURN, then restricted UDP | Confirm relay and test TCP/TLS fallback or explicit failure |
| Any supported pair | No connectivity, expired invite, incompatible build | Clear recovery path and intact offline play |

## Proposed launch gates

- Collect at least 100 valid staging attempts across the matrix. Target ≥95% reaching channel open within 10 seconds after Join, excluding user confirmation time. Count timeout and connection failures. Report direct and relay separately.
- Require zero known private-view leaks, divergent final results, double claims or local-mode regressions. Confirm successful forced relay and recovery on both mobile platforms. Block only affected adapters for game-specific failures.
- Hold each production cohort for at least 24 hours and 100 valid attempts. Pause expansion below the pairing target or above the approved spend forecast. Disable affected games immediately for privacy or outcome failures.
- Before enabling production, record the chosen public origin, account owner, spending threshold and alert recipient. No domain purchase or paid deployment is assumed.

## Local pilot evidence

Implemented phases 01–09 through local qualification. The external test gates in earlier phases remain open. Local work uses the Workers runtime and isolated Chromium browser contexts. The first hosted staging deployment followed on 2026-12-28.

- Repository checks and typechecks passed. The root test command passed on rerun after timing failures under load.
- The full app unit suite passed (1,477 tests). All 5,954 core tests passed before the Air Hockey projection change. All 63 affected hockey tests passed afterward.
- Eight local Worker tests cover admission, one-time claims, seat replacement, expiry of unauthenticated sockets, TURN filtering and quotas. Two shared protocol tests passed.
- The staging and disabled production Worker builds passed Wrangler dry runs. The staging bundle passed the static asset checks.
- Seven pilot browser tests passed. They verified QR decoding, selected direct path, results, game switching, invalid links, background pause, a forced channel close, signaling loss and upright controls. All six friend and bot browser tests for the three affected games passed.
- The single-worker 230-case offline browser suite was interrupted during its first long game. All 18 targeted offline boot, helper and shell tests passed. Full catalog browser coverage remains open.
- Staging relay checks passed. Access controls, billing alerts, physical scans, latency qualification, rollover and rollback exercises remain release gates. See [the runbook](runbook.md).

## Hosted staging

[Open the pilot](https://duo-pilot-staging.apis.workers.dev) • [Deployment evidence and remaining gates](09-release.md)

## Multiple Phones

[Phase 12](12-unified.md) supersedes the [local pilot](11-party-multiplayer.md). Web rooms support 104 games with two players. Poker and Snakes and Ladders also support three through five. Quick pair supports 89 of the 104. The existing production URL serves both room sizes. Physical device and network qualification remains open.

## Web player identity

[Phase 14](14-web-identity.md) adds optional web passkeys and sync for profiles, favourites and recently played titles. Guest play stays available. A room invitation only grants room access. Physical device verification remains deferred.

The mobile build contract checks 89 Quick pair titles and 103 room titles when connected. The offline build enables neither. Poker stays web-only. Device testing and distribution are deferred.

Knip scans the web account modules so it verifies the passkey browser dependency alongside the multiplayer protocol exports.
