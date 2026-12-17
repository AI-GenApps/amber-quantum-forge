# Crowd Cannon Online

## Overview

Crowd Cannon (`crowd-cannon`, bundle id `com.zyberstudio.games.glimmerhorn`, working store name Glimmerhorn) is the sixth game on the generic arcade backend described in [arcade-online.md](arcade-online.md). It adds **no tables, no migration and no new routes**: `arcade_players`, `arcade_saves` and `arcade_daily_results` key every row by the free text `game_id` column, and the routes are the same `/api/games/arcade/crowd-cannon/*` set as for the merge games (profile, save, daily, daily/leaderboard, account; see `openapi/api.yaml`, tag `arcade`).

What is specific to this game is what the backend replays and how a result is accepted.

## Registration

- `apps-games/arcade-contract/src/games.ts` lists `{ id: "crowd-cannon", bundleId: "com.zyberstudio.games.glimmerhorn" }` in `ARCADE_GAMES`.
- `packages/api/package.json` depends on `@web-games/crowd-cannon-core` (workspace) and `packages/api/src/games/arcade/registry.ts` files its `core` export in `defaultArcadeRegistry`, under `core.gameId` (`"crowd-cannon"`).
- `apps/web/app/arcade/games.ts` adds the game to `ARCADE_LEGAL_GAMES`, so `/arcade/crowd-cannon/privacy` and `/support` exist. The name there (Glimmerhorn) is the working name from `apps-games/crowd-cannon/src/brand.ts`; keep them equal when the owner confirms the name (open question Q1). The policy text is the shared `docs-public/legal/arcade-privacy-policy.md`.

## The input log is the move list

The core (`apps-games/crowd-cannon-core`) is a fixed-step deterministic simulation (60 ticks a second, integer math only). A "move" is a segment of held input: `{ ticks 1..31, aimX 0..1023, swap, fireChampion }`; the taps apply on the first tick of the segment. `core.encodeMoves` packs a move into 17 bits and writes it with the shared varint code (at most 4 characters), so a recorded run is the compact per-tick input log. `core.replay(seed, moves, options)` steps a fresh battle with it and never throws.

`POST /:gameId/daily` (`daily.ts`, unchanged flow) then does, for this game:

1. `date` must be today or yesterday (UTC); the seed is `core.dailySeed(date)`, never taken from the client.
2. `core.decodeMoves` the string (foreign characters, a cut-short varint, a segment code out of range: `invalid_replay`).
3. `core.replay(seed, moves, core.dailyOptions)` with `dailyOptions = { mode: "daily" }`: the daily level and the fixed daily loadout are generated from the seed, so a client cannot choose an easy level or an upgraded cannon.
4. The replay must be valid (no move after the battle ended, no illegal segment, at most `MAX_MOVES` = 4000 segments) and **finished** (`dailyRequiresFinish`).
5. The replay must be **won**: a lost battle is a finished run with score 0, so the registry sets `dailyMinScore: 1` for this game (`WIN_ONLY_GAMES` in `registry.ts`) and `daily.ts` answers `invalid_replay` ("The run must be won to be submitted") below that floor. Games without the field are unaffected.
6. The stored `score` and `best` are the replay's own: `score = 1000 + max(0, 7200 - ticks) + 5 x survivors + 1000 x stars + 50 x integrity`, `best` = the tick the tower fell on. A `score` sent by the client is ignored. A better result for the same player and day replaces the stored one; an equal or worse one is `kept` (`accepted: false`).

The leaderboard order is the generic one (score descending, then fewer moves, earlier submission, uid).

## Limits and replay cost

| Limit | Value | Where |
|---|---|---|
| Segments in a log | 4000 (`MAX_MOVES`); more is `too_long`, answered `invalid_replay` (422) | core; the generic cap in `daily.ts` is 20,000 |
| Encoded log | at most 4000 x 4 = 16,000 characters, under `MAX_ENCODED_LENGTH` (20,000) | `arcade-contract` codec; `parseDailySubmit` |
| Request body | 256 KB + 1 KB envelope (`MAX_BODY_BYTES` in `routes.ts`) | far above a log |
| Battle length | 10,800 ticks (`MAX_RUN_TICKS`, three minutes); the battle is lost at that tick | core |
| Rate | 12 daily submissions a minute per player and game | `RateLimiter` in `routes.ts` |

The cost of a replay is bounded by the battle length, not by the log: it stops being valid the moment the battle ends. Measured on a developer laptop (bun 1.4.3, in process, the daily sweep bot as the player):

- the longest genuine log of December 2026 (2246 segments, 7541 ticks, 1029 characters): 30-130 ms, the high end being a cold first replay;
- a battle played to the full `MAX_RUN_TICKS` with an unbreakable tower (the ceiling of any single replay): 25-90 ms;
- a 4000-segment junk log: rejected after the battle ends, a few ms.

`packages/api/src/games/arcade/__tests__/crowd-cannon.test.ts` asserts all three stay under 1000 ms (a loaded shared CI runner measured 270-370 ms, so a tighter limit made the test flaky). The rate limiter protects the CPU, it is not a security boundary.

