---
title: Merge games
description: Architecture, contract and delivery plan of the five original merge web games (epic 29) built on the web games kit.
---

# Merge games (epic 29)

Five original merge games share one foundation so each game branch only adds game code. Progress is tracked in
[`tasks/epics/29-merge-games/STATUS.md`](https://github.com/AI-GenApps/amber-quantum-forge/blob/main/tasks/epics/29-merge-games/STATUS.md).

| Slug | Name (working) | Bundle id | Dev port | Modes |
|---|---|---|---|---|
| `tide-tiles` | Tide Tiles | `app.w3dev.tidetiles` | 4031 | Classic run (endless), Daily Tide (seeded board, leaderboard). |
| `hex-hive` | Hex Hive | `app.w3dev.hexhive` | 4032 | Classic hive (endless), Daily Hive (seeded board, leaderboard). |
| `drop-fuse` | Drop & Fuse | `app.w3dev.dropfuse` | 4033 | Classic (endless), Daily Drop (seeded queue, leaderboard). |
| `merge-trails` | Merge Trails | `app.w3dev.mergetrails` | 4034 | Campaign (40 levels), Endless, Daily Trail (seeded board, leaderboard). |
| `element-forge` | Element Forge | `app.w3dev.elementforge` | 4035 | Classic forge (endless), Daily Forge (seeded board, leaderboard), Collection book. |

Stack: TypeScript, Preact 11, Vite, Vitest and Capacitor 8 on `@web-games/kit`, like chess. v1 has sign-in (Firebase guest, then Apple or Google),
cloud save sync, a seeded daily board with a server-validated leaderboard, and account deletion. Hex Hive and Drop & Fuse support [opt-in browser statistics](../architecture/analytics.md). Every game is fully
playable offline and hides the online UI when the `VITE_*` environment is not configured.

## Packages

```
apps-games/
  arcade-contract/   @web-games/arcade-contract   GameCore contract, move codec, seeded RNG, daily seed, replay helper, API types
  arcade-online/     @web-games/arcade-online     identity, JWT exchange, cloud save, leaderboard client, Preact components
  <slug>-core/       @web-games/<slug>-core       headless rules; imported by the app and by packages/api
  <slug>/            @web-games/<slug>            Vite + Preact + Capacitor app
packages/api/src/games/arcade   generic backend under /api/games/arcade/:game
packages/db/src/schema-arcade.ts
apps/web/app/arcade/[game]      privacy and support pages
```

## The game core contract

Every core implements `GameCore` from `@web-games/arcade-contract` and exports it as `core` next to the individual functions. It is pure and
deterministic: no clock, no `Math.random`, no DOM; randomness comes from the seed (`rngFrom`, `rngNext`, `rngInt`) stored inside a plain-JSON state.

| Member | Meaning |
|---|---|
| `gameId` | The slug, also the API path segment and the daily seed namespace |
| `newGame(seed, options)` | Start a game; deterministic |
| `applyMove(state, move)` | Returns `{ state, events }`; throws `IllegalMoveError` for a move not in `legalMoves` (a move that changes nothing is illegal) |
| `legalMoves`, `isOver` | `legalMoves` is empty exactly when `isOver` |
| `scoreOf`, `bestOf` | The two headline numbers of a state |
| `replay(seed, moves, options)` | `{ valid, finished, score, best, movesCount, reason? }`; never throws |
| `encodeMoves`, `decodeMoves` | Compact string (one character per move below 32, at most 20,000 characters); decode never throws |
| `saveVersion`, `emptySave`, `validateSave` | Versioned save; `validateSave` migrates and rejects untrusted data without throwing |
| `dailySeed(utcDate)`, `dailyOptions` | The seed of the daily board of a UTC date, and its options |

`checkCoreContract(core)` in the contract package plays a game and reports every violation; each core runs it in its tests. Cores need 90% or more
coverage (`test:coverage`).

## Online API (`/api/games/arcade/:game`)

| Route | Purpose |
|---|---|
| `GET/PUT /save` | Cloud save with a revision; a stale `baseRevision` answers 409 with the current save |
| `GET /profile` | Profile and linked providers |
| `POST /daily` | Body `{ date, moves }`; the server replays the moves with the core and stores the computed score |
| `GET /daily/leaderboard?date=` | Ranked entries and the caller's own entry |
| `DELETE /account` | Removes the profile, saves, leaderboard rows and the Firebase user |

Authentication is the shared two-stage flow: Firebase ID token, `POST /api/auth/exchange`, then `Authorization: Bearer <api jwt>`. The types live in
`apps-games/arcade-contract/src/api.ts` and are used by both the server and the client.

## Delivery

A linear gh stack of PRs: the base (milestones B1 to B3), then one PR per game (G1 to G6). Agents merge nothing, upload nothing and create no Apple or
Firebase resources; TestFlight happens only in mode `testflight` after the owner approves.
