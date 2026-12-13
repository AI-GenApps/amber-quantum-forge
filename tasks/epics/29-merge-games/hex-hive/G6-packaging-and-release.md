---
epic: 29-merge-games
task: G6-packaging-and-release
status: built-awaiting-owner-approval
commit_scope: hex-hive
depends_on: [hex-hive/G5]
estimate: L
owner: agent
---

# G6 — Capacitor projects, legal copy, store listing, release readiness (Hex Hive)

## Goal

Generate the Android and iOS Capacitor projects (`cap add`, never committed build outputs), wire the plugins (status bar, haptics, share, Firebase Authentication with `skipNativeAuth`),
finish the store listing answer bank, link the privacy and support pages of `apps/web/app/arcade/hex-hive`, run the release readiness checks (budgets, no-data audit), and write the owner QA checklist. Native projects are
created only here. TestFlight upload happens only in mode `testflight` after the owner approves.

## Owned files

`apps-games/hex-hive/android/**`, `apps-games/hex-hive/ios/**`, `apps-games/hex-hive/capacitor.config.ts`, `apps-games/hex-hive/test/**`, `.agents/games/hex-hive/**`, `docs-public/**` for this game only

## Acceptance criteria

- Android and iOS Capacitor projects are generated and synced; no build output is committed.
- The store listing answer bank is complete and consistent with the code; privacy and support pages are linked.
- Release readiness checks pass and the owner QA checklist is committed under the evidence folder; nothing is uploaded in build mode.
- `bun run --filter '@web-games/hex-hive*' typecheck` and `test` pass; Biome passes; files stay under the repo line limit.
- No chess or web-kit file is modified; `bun.lock` is untouched.
- Evidence is committed under `.agents/resources/2026-12-13/merge-games/hex-hive/{milestone}/`; `.agents/games/hex-hive/` is updated with every decision.

## Evidence

`.agents/resources/2026-12-13/merge-games/hex-hive/G6/`

## Result (workflow milestone hex-hive:G6)

Built in build mode: `apps-games/hex-hive/ios` (XcodeGen `project.yml`, bundle `app.w3dev.hexhive`, team `54GU9HH6YU`, 1.0.0 (1), Sign in with Apple entitlement, Google URL scheme placeholder, `GoogleService-Info.plist.template`) and `apps-games/hex-hive/android`, brand assets generated from `resources/`, `bun run cap:sync` passes, the simulator Debug build and the unsigned Release archive succeed, `store-listing.md` is final, and `test/capacitor` and `test/release` pass. Nothing was uploaded and no Apple or Firebase resource was created. Remaining owner steps are in `.agents/games/hex-hive/open-questions.md` (Q1, Q13 to Q17). Decisions D50 to D57 in `decisions-log.md`; evidence in `.agents/resources/2026-12-13/merge-games/hex-hive/G6/`.
