# Global Task Status

Last updated: 2026-12-28.

## Next up (set 2026-12-17)

Done since 2026-12-16: CI baseline (#58), two-player stack (#27–#51), Web Games CI timeout and two-player-core shards (#63, #70), Steam desktop wrapper v1 offline-only (#47), Playgama Bridge (#53), Roblox games (#41–#44, #48) and YouTube Playables (#40), merged on 2026-12-17. Patrol spike (#59) closed as reference.

1. Ludo Vortex: start the 12-tester × 14-day Play closed test (owner).
2. Two-player pack: named Thumbfoolery, six matching titles renamed and Cloudflare deploy added (2026-12-18). Left: trademark check before a store release; run its Playwright e2e in CI.
3. Playgama: submit Lantern Loops first; Drop & Fuse needs recorded SFX before submission.
4. Owner QA pass: epics 19–24, 26, 28; Chess 1.0 submit; merge-games App Store records; prod migration 0017.
5. Steam follow-ups (need a real Steam app id): Steam-ticket auth, overlay, macOS notarization, depot IDs.

## Epics

- [x] 00 — Foundations (husky, lint-staged, commitlint, secretlint, docs skeleton)
- [x] 01 — Auth Redesign (JWT two-stage auth, exchange/refresh/revoke endpoints)
- [x] 02 — AI Server (packages/ai, Vercel AI SDK, /api/ai/chat, /api/chat/sync)
- [x] 03 — Expo Plugins (plugins/expo/auth, plugins/expo/ai, plugins/expo/chat-module)
- [x] 04 — Expo App Upgrade (Zustand, React Query, axios, themed components, onboarding)
- [x] 05 — iOS Scaffold (XcodeGen, SPM, SwiftUI, Widget, codegen script)
- [x] 06 — iOS Auth Plugin (plugins/ios/auth — Apple/Google sign-in, Keychain, refresh interceptor)
- [x] 07 — iOS AI Plugin (plugins/ios/ai — AICore, SSE parser, OnDeviceAI stub)
- [x] 08 — iOS Chat Module (plugins/ios/chat-module — SwiftUI chat, SwiftData, sync)
- [x] 09 — CI/CD (ios-ci self-hosted, EAS expo workflow, web-ci)
- [x] 10 — Polish & Release (codegen verification, seed data, doc cross-links, release checklist)
- [x] 11 — Optional KMP shared logic example (Service Status)
- [x] 12 — Repository Hygiene (NativeTabs review and local artifact exclusions)
- [x] 13 — Gaming Portfolio Preparation (five independent Flutter game targets)
- [ ] 14 — Merge Relay selected-MVP implementation
- [ ] 15 — Ludo Launch (Flutter + Flame rebuild, sixth game)
- [ ] 16 — Games portfolio wave 2 (Merge Relay solo launch + custom fonts in every game)
- [ ] 17 — City Drive (Babylon.js + Capacitor 3D city-driving game)
- [x] 18 — Web games kit (shared @web-games/kit, six game skeletons, registry, CI)
- [ ] 19 — Lantern Loops (web game, full v1)
- [ ] 20 — Floodplain Dispatch (web game, full v1)
- [ ] 21 — Cloud Observatory (web game, full v1)
- [ ] 22 — The Last Window (web game, full v1)
- [ ] 23 — Dress Rehearsal (web game, full v1)
- [ ] 24 — Lost Parcel Desk (web game, full v1)
- [ ] 25 — Chess (web game, full v1)
- [ ] 26 — Chess release (Shatranj Royale redesign, clocks, online multiplayer)
- [ ] 27 — Chess accounts (save profile with Apple or Google, in-app account deletion; Chess Studio 1.1)
- [ ] 28 — Solitaire pack (web game: Klondike, Spider, FreeCell; offline-first with optional online) — built, awaiting owner QA
- [ ] 29 — Merge games (five original swipe and drop merge web games, full v1 with sign-in, cloud save and daily leaderboard)
- [ ] 30 — Two-player pack (103 original two-player split-screen games, vs Friend and vs Bot, offline; base shell plus ten stacked batches) — base scaffold built
- [ ] 32 — Crowd cannon (original web game, working name Glimmerhorn: 60 levels, PixiJS arena, deterministic core, optional online) — built, awaiting owner QA
- [ ] 30-roblox — Roblox games (roblox-ts/Rojo foundation; Parcel Hop, Harbour Lunch, Mossling and Wobblecake slices) — merged, awaiting Studio playtests, monetization IDs and listings
- [x] 30-youtube-playables — YouTube Playables (SDK integration, validated ZIP bundles and browser smoke checks for three games)

## Mobile distribution

- [ ] [42 · Thumbfoolery for iOS and Android](epics/42-two-player-mobile/STATUS.md) · Independent mobile app, shared games, signed betas and store release.

## Hosting

- [ ] 31 — Cloudflare game deployments
- [ ] 33 — Shared match service and realtime relay (core package, Ludo + Chess adapters, relay.zyberstudio.com, admin insights) — implementation is present in origin/main; owner provisioning (VPS, DNS, secrets, migrations), staging readiness and device QA remain unverified; see the epic STATUS

## Multiplayer roadmap

| Index | Plan | Evidence and rollout state |
| --- | --- | --- |
| [ ] 34 | [Two phones with Cloudflare and WebRTC](epics/34-two-player-webrtc/STATUS.md) · [remaining plan](epics/34-two-player-webrtc/remaining-plan.md) | Live on staging and production. Physical device qualification remains open. See [Phase 13](epics/34-two-player-webrtc/13-navigation.md). |
| 35 | [Shared multiplayer capabilities](epics/35-shared-multiplayer/STATUS.md) | Contracts and handoffs only; proposed, with no credential issuer or multiplayer backend in this epic. |
| 36 | [QR friend invites for Chess and Ludo](epics/36-qr-friend-invites/STATUS.md) | Proposed. Epic 33 APIs own rooms and claims; relay and device rollout evidence stay separate. |
| 37 | [Private asynchronous competitive challenges](epics/37-competitive-challenges/STATUS.md) | Proposed. Arcade replay primitives exist; replay-versioned challenge and live verification work is not implemented. |
| 38 | [Co-op and realtime game pilots](epics/38-coop-realtime/STATUS.md) | Proposed. Game source evidence exists, but per-pilot integration, staging and rollout are unverified. |
| 39 | [Private games](epics/39-private-games/STATUS.md) | Release C · Six server-owned games in shared rooms. |
| 40 | [Catalog expansion](epics/40-catalog-expansion/STATUS.md) | Release D · Public turn games in shared rooms. |

## Two Player Games design

- [ ] [41 · Five themes](epics/41-five-themes/STATUS.md) · Review on staging before public cutover.

### Dependency order and parallel work

- Epic 33 source is in origin/main, while staging and production readiness remain unverified. Epic 34 has local implementation evidence; its [remaining plan](epics/34-two-player-webrtc/remaining-plan.md) is proposed. Epic 35.01 audit can proceed alongside remaining Epic 34 baseline work (01–09); after that baseline, 34-R01 is followed by parallel 34-R02 and 34-R03.
- Epic 35 orders 35.01 → 35.02, then 35.03 and 35.04 can proceed in parallel, followed by 35.05–35.08. Epic 36 and Epic 37 can proceed independently after their shared Epic 35 contract prerequisites; Epic 36 does not depend on Epic 37.
- Epic 38 depends on the Epic 35 authority/resolver handoff and per-game evidence. Its Element Forge server-authoritative path uses Epic 33; its optional host-authoritative peer paths use Epic 34. Arcade live replay verification consumes Epic 37’s versioned replay primitives, not its asynchronous challenge lifecycle. Eligible Epic 38 pilots can proceed in parallel by authority; Epic 38 arcade titles stay one at a time.
- Code in the repository is implementation evidence, not deployment evidence. Epic 33 provisioning and physical QA, Epic 34’s remaining device/release gates, and all proposed Epics 35–38 rollout gates must be reported separately.

## How to read this file

Each epic maps to `tasks/epics/XX-<epic-name>/STATUS.md` which tracks individual tasks.
When all tasks in an epic are complete, tick the checkbox above and commit:
`docs(tasks): mark epic XX complete [tasks/status]`
