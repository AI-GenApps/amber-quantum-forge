# Epic 29 — Merge games

Status: in progress (B1 built, awaiting review)

## Base milestones

| Id | Milestone | Status |
|---|---|---|
| B1 | Contract package, online skeleton, five skeletons, registry, CI, plan, knowledge bases | built, awaiting review |
| B2 | Generic backend (`packages/api/src/games/arcade`, `schema-arcade.ts`), legal pages | not started |
| B3 | `@web-games/arcade-online` client and components | not started |

## Games

| Game | Slug | Branch | Status file |
|---|---|---|---|
| Tide Tiles | `tide-tiles` | `feat/merge-games/tide-tiles` | [`tide-tiles/STATUS.md`](tide-tiles/STATUS.md) |
| Hex Hive | `hex-hive` | `feat/merge-games/hex-hive` | [`hex-hive/STATUS.md`](hex-hive/STATUS.md) |
| Drop & Fuse | `drop-fuse` | `feat/merge-games/drop-fuse` | [`drop-fuse/STATUS.md`](drop-fuse/STATUS.md) |
| Merge Trails | `merge-trails` | `feat/merge-games/merge-trails` | [`merge-trails/STATUS.md`](merge-trails/STATUS.md) |
| Element Forge | `element-forge` | `feat/merge-games/element-forge` | [`element-forge/STATUS.md`](element-forge/STATUS.md) |

## Rules for agents

- Read `apps-games/chess` and `apps-games/chess-core` before writing game code; never modify chess or `web-kit` files.
- A game agent edits only its own `apps-games/<slug>*`, `.agents/games/<slug>` and `tasks/epics/29-merge-games/<slug>/`.
- Nothing is merged, deployed or uploaded by agents; no remote database or Vercel env is touched.
