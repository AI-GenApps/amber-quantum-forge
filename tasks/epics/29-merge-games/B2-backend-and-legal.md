---
epic: 29-merge-games
task: B2-backend-and-legal
status: not-started
commit_scope: arcade
depends_on: [B1]
estimate: L
owner: agent
---

# B2 — Generic backend and legal pages

## Goal

Implement the server side for all five games once, keyed by game id: profile, cloud save with revisions, the daily submission that REPLAYS the move
list with the game's core, the daily leaderboard, and account deletion; plus the Drizzle schema and the privacy and support pages.

## Owned files

`packages/api/src/games/arcade/**`, `packages/db/src/schema-arcade.ts` (and its migration, generated but never applied to a remote database),
`apps/web/app/arcade/[game]/**`, `docs-internal/gaming`.

## Acceptance criteria

- Routes follow `arcadeApiPaths(gameId)` from `@web-games/arcade-contract`; request bodies are validated with `parseDailySubmit` and `parsePutSave`.
- The daily submission is validated by `core.replay(core.dailySeed(date), decoded moves, core.dailyOptions)`; the stored score is the replay score; a
  tampered or illegal move list is refused with `invalid_replay`; dates outside the window are refused with `date_out_of_window`.
- Save writes are revision-checked (409 `revision_conflict` returns the current cloud save); payloads over `MAX_SAVE_PAYLOAD_BYTES` are refused.
- Account deletion removes the profile, saves and leaderboard rows and the Firebase user.
- An arcade API test suite runs in CI on PostgreSQL (the `arcade_api` job) and passes; no remote database is touched.
- Privacy and support pages exist for each of the five slugs and 404 for any other slug.
