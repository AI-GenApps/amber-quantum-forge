---
epic: 32-crowd-cannon
task: 06-online
status: built (awaiting owner QA)
commit_scope: crowd-cannon
depends_on: [02-core, 04-app-screens-and-meta]
estimate: L
owner: agent
---

# 06 — Online: registry, backend, sign-in, cloud save and leaderboard

## Goal

Add the optional online layer through `@web-games/arcade-online`: register `crowd-cannon` in the arcade registry, validate the daily leaderboard
server-side by replaying the input log with the core, and wire Firebase guest to Google or Apple, cloud save sync and account deletion.

## Checklist

1. Register the game in the arcade contract and the API registry (`apps-games/arcade-contract/src/games.ts`, `packages/api/src/games/arcade`), daily seed and options, replay validation with the 4000-move cap.
2. Client: config from `VITE_*`, guest sign-in, account linking, cloud save merge, leaderboard and daily submission, account deletion; hidden without config; offline play never blocked.
3. Backend tests (`cd packages/api && bun test src/games/arcade`) and client tests with the in-memory arcade dev server; additive DB changes only, never `db:push` or `db:migrate`.

## Files owned

`apps-games/crowd-cannon/src/online`, `apps-games/arcade-contract/src/games.ts` (registry line only), `packages/api/src/games/arcade` (registry line and tests only), `apps-games/crowd-cannon/test`, `.agents/games/crowd-cannon`.

## Acceptance Criteria

- [ ] A recorded daily run submitted to the dev server is accepted; a tampered log is rejected.
- [ ] Without `VITE_*` config the game is fully offline and shows no account UI.
- [ ] The existing arcade API tests still pass.

## Verification Commands

```
bun run --filter '@web-games/crowd-cannon' test
cd packages/api && bun test src/games/arcade
bun run typecheck
```

## Out of Scope

Any database migration, Vercel env or deploy.
