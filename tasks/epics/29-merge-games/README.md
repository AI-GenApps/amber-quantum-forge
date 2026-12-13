# Epic 29 — Merge games

Goal: five ORIGINAL swipe or drop merge web games, built like chess (`apps-games/chess` and `chess-core` are the reference) on the shared
kit `@web-games/kit`, each with sign-in, cloud save, a server-validated daily leaderboard and account deletion, delivered as a linear gh
stack of PRs. Agents merge nothing.

| Slug | Name (working) | Bundle id | Dev port | Registry id |
|---|---|---|---|---|
| `tide-tiles` | Tide Tiles | `app.w3dev.tidetiles` | 4031 | `tide_tiles` |
| `hex-hive` | Hex Hive | `app.w3dev.hexhive` | 4032 | `hex_hive` |
| `drop-fuse` | Drop & Fuse | `app.w3dev.dropfuse` | 4033 | `drop_fuse` |
| `merge-trails` | Merge Trails | `app.w3dev.mergetrails` | 4034 | `merge_trails` |
| `element-forge` | Element Forge | `app.w3dev.elementforge` | 4035 | `element_forge` |

## Architecture

```
apps-games/
  arcade-contract/   @web-games/arcade-contract   pure types, GameCore contract, codec, rng, API types, conformance check
  arcade-online/     @web-games/arcade-online     Firebase guest + Apple/Google linking, JWT exchange, cloud save, leaderboard client, Preact components
  <slug>-core/       @web-games/<slug>-core       headless rules implementing GameCore (imported by the app AND by packages/api)
  <slug>/            @web-games/<slug>            Vite + Preact + Capacitor app on the kit
packages/api/src/games/arcade     generic backend (profile, save, daily replay, leaderboard, account deletion)
packages/db/src/schema-arcade.ts  generic tables keyed by game id
apps/web/app/arcade/[game]        privacy and support pages
```

The server never trusts a score: `POST /api/games/arcade/:game/daily` receives `{date, moves}`, replays it with the game's core
(`replay(dailySeed(date), decodeMoves(moves), dailyOptions)`) and stores the computed score.

## Stack order

1. `feat/merge-games/base` (this PR): milestones B1 to B3 (contract, scaffolds, registry, CI, backend, online client, legal pages).
2. One PR per game stacked on the base, in order: tide-tiles, hex-hive, drop-fuse, merge-trails, element-forge. Each game edits only its own
   `apps-games/<slug>*`, `.agents/games/<slug>` and `tasks/epics/29-merge-games/<slug>/` folders; `bun.lock` is never touched after B1.

## Milestones

| Id | Scope | Folder |
|---|---|---|
| B1 | Contract package, online skeleton, five skeletons, registry, CI, plan, knowledge bases | [`B1-contract-and-scaffolds.md`](B1-contract-and-scaffolds.md) |
| B2 | Generic backend, schema, legal pages | [`B2-backend-and-legal.md`](B2-backend-and-legal.md) |
| B3 | `@web-games/arcade-online` | [`B3-online-client.md`](B3-online-client.md) |
| G1 to G6 | Per game: core, screens, offline features, online, art, packaging | [`<slug>/`](tide-tiles/STATUS.md) |

Decisions: see [`.agents/games/<slug>/product.md`](../../../.agents/games/tide-tiles/product.md) (owner decisions O1 to O8, identical for all five games).
Overview: `docs-internal/gaming/merge-games.md`.
