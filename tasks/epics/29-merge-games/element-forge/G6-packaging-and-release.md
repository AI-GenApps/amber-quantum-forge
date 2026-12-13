---
epic: 29-merge-games
task: G6-packaging-and-release
status: built-awaiting-owner-approval
commit_scope: element-forge
depends_on: [element-forge/G5]
estimate: L
owner: agent
---

# G6 — Capacitor projects, legal copy, store listing, release readiness (Element Forge)

## Goal

Generate the Android and iOS Capacitor projects (`cap add`, never committed build outputs), wire the plugins (status bar, haptics, share, Firebase Authentication with `skipNativeAuth`),
finish the store listing answer bank, link the privacy and support pages of `apps/web/app/arcade/element-forge`, run the release readiness checks (budgets, no-data audit), and write the owner QA checklist. Native projects are
created only here. TestFlight upload happens only in mode `testflight` after the owner approves.

## Owned files

`apps-games/element-forge/android/**`, `apps-games/element-forge/ios/**`, `apps-games/element-forge/capacitor.config.ts`, `apps-games/element-forge/test/**`, `.agents/games/element-forge/**`, `docs-public/**` for this game only

## Acceptance criteria

- Android and iOS Capacitor projects are generated and synced; no build output is committed.
- The store listing answer bank is complete and consistent with the code; privacy and support pages are linked.
- Release readiness checks pass and the owner QA checklist is committed under the evidence folder; nothing is uploaded in build mode.
- `bun run --filter '@web-games/element-forge*' typecheck` and `test` pass; Biome passes; files stay under the repo line limit.
- No chess or web-kit file is modified; `bun.lock` is untouched.
- Evidence is committed under `.agents/resources/2026-12-13/merge-games/element-forge/{milestone}/`; `.agents/games/element-forge/` is updated with every decision.

## Evidence

`.agents/resources/2026-12-13/merge-games/element-forge/G6/`
