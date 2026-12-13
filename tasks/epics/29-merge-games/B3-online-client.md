---
epic: 29-merge-games
task: B3-online-client
status: not-started
commit_scope: arcade-online
depends_on: [B1]
estimate: L
owner: agent
---

# B3 — `@web-games/arcade-online`

## Goal

Fill the skeleton: Firebase guest sign-in adapted from `apps-games/chess/src/online/net/firebase-identity.ts` (guest, then Apple or Google linking, with
the lazy SDK loading and `initializeAuth` rules explained there), the API JWT exchange (`POST /api/auth/exchange`), cloud save sync with revision
conflict handling, the daily leaderboard client, account deletion, and Preact account and leaderboard components. It reads its configuration from
`VITE_*` variables and hides gracefully when they are missing.

## Owned files

`apps-games/arcade-online/**`. Dependencies are already declared by B1; `bun.lock` must not change.

## Acceptance criteria

- Unit tests cover the identity adapter (with a fake Firebase), token refresh, save sync merge and conflict, leaderboard parsing and deletion.
- With no configuration the package reports "not configured" and the components render nothing; offline play is unaffected.
- No game-specific code: the game id and the save validator are injected.
