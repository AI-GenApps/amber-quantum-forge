# Epic 34 — Two phones with WebRTC

[Architecture and pairing contract](README.md) • In progress, production disabled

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
| [09 Stage, measure and roll back the pilot](09-release.md) | 07,08 | [ ] pending |
| [10 Expand by tested game capability](10-catalog.md) | 09 | [ ] pending |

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
