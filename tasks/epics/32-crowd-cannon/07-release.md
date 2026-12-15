---
epic: 32-crowd-cannon
task: 07-release
status: built (awaiting owner QA)
commit_scope: crowd-cannon
depends_on: [03, 04, 05, 06]
estimate: M
owner: agent
---

# 07 — Release: registry, Cloudflare deploy, legal pages, QA and PR

## Goal

Register the game for the Cloudflare static deploy, add the legal and support pages like the other arcade games, run the full QA and performance check,
and open one PR against `main` (never merged by the workflow).

## Checklist

1. Registry entry (`scripts/games/registry-games.ts`), Cloudflare static deploy wiring (`scripts/games/cloudflare.ts`), CI path filters and registry test counts.
2. Arcade legal and support pages (`apps/web/app/arcade`), public docs.
3. Full QA on phone and desktop, a performance run at 400 units, a final knowledge-base sweep and the owner QA list.
4. PR with evidence links; baseline failures called out as pre-existing.

## Files owned

`scripts/games`, `.github/workflows/web-games-ci.yml`, `apps/web/app/arcade` (new game entries only), `docs-public`, `docs-internal`, `.agents/games/crowd-cannon`, `tasks/epics/32-crowd-cannon`, `tasks/STATUS.md`.

## Acceptance Criteria

- [x] `bun run check`, `bun run typecheck`, `bun run web-games:build` pass; `web-games:test` has no new failures versus the baseline (tide-tiles and element-forge online tests fail on `main` too; see `.agents/resources/2026-12-16/crowd-cannon/M6/checks.md`).
- [x] The registry and Cloudflare tests pass with the new game.
- [ ] The PR is open against `main`, not merged.

## Verification Commands

```
bun run check
bun run typecheck
bun run web-games:test
bun run web-games:build
bun test --max-concurrency=1 scripts/games/registry-web.test.ts scripts/games/web-games-ci-workflow.test.ts scripts/games/cloudflare.test.ts
```

## Out of Scope

Merging, deploying, store submission.
