# Phase 13 · Browser navigation and recovery

Phase 13 follows Release B. The private-game authority and catalog expansion releases are tracked separately.

- [x] 13.01 · Browser paths, native Back, history, catalog position, room paths and safe invitation handling.
- [x] 13.02 · Versioned local checkpoints, pause on restore, exact Chess, realtime and bot coverage, result idempotence.
- [x] 13.03 · Isolate cold loads, measure production assets, add browser regression checks.
- [ ] 13.04 · Restore host seats and guest reconnects, run hosted checks and document limitations.

Never put credentials, search text, player information, hidden hands or saved state into history. Support the original origin and offline builds. Publish verified milestones via main.

Local production build measured 86,722 compressed JavaScript bytes on a cold Chess match. Seven browser checks and 59 shell tests passed, including a paused Chess reload after e2–e4. Saves expire after 24 hours and require the same tab. Bot decision caches reset on restore. Game and bot random generator states persist.

13.04 locally verified host and guest reloads in Quick pair and shared rooms, with a deliberately dropped offer, a played position, five independent browsers, rematch and standings. Unexpected host disconnect reserves the seat for 30 seconds. Explicit leave still ends the room. Recovery uses same-tab session storage on pagehide, so a process kill without that event can lose the host checkpoint. Hosted verification follows deployment.

13.05 · All 104 local modules passed structured-clone checkpoint and pause tests in friend mode and applicable bot modes. Both seat views matched after resume. Old checkpoints are pruned on database open. Developer mode gates local exception details too. All 20 offline shell checks and three production navigation checks passed. The expanded build measured 87,371 compressed JavaScript bytes for direct Chess.

13.07 · A live dropped-offer probe reproduced both simultaneous renegotiations and a stalled host. Only the host now runs periodic retries. A waiting guest requests a fresh offer after 3.5 seconds if negotiation has not advanced. Bound browser description and ICE operations to 4.5 seconds and coalesce overlapping requests. Local checks covered forced channel loss, healthy signaling replacement, dropped offers, a never-settling browser operation and host refresh. The recovery test checks for exactly one transmitted offer on each reload.
