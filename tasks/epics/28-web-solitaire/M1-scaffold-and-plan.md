---
epic: 28-web-solitaire
task: M1-scaffold-and-plan
status: built
commit_scope: solitaire
depends_on: []
estimate: M
owner: agent
---

# M1 — Scaffold packages, registry, CI, epic plan, knowledge base, brand and art direction

## Goal

Create the two workspace packages, register the game exactly like chess (commit 859f19cb is the model),
declare every dependency the app will need so later parallel milestones never touch `bun.lock`, pick a
working brand name with a single source of truth, write the visual direction, the epic plan and the
knowledge base.

## Checklist

1. `apps-games/solitaire-core` (`@web-games/solitaire-core`): package.json with test, typecheck, build,
   prove and verify scripts like chess-core; tsconfig, vitest config, `src/index.ts` placeholder exports.
   `apps-games/solitaire` (`@web-games/solitaire`): the chess Vite + Preact + Capacitor app shell;
   package.json scripts incl. dev, build, test, typecheck, e2e, cap:sync, brand:*; every dependency the app
   will need later (same Capacitor plugins, `@capacitor-firebase/authentication` and `firebase` versions
   as chess); a minimal boot screen that renders the brand name. No `android/` or `ios/` yet (M6).
2. Register: `scripts/games/registry-games.ts` (id `solitaire`, engine web, lifecycle concept, appId
   `app.w3dev.solitaire`), `registry-types.ts` GAME_IDS, fixtures and counts in `registry-web.test.ts`,
   `web-games-ci-workflow.test.ts` SLUGS, `affected.test.ts`, `codegen.test.ts`; `knip.json` entries;
   `apps-games/solitaire/**` and `apps-games/solitaire-core/**` in both push and pull_request path
   filters of `.github/workflows/web-games-ci.yml`; `bun install` updates `bun.lock`.
3. Brand: three original names, the first in `apps-games/solitaire/src/brand.ts` (name and tagline);
   `.agents/games/solitaire/art-direction.md` with palette hex values, OFL typography, card style, table
   themes and mood, not imitating any existing solitaire product.
4. This epic folder (README, STATUS, one file per milestone M1 to M6 and Art) and epic 28 in
   `tasks/STATUS.md`.
5. `.agents/games/solitaire/` with README, product, economy, store-listing, assets-index, decisions-log,
   open-questions (Q1 is the brand-name confirmation) and art-direction.

## Files owned

`apps-games/solitaire`, `apps-games/solitaire-core`, `scripts/games`, `knip.json`,
`.github/workflows/web-games-ci.yml`, `bun.lock`, `tasks/epics/28-web-solitaire`, `tasks/STATUS.md`,
`.agents/games/solitaire`, `.agents/resources/2026-12-13/solitaire/M1`.

## Acceptance Criteria

- [x] `apps-games/solitaire-core` and `apps-games/solitaire` exist as workspace packages `@web-games/solitaire-core` and `@web-games/solitaire`; both typecheck, test and build (core build, app vite build).
- [x] The game is registered exactly like chess: `registry-games.ts`, `registry-types.ts`, `knip.json`; registry, CI, affected and codegen script tests pass with updated counts.
- [x] Both push and pull_request path filters in `web-games-ci.yml` include both solitaire folders.
- [x] All app dependencies needed later (Capacitor plugins, Firebase auth) are declared now and `bun.lock` is consistent (`bun install --frozen-lockfile` succeeds).
- [x] `brand.ts` is the single source of the name; three original candidate names are logged in `decisions-log.md` and `open-questions.md`; `art-direction.md` defines an original palette and typography.
- [x] `tasks/epics/28-web-solitaire` has README, STATUS and per-milestone files with acceptance criteria; `tasks/STATUS.md` lists epic 28; `.agents/games/solitaire` has all seven knowledge-base files (README, product, economy, store-listing, assets-index, decisions-log, open-questions) plus `art-direction.md`.

## Verification Commands

```
bun install --frozen-lockfile
bun run --filter '@web-games/solitaire*' typecheck
bun run --filter '@web-games/solitaire*' test
bun run --filter '@web-games/solitaire' build
bun run --filter '@web-games/solitaire-core' build
bun test --max-concurrency=1 scripts/games
```

## Out of Scope

Any rules, UI, save, art, audio, backend or native project (M2 onward); changes outside the owned files.

## Commit message

`feat(solitaire): scaffold packages, registry, CI, epic 28 plan and knowledge base [28-web-solitaire/M1]`
