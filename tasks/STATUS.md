# Global Task Status

Last updated: manually — update when each epic is fully completed.

## Next up (set 2026-12-16)

1. Ludo Vortex: roll out the Play internal draft, start the 12-tester × 14-day closed test (owner).
2. CI baseline green: EAS Update, Knip gate, Web Games CI and Gaming portfolio CI on main (branch `fix/ci-baseline`).
3. Land the two-player stack (#27 base, then #29–#51), then Playgama #53 and Steam #47; decide Roblox (#41–#44, #48) and YouTube (#40).
4. Owner QA pass: epics 19–24, 26, 28; Chess 1.0 submit; merge-games App Store records; prod migration 0017.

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

## Hosting

- [ ] 31 — Cloudflare game deployments
- [ ] 33 — Shared match service and realtime relay (core package, Ludo + Chess adapters, relay.zyberstudio.com, admin insights) — all nine milestones built as stacked PRs, awaiting merge, owner provisioning (VPS, DNS, secrets, migrations) and device QA; see the epic STATUS

## How to read this file

Each epic maps to `tasks/epics/XX-<epic-name>/STATUS.md` which tracks individual tasks.
When all tasks in an epic are complete, tick the checkbox above and commit:
`docs(tasks): mark epic XX complete [tasks/status]`
