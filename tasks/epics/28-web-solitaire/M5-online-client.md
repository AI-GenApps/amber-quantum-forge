---
epic: 28-web-solitaire
task: M5-online-client
status: built
commit_scope: solitaire
depends_on: [M3-offline-game-app, M4-backend]
estimate: L
owner: agent
---

# M5 — Online client: Firebase identity, JWT exchange, cloud sync, leaderboard and account deletion

## Goal

Wire the optional online layer into the app without ever blocking offline play. Reuse the chess approach:
`apps-games/chess/src/online/net/firebase-identity.ts` (Firebase anonymous guest, Apple and Google linking
through `@capacitor-firebase/authentication` with `skipNativeAuth: true`, then `linkWithCredential` in the
JS SDK), `POST /api/auth/exchange`, refresh handling, account deletion. Copy and adapt; do not edit chess.

## Checklist

- `src/online/**`: identity (guest, link Apple, link Google, switch to saved profile when the credential
  already belongs to another account), token store and refresh, API client with timeouts and offline
  detection, a fake-auth switch for tests (`VITE_ONLINE_FAKE_AUTH`).
- Cloud sync: opt-in, pushes and pulls the save through the M4 routes, conflict resolution UI, offline
  queue; local save stays the source of truth when offline.
- Daily leaderboard UI: submit after a daily win, top list, own rank, offline and error states.
- Account screen: nickname, save profile with Apple or Google, sign out, **delete account** with
  confirmation (App Store guideline 5.1.1(v)).
- Privacy and About copy updated for what is sent (account id, nickname, results, save).
- Firebase stays a lazy chunk; nothing loads Firebase unless the player opens an online feature.

## Files owned

`apps-games/solitaire/src/online/**`, the account, leaderboard and sync screens and their tests under
`apps-games/solitaire/src` and `apps-games/solitaire/test`, `apps-games/solitaire/e2e/**` (online specs),
`apps-games/solitaire/.env.example`, `.agents/games/solitaire/**`, `.agents/resources/2026-12-13/solitaire/M5/**`.

## Acceptance Criteria

- [ ] With no network or in airplane mode the whole game still works and the online screens show a calm offline state (test asserts no thrown errors and no blocked UI).
- [ ] Guest sign-in, link Apple, link Google, switch profile and sign out are covered by tests against the fake auth and the M4 routes (in-memory or local database), including the credential-already-linked path.
- [ ] Sync: push, pull, stale-version conflict and offline queue replay are tested; no data is lost when sync fails.
- [ ] A recorded daily win is submitted, appears on the leaderboard with the right rank, and a second submission for the same deal and player does not duplicate.
- [ ] Delete account removes server data (checked through the M4 routes) and clears local tokens; the game remains playable as a fresh guest.
- [ ] The Firebase chunk is lazy: the main JS bundle stays at most 300 KB gzip (measured).
- [ ] An e2e run against a local API (`bun` dev server pattern of `packages/api/scripts/chess-dev-server.ts`, copied for solitaire inside the allowed paths) completes guest to leaderboard.
- [ ] No Vercel env change, no remote DB command, no deploy.

## Verification Commands

```
bun run --filter '@web-games/solitaire*' typecheck
bun run --filter '@web-games/solitaire*' test
bun run --filter '@web-games/solitaire' build
bunx biome check apps-games/solitaire
```

## Out of Scope

Native projects and store copy (M6), backend changes (M4; report needs instead), game services (Game
Center, Play Games).

## Commit message

`feat(solitaire): online identity, cloud sync, daily leaderboard and account deletion [28-web-solitaire/M5]`
