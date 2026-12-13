---
epic: 29-merge-games
task: G6-packaging-and-release
status: built-awaiting-approval
commit_scope: drop-fuse
depends_on: [drop-fuse/G5]
estimate: L
owner: agent
---

# G6 — Capacitor projects, legal copy, store listing, release readiness (Drop & Fuse)

## Goal

Generate the Android and iOS Capacitor projects (`cap add`, never committed build outputs), wire the plugins (status bar, haptics, share, Firebase Authentication with `skipNativeAuth`),
finish the store listing answer bank, link the privacy and support pages of `apps/web/app/arcade/drop-fuse`, run the release readiness checks (budgets, no-data audit), and write the owner QA checklist. Native projects are
created only here. TestFlight upload happens only in mode `testflight` after the owner approves.

## Owned files

`apps-games/drop-fuse/android/**`, `apps-games/drop-fuse/ios/**`, `apps-games/drop-fuse/capacitor.config.ts`, `apps-games/drop-fuse/test/**`, `.agents/games/drop-fuse/**`, `docs-public/**` for this game only

## Acceptance criteria

- Android and iOS Capacitor projects are generated and synced; no build output is committed.
- The store listing answer bank is complete and consistent with the code; privacy and support pages are linked.
- Release readiness checks pass and the owner QA checklist is committed under the evidence folder; nothing is uploaded in build mode.
- `bun run --filter '@web-games/drop-fuse*' typecheck` and `test` pass; Biome passes; files stay under the repo line limit.
- No chess or web-kit file is modified; `bun.lock` is untouched.
- Evidence is committed under `.agents/resources/2026-12-13/merge-games/drop-fuse/{milestone}/`; `.agents/games/drop-fuse/` is updated with every decision.

## Evidence

`.agents/resources/2026-12-13/merge-games/drop-fuse/G6/`
