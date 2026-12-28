# Global Task Status

Last updated: 2026-12-15.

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

## Hosting

- [ ] 31 — Cloudflare game deployments
- [ ] 33 — Shared match service and realtime relay (core package, Ludo + Chess adapters, relay.zyberstudio.com, admin insights) — all nine milestones built as stacked PRs, awaiting merge, owner provisioning (VPS, DNS, secrets, migrations) and device QA; see the epic STATUS

## Two-player online play

- [ ] 34 — [Two phones with Cloudflare and WebRTC](epics/34-two-player-webrtc/STATUS.md) — QR pairing, three pilot games and staged rollout

## How to read this file

Each epic maps to `tasks/epics/XX-<epic-name>/STATUS.md` which tracks individual tasks.
When all tasks in an epic are complete, tick the checkbox above and commit:
`docs(tasks): mark epic XX complete [tasks/status]`
