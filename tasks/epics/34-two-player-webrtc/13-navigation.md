# Phase 13 · Browser navigation and recovery

Phase 13 follows Release B. The private-game authority and catalog expansion releases are tracked separately.

- [x] 13.01 · Browser paths, native Back, history, catalog position, room paths and safe invitation handling.
- [x] 13.02 · Versioned local checkpoints, pause on restore, exact Chess, realtime and bot coverage, result idempotence.
- [x] 13.03 · Isolate cold loads, measure production assets, add browser regression checks.
- [x] 13.04 · Restore host seats and guest reconnects, run hosted checks and document limitations.

Never put credentials, search text, player information, hidden hands or saved state into history. Support the original origin and offline builds. Publish verified milestones via main.

Local production build measured 86,722 compressed JavaScript bytes on a cold Chess match. Seven browser checks and 59 shell tests passed, including a paused Chess reload after e2–e4. Saves expire after 24 hours and require the same tab. Bot decision caches reset on restore. Game and bot random generator states persist.

13.04 locally verified host and guest reloads in Quick pair and shared rooms, with a deliberately dropped offer, a played position, five independent browsers, rematch and standings. Unexpected host disconnect reserves the seat for 30 seconds. Explicit leave still ends the room. Recovery uses same-tab session storage on pagehide, so a process kill without that event can lose the host checkpoint. Hosted verification is recorded below.

13.05 · All 104 local modules passed structured-clone checkpoint and pause tests in friend mode and applicable bot modes. Both seat views matched after resume. Old checkpoints are pruned on database open. Developer mode gates local exception details too. All 20 offline shell checks and three production navigation checks passed. The expanded build measured 87,371 compressed JavaScript bytes for direct Chess.

13.07 · A live dropped-offer probe reproduced both simultaneous renegotiations and a stalled host. Only the host now runs periodic retries. A waiting guest requests a fresh offer after 3.5 seconds if negotiation has not advanced. Bound browser description and ICE operations to 4.5 seconds and coalesce overlapping requests. Local checks covered forced channel loss, healthy signaling replacement, dropped offers, a never-settling browser operation and host refresh. The recovery test checks for exactly one transmitted offer on each reload.

## Hosted checks

[GitHub Actions](https://github.com/AI-GenApps/amber-quantum-forge/actions/runs/52257448933) published 5c8f5511 to both environments on 2026-12-28 and verified each origin. The run passed 1,627 app tests, 20 offline browser checks, 21 pilot checks, eight shared-room checks and nine production-build browser checks. The room Worker passed all 41 tests locally.

| Environment | Worker version |
| --- | --- |
| [Staging](https://duo-pilot-staging.apis.workers.dev) | 2ebc6066-3ebe-4b97-b658-ed3ef37bd515 |
| [Production](https://w3games-two-player.apis.workers.dev) | f09183ab-de88-473a-b696-10dd707e7150 |
| Previous production · 8035b23b | 2520368e-7f3f-47e4-8141-3f3583b25608 |

Staging passed the forced five-player relay, catalog, private hand, history and recovery checks. A local rollback rehearsal verified admission closure, draining, previous build and restoration. A hosted rollback was not performed. Keep the current migrations and drain active rooms before changing versions. Physical device qualification and Cloudflare billing alerts remain with the owner.

The final Quick pair regression passed three consecutive times on staging and three on production. Each run dropped initial offers, stalled a browser operation, refreshed the guest twice and the host once, verified the active turn and switched games. Production also passed five-player forced TURN through rematch, both shared table suites, QR scanning via a simulated camera, and cold Chess recovery at 91,095 compressed JavaScript bytes. These are isolated browser contexts on one machine.
