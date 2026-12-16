# Epic 30 — Two-player pack (Duo Arcade, working title)

103 original two-player games in one portrait, offline web app. Same-device split screen (seat 1 at the bottom, seat 2 at the top, rotated 180 degrees) and against a bot with three levels. Plan and owner decisions: [`.agents/games/two-player-pack/`](../../../.agents/games/two-player-pack/README.md). Progress: [`STATUS.md`](STATUS.md).

Slug `two-player`, registry id `two_player`, appId `app.w3dev.twoplayer`, working title in `apps-games/two-player/src/brand.ts`.

## Architecture

- `apps-games/two-player` (`@web-games/two-player`): Vite 8, Preact 11, Capacitor 8, Vitest, Playwright on the shared kit `@web-games/kit`. Layout `src/{shell,layout,input,loop,feel,kits,catalog,games/<id>-<slug>}` and `e2e/`.
- `apps-games/two-player-core` (`@web-games/two-player-core`): pure TypeScript rules, bots and engine kits. Layout `src/{match,bot,input,loop,kits/{grid,card,physics,aim,reaction},harness,games/<id>-<slug>}`. Source subpath exports, so later agents never edit `package.json`.
- Each game is a core (logic plus bot, tested) and a view (Preact, SVG or Canvas). Game 74 reuses `@web-games/chess-core`.
- Offline only: no network, Firebase, sign-in, leaderboard, cloud save, migrations or analytics. All art is drawn in code.
- Chess, chess-core and web-kit are reference only and are never modified.

## Stack order

Delivered as a stack of PRs, each branch on top of the previous one:

`base` -> `b01` -> `b02` -> `b03` -> `b04` -> `b05` -> `b06` -> `b07` -> `b08` -> `b09` -> `b10`

The base ships the shell and the engine kits with no games. Each batch adds its games, registers them in the catalog and adds smoke tests.

## Base milestones

| File | Milestone |
| --- | --- |
| [`M0-preflight.md`](M0-preflight.md) | Fetch, worktree, install and baseline checks |
| [`M1-scaffold.md`](M1-scaffold.md) | Both packages, registry, CI, root scripts, epic folder, knowledge base |
| [`M2-shell.md`](M2-shell.md) | App shell, match controller, split-screen layout, input layer, loop, bot interface, feel |
| [`M3-kits.md`](M3-kits.md) | Grid, card/dice, physics, aim and reaction kits, test harness |

## Batches

| File | Theme | Games |
| --- | --- | --- |
| [`B01.md`](B01.md) | Proof batch, every archetype | 10 |
| [`B02.md`](B02.md) | Grid-turn | 10 |
| [`B03.md`](B03.md) | Cards, dice, deduction | 10 |
| [`B04.md`](B04.md) | Fast reaction | 10 |
| [`B05.md`](B05.md) | Tap/timing races | 10 |
| [`B06.md`](B06.md) | Rhythm, simple aim, track | 10 |
| [`B07.md`](B07.md) | Aim-and-shoot | 10 |
| [`B08.md`](B08.md) | Arena physics, simple | 11 |
| [`B09.md`](B09.md) | Arena physics, medium | 11 |
| [`B10.md`](B10.md) | Hard physics | 11 |

Every batch runs the same four steps: B1 rules check, B2 cores, B3 views, B4 register and QA.

## Scope fence

Only M1 touches `bun.lock`, `package.json` files, `knip.json`, `scripts/games` and the CI workflow. Later steps make no dependency change; if one needs it, it stops and reports. Never touch the main checkout, other games, chess or web-kit, remote databases, Firebase, environment variables or deploys. Never `--no-verify`, never force-push.