## Cloud save

`PUT /:gameId/save` runs `core.validateSave` (`apps-games/crowd-cannon-core/src/save.ts`) on the payload: 60 star values 0..3, 60 best scores, track and building levels in range, an equipped champion that is owned, a version it can migrate. A failure is `400 bad_request`. The save holds coins, gems, upgrades and progress; the daily leaderboard never reads it, so a hand-edited save buys nothing on the board (the daily has a fixed loadout).

## Account deletion

`DELETE /:gameId/account` removes the profile, save and daily rows of that game; `DELETE /account` removes every arcade row of the player and then the Firebase guest. Both cover `crowd-cannon` because the store deletes by `uid` and `game_id`, whatever the game; the API tests check this against the in-memory store, and the shared store contract (`store-contract.ts`) checks it against Postgres.

## Client: reset, deletion and the shared `arcade-online` change (2026-12-16, QA round 2)

A second browser check on the fake sign-in build found two data-loss paths. Both were in the shared client, so the fix is in `apps-games/arcade-online` and reaches every game that uses it (tide-tiles, hex-hive, drop-fuse, merge-trails, element-forge, crowd-cannon).

- **Reset overwrote the cloud save** (`sync.ts`, the "cloud has not moved" branch). After a sync the client stores the revision and a digest of the local save. If the cloud revision was still the stored one, the client assumed "only our own changes", skipped the game's merge and uploaded the changed local save. A reset (or a fresh install) is a changed local save that is behind the cloud, so the zero save replaced 54 coins and 3 stars. The branch now runs the game's merge **only when the local save is behind the cloud copy by the game's own progress number** (`progressOf(local) < progressOf(cloud)`, a number that only grows: total stars, games played, ...): `server` adopts the cloud copy, `merged` uploads the merge. Every other local change goes up as it is, as before. The first version of this fix ran the merge for every change, which undid deliberate decreases (coins spent, a Hex Hive new game or undo) because the merges take the best of each counter; a game without `progressOf` (Element Forge) is never judged in this branch. A game that wants a reset to erase the cloud copy calls `online.sync.replaceCloud()`: the intent is stored with the uid it was made for (`arcade.<id>.online.sync-force` holds that uid; another account ignores and drops it, and signing in as a different uid clears it) and the next sync, even after a reload or offline, uploads the local save as it is once. Crowd Cannon offers this as "Also erase my cloud save" in the reset dialog (default off); the default reset restores from the cloud right away.
- **Deleted accounts were re-created on reload** (`auth.ts`, `account.ts`). `signOut` and `deleteAccount` cleared the session, but the next page load signed the same fake or Firebase guest in again and uploaded the local save it had kept. Both now set a persisted `arcade.<id>.online.paused` flag: `auth.token()` then fails with `cloud_off` (403), the sync status is `unavailable` (the badge disappears), `loadProfile` (no error state), daily flush, leaderboard (a calm "Cloud save is off" line, status `off`) and sync send nothing, and the account sheet shows "Cloud save is off on this device" with "Turn on cloud save" (`account.startFresh()`, a new guest whose profile gets this device's progress) and, where the build can, the sign-in buttons. Signing in to a saved profile also ends the pause. A daily result played meanwhile is queued on the device and sent only after that.
- **Impact on the other games.** None of their code changed. They get the sync protection and the pause for free; the visible differences are the "Cloud save is off" state of the account sheet after sign out or deletion (it used to say "You are playing as a guest") and the missing sync badge in that state. `AccountState` has a new `paused` field, `AccountService` a new `startFresh`, `SyncService` a new `replaceCloud`. Two assertions of other games followed that wording (`drop-fuse` `test/online.test.tsx` and `e2e/account.spec.ts`, `merge-trails` `e2e/online.spec.ts`: `data-account-kind="none"` / "playing as a guest" became `"off"` / "Cloud save is off"); the e2e account specs of tide-tiles, hex-hive, drop-fuse, merge-trails and element-forge pass. Tests: `apps-games/arcade-online/test/data-loss.test.ts` and `ui.test.tsx`. Chess and solitaire have their own online code and are not affected.

## Tests

`packages/api/src/games/arcade/__tests__/crowd-cannon.test.ts` (real core, in-memory store):

- genuine log accepted, stored score equal to the replay, ranked 1;
- forged `score` ignored; tampered log (an aim edited mid-run), another day's log (wrong date seed), a log with a move after the end, an unfinished log, broken encodings and a lost run all `422 invalid_replay` and never reach the board; dates outside the window `422 date_out_of_window`;
- leaderboard ordering and "keep the better run";
- replay time of the longest genuine log, of a full 10,800-tick battle and of a 4000-segment log under 1000 ms; 4001 segments refused;
- cloud save accepted, refused when the core validator refuses, stale revision answered `409` with the server copy;
- deletion per game (other game and other players untouched) and with the whole account.

`registry.test.ts` and `apps-games/arcade-contract/test/api.test.ts` count six games.
