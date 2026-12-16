# @web-games/arcade-online

The online client every arcade game shares: Firebase guest sign-in with Apple and Google linking, the
API JWT exchange, offline-first cloud save sync, the daily result queue, the daily leaderboard,
account deletion, and three Preact components. It is generic over the game id and talks to the
generic backend (`/api/games/arcade/:gameId/...`, the types and routes live in
`@web-games/arcade-contract`). It imports nothing from chess or from any game.

Adapted from `apps-games/chess/src/online` (identity, auth, account linking); nothing is imported from it.

## Wiring a game

```ts
const online = createArcadeOnline({
  gameId: core.gameId, // path segment and storage namespace
  config: readOnlineConfig(import.meta.env), // VITE_API_BASE_URL, VITE_FIREBASE_*, VITE_ONLINE_FAKE_AUTH
  storage, // the kit's StorageAdapter
  fetch: (url, init) => fetch(url, init),
  now: () => Date.now(),
  save: {
    saveVersion: core.saveVersion,
    load: () => readLocalSave(), // the local save stays the source of truth
    store: (save) => writeLocalSave(save), // only used when the cloud copy or a merge wins
    validate: core.validateSave, // judges untrusted cloud data
    progressOf: (save) => save.gamesPlayed, // default merge keeps the copy with more progress
    summarize: (save) => `${save.gamesPlayed} games`, // shown when the player must choose
    // merge: (local, server) => ({ choice: "merged", save }) // optional game-specific merge
  },
  onWipeLocal: () => resetLocalSave(), // only when the player ticks "also erase on this device"
});
await online.start(); // on app start; online.resume() on resume; online.afterGame() after a game
await online.daily.submit(date, core.encodeMoves(moves)); // queued and retried when offline
```

Mount `<AccountSheet online open onClose />`, `<LeaderboardView online date? />` and
`<SyncBadge online />`. Call `injectKitStyles()` (the components also inject their small
`ao-*` stylesheet themselves; all colours come from the kit's `--wg-*` tokens).

## Behaviour

- **Not configured** (no `VITE_API_BASE_URL`, or neither all four `VITE_FIREBASE_*` nor
  `VITE_ONLINE_FAKE_AUTH=1` in a non-production build): `online.configured` is false, every service
  answers `unavailable`, nothing throws, nothing touches the network or the storage, and the three
  components render nothing.
- **Identity**: Firebase anonymous guest, lazily loaded SDKs, `initializeAuth` with explicit
  persistence (WKWebView safe). Apple/Google are linked to the same Firebase user, so the uid and the
  profile stay. A credential that already has a profile ends in `conflict` (switch or stay a guest);
  adding a login that belongs to another profile ends in `taken` and never merges.
- **Cloud save**: `online.sync.run()` reads the cloud copy and reconciles. The revision from the last
  agreement is kept per uid; when the cloud moved, the game's merge decides (`local`, `server`,
  `merged`, or `ask`). A `409` returns the winning copy and the merge runs again (three passes at most).
  `ask` pauses sync with status `conflict` until `resolveConflict("local" | "server")`; play is never
  blocked and the local save is only replaced through `store`.
- **Daily**: one queued result per date in storage, sent when it can be, retried with backoff
  (30 s doubling to 30 min) and on every start/resume flush. A refusal for good (`invalid_replay`,
  `date_out_of_window`, 4xx) drops it; offline, 5xx, 429 and 401 keep it. Results outside the
  submission window are dropped without a request.
- **A local save that is behind the cloud never replaces it**: when the cloud has not moved since the
  last agreement a changed local save normally goes up as it is (coins spent, an undo). If it is
  behind the cloud by `progressOf` (a fresh install), the game's merge judges it with the same
  verdicts as any other difference (`server` or `merged` take the cloud's part, `ask` waits for the
  player, `local` uploads). A game's "Reset progress" must run its erase through
  `online.sync.resetLocal(() => erase())`: that drops the last agreement (before and after the
  erase, and cancels a sync running meanwhile), so the next sync treats the device as one with no
  base and merges with the cloud copy, restoring it, even when the reset save is level with the
  cloud (`progressOf` equal, or a game without `progressOf`). A game that wants a reset to erase the
  cloud save too calls `online.sync.replaceCloud()` after it (kept across reloads until an upload
  succeeds).
- **A cloud that moved while this device did not is adopted as it is**: when the local save is
  unchanged since the last agreement the cloud copy is simply newer, so it replaces the local save
  (`adapter.adopt`, default `store`) instead of being merged, as long as the cloud has at least as much `progressOf` as the device (a copy that is behind goes through the merge); a merge would take the best of each
  counter and refund coins spent on the other device. A game whose `store` unions the copy with the
  device gives a plain replacing `adopt`. `store` and `adopt` may resolve with the save they wrote (device-only parts kept); that is what
  is recorded as agreed, never a later read, so play that lands during the write is uploaded by the next sync.
- **Account**: `signOut()` drops the API session, the stored account details, the sync revision and
  the queue and keeps the local save. `deleteAccount({ wipeLocal? })` calls `DELETE .../account`
  first (a 404 still finishes signing out), then does the same; the local save is only erased with
  `wipeLocal`. Both also set the persisted `paused` flag: until the player calls
  `account.startFresh()` ("Turn on cloud save", a new guest) or signs in, no guest is signed in on
  its own, `auth.token()` fails with `cloud_off`, the sync status is `unavailable` and a reload
  uploads nothing. `account.state.paused` tells the UI.

## Storage keys

All under `arcade.<gameId>.online.`: `session`, `fake-uid`, `account-kind`, `account-providers`,
`account-emails`, `sync-meta`, `sync-force`, `paused`, `daily-queue`.

## Backend contract notes

Checked against the B2 routes (`packages/api/src/games/arcade/routes.ts`): the profile answer is
wrapped as `{ profile }` (a bare profile is accepted too) and `PUT .../profile` sets the leaderboard
name (`online.setDisplayName`); the leaderboard is read with `GET .../daily/leaderboard?date=YYYY-MM-DD`
(no date means the server's today); a `409` on `PUT .../save` carries `{ status: "conflict", save }`,
and for a deleted cloud save that save has revision 0, which the sync reads as "no copy". When a
`409` carries no save the client reads it with `GET .../save`. The uploaded payload must pass the
core's `validateSave` (the server judges it).

## Tests

`bun run test` (vitest, happy-dom). Firebase and `fetch` are mocked; `test/helpers.ts` holds an
in-memory server that speaks the contract.
