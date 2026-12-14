---
title: Ludo admin CLI
description: Operator guide for bun run ludo:admin, the TypeScript CLI that plays extra Ludo seats against the live backend and drives the iPhone build for end-to-end tests.
---

`bun run ludo:admin -- <command>` is a TypeScript CLI (run by Bun, code in
`scripts/games/ludo-admin/`) that plays extra seats against the **live** backend
(`https://mobile-games-backend.vercel.app`) through the same public API the app
uses. It exists so one person with one iPhone can run a real 2-seat or 4-seat
match: the phone is one seat, the CLI plays the others, and the CLI can also
press the phone's controls so the phone seat is automated too.

Every command accepts `--env debug|staging` (default `debug`; production is
refused) and `--base-url <url>`.

## How it authenticates

The CLI mirrors the app's two-stage flow, per player:

1. Firebase anonymous sign-up over REST
   (`identitytoolkit.googleapis.com/v1/accounts:signUp`). The Firebase web API key
   is read at runtime from `apps-native/games/ludo/android/app/google-services.json`
   (gitignored) and is never printed.
2. `POST /api/auth/exchange {idToken}` returns an API access token.
3. `POST /api/games/ludo/<env>/session` (Bearer access token) returns a 300 second
   `game_token` and the `subject`.

Every rung is cached and renewed before it expires (Firebase `securetoken` refresh,
re-exchange, re-session), and a 401 from a game route triggers one transparent
re-authentication. The CLI deliberately does **not** call `/api/auth/refresh`
(see Known limits).

Players are stored in `.agents/local/ludo-admin/players.json` (mode 0600). That
file holds refresh tokens, is covered by the `.agents/local/` rule in `.gitignore`,
and must never be committed.

## Commands

### Players

```bash
bun run ludo:admin -- player new --name alice
bun run ludo:admin -- player list
bun run ludo:admin -- player wallet alice [--full]   # coins, diamonds, level, xp
```

### Rooms and matchmaking

```bash
bun run ludo:admin -- room create --as alice [--seats 2|4] [--mode classic|quick] [--coin-tier low|mid|high|500] [--wait]
bun run ludo:admin -- room join ABC123 --as bob
bun run ludo:admin -- queue --as alice [--seats 2|4] [--mode classic|quick] [--coin-tier 500] [--timeout 120]
```

`--coin-tier` accepts the server tier names (`low`, `mid`, `high`) or the stake
amounts (`500`, `2000`, `10000`). `queue` waits until the ticket is matched and
prints the match id; on timeout it cancels the ticket and exits non-zero.
`room create --wait` blocks until another player fills the room and prints the
match id.

### Inspecting and playing a match

```bash
bun run ludo:admin -- match show <matchId> --as alice
bun run ludo:admin -- match show <matchId> --admin     # read any match, no seat needed
bun run ludo:admin -- play <matchId> --as alice [--strategy first|random|aggressive|idle] [--until end|turns:<k>]
```

`match show` prints an ASCII board, the current seat, phase, pending roll, a
per-token position list, and the **legal moves for every seat**, including seats
the CLI does not control. Legal moves come from a read-only import of the server
rules engine (`packages/api/src/games/ludo/engine.ts`), so they match what the
server accepts. For a seat that is not on turn, the list is hypothetical ("legal
moves if on turn (roll N)"); with no roll pending it says so.

`match show <id> --as <name>` needs `<name>` to be seated in the match. For an
unseated subject (including `cli-admin`) the server answers `403`, and the CLI
rethrows it with a hint to use `match show <id> --admin` instead, which reads the
match through the admin route.

`play` acts for that seat whenever it is its turn:

| Strategy | Behavior |
| --- | --- |
| `first` | Lowest legal token id. |
| `random` | Uniformly random legal token. |
| `aggressive` | Captures first, then finishing a token, leaving the yard, safe squares, then furthest progress. |
| `idle` | Never acts. Use it to test turn timeouts and bot fill. |

`--until turns:<k>` stops after `k` rolls (and the move that follows the k-th
roll). `--max-seconds` (default 1800) is a hard stop.

### Admin (debug backend only)

```bash
bun run ludo:admin -- admin bootstrap
bun run ludo:admin -- admin dice <matchId> 6,6,3
bun run ludo:admin -- admin grant --subject <uid|playerName> --coins 1000 [--diamonds 50]
bun run ludo:admin -- admin expire-turn <matchId>
```

`admin bootstrap` creates (or loads) the dedicated player `cli-admin`, sets the
Firebase custom claims to exactly `{ ludo_debug_admin: true }` on it with
`firebase-admin` (replacing any other custom claims on that user), refreshes its
ID token so the claim is present, and re-exchanges. `ludo_debug_admin` only
authorizes the Ludo debug admin endpoints below; it is not the platform `admin`
claim and does not grant `PUT /api/config/:key` or web `/admin`. Never grant
`admin: true` to a CLI or test user. It reads `FIREBASE_PROJECT_ID`
(default `w3dev-games`), `FIREBASE_CLIENT_EMAIL` and `FIREBASE_PRIVATE_KEY` from
the environment; a private key containing literal `\n` is normalized.

The other three call the debug admin endpoints under
`/api/games/ludo/<env>/admin/...` with the admin player's **API access token**
(not a game token). They return 404 in production, 401 without a valid token,
and 403 unless the user has `ludo_debug_admin: true` (or is a platform admin).

| Command | Endpoint |
| --- | --- |
| `admin dice <matchId> <v1,v2,...>` | `POST /admin/matches/:matchId/dice {values}` |
| `admin grant --subject ...` | `POST /admin/wallet/grant {subject, coins?, diamonds?}` |
| `admin expire-turn <matchId>` | `POST /admin/matches/:matchId/expire-turn {}` |

The CLI has no `match surrender` command; the server does support the player
`surrender` command (the app's Quit).
To end a seat in a room (direct-origin) match, run
`admin expire-turn <matchId>` repeatedly. Each call times out whichever seat
currently holds the turn, and a seat that misses three turns in a row is
forfeited (in a 2-seat match the other seat then wins). The other seats' misses
count too, so let them act between calls (for example with `play --until
turns:1`) if a specific seat must be the one that forfeits. Free
matchmaking-origin seats are bot-filled instead of forfeited. Coin-table seats
(off in v1: `coinTablesEnabled=false`) of any origin forfeit, and a coin seat that never rolled forfeits on its first
miss (and is refunded). Check progress with
`match show <matchId> --admin`.

### Phone (iPhone 12, physical device)

```bash
bun run ludo:admin -- phone install
bun run ludo:admin -- phone deeplink <roomCode>
bun run ludo:admin -- phone turn <matchId> --observer alice [--token <id>|--strategy first] [--seat <n>] [--settle-ms 20000] [--session <s>]
bun run ludo:admin -- phone play <matchId> --observer alice [--strategy first] [--until end] [--settle-ms 20000] [--session <s>]
```

These need the physical iPhone connected and the `agent-device` CLI installed.
The device name, UDID and signing team are constants in
`scripts/games/ludo-admin/phone.ts`.

- `phone install` regenerates the Xcode project (the same `xcodegen` step as
  `scripts/games/cli-device.ts`), runs `flutter build ios --profile` with
  `GAME_ENVIRONMENT=debug` and `APP_VERSION` from `pubspec.yaml` (signing team
  `54GU9HH6YU`), installs the `Runner.app` with `xcrun devicectl`, and launches
  `app.w3dev.ludo.debug`. Flutter must be on `PATH`
  (`export PATH="/Users/ashutosh/flutter/bin:$PATH"`); the command prepends it.
- `phone deeplink` runs `xcrun devicectl device process launch --device <udid> --payload-url "w3dev-ludo://room/<code>" app.w3dev.ludo.debug`. `agent-device open <url>` launches the app on a physical iPhone without delivering the URL, so it is not used. `--session` is accepted and ignored.
- `phone turn` reads the match as the observer (a CLI player seated in the match),
  checks it is the phone seat's turn (exit code 3 otherwise), presses
  `ludo-roll-dice`, polls until the roll lands, then, if a move is legal, presses
  `ludo-token-<color>-<id>` and polls until the move lands. The phone seat is the
  only seat the observer does not control; pass `--seat` when there are several.
- `phone play` loops `phone turn` until the match ends or `--until turns:<k>`.
- Settle behaviour: after each press the CLI polls the match for up to
  `--settle-ms` (default **20000**; it was 6000, which timed out because the phone
  snapshot p95 is 4.5-6.5 s). A failed press is retried once after 500 ms. If no
  state change is seen in the window the action is **unconfirmed**, not fatal: the
  CLI re-reads the match once, then `phone turn` prints `phone action unconfirmed`
  and exits 4, while `phone play` logs `phone action unconfirmed (n/5)`, waits 2 s
  and re-reads, because the phone may have acted late. After 5 consecutive
  unconfirmed actions `phone play` gives up with exit 1. The server's 30 s turn
  deadline still applies: a phone turn that stalls longer than that is timed out
  and passes to the next seat.
- `--session <s>` selects the open agent-device session (default: agent-device's
  own default or `AGENT_DEVICE_SESSION`).
- Tooling note: `agent-device close` can fail with `COMMAND_FAILED Failed to
  terminate iOS app` on the physical iPhone. That is an agent-device/iOS tooling
  issue, not an app bug; it makes a true cold start hard to produce through
  agent-device. Do not run `agent-device close --session <s>` for a session
  another agent holds.
- Deep link debugging: non-release builds print `[ludo-deeplink]` breadcrumbs from
  the iOS scene delegate (`scene willConnect` / `scene openURLContexts` /
  `scene continue`) and from Dart (`bootstrap: ... parsedCode=...`,
  `router: delivered|held|dropped duplicate <code>`). The same room code routed
  twice within 3 s (a cold start can deliver it both as the initial link and on
  the link stream) is delivered once. The link only opens the Join tab prefilled;
  the user still presses Join Room. The iOS build must be reinstalled
  (`phone install`) for the SceneDelegate and `FlutterDeepLinkingEnabled` changes
  to take effect.

Buttons are pressed with `agent-device press 'id="<identifier>"'`, using the
accessibility identifiers of the automation contract below.

#### Automation contract (non-release builds only)

Implemented in the Flutter app with `Semantics(identifier: ...)`; absent from
release builds.

| Identifier | Meaning |
| --- | --- |
| `ludo-roll-dice` | Roll control, enabled only when the local seat may roll. |
| `ludo-token-<color>-<tokenId>` | Hit target over a token, enabled only when that token is a legal move. |
| `ludo-match-id` | Invisible node whose label is the online match id. |
| `ludo-room-code` | Room code on the waiting screen (rooms only, not matchmade matches). |
| `ludo-local-seat` | Label is the local seat color. |

Read identifiers with `agent-device snapshot -i --json`; the default text
snapshot hides them.

### Smoke test

```bash
bun run ludo:admin -- smoke [--mode classic|quick] [--strategy aggressive] [--verbose]
```

Headless end-to-end check of the live backend: two new anonymous players create
and join a 2-seat room, play to a finished match, and the CLI verifies a winner and
that a re-read shows `finished`. It prints a transcript, ends with `[smoke] PASS`,
and exits non-zero on any failure. It uses only existing public routes and creates
two throwaway players (and a throwaway room and match) in the debug environment.

## Smoke history and the 2026-12-10 `503` root cause

Three live smoke runs against `https://mobile-games-backend.vercel.app` failed with
`503 ludo_unavailable`, always on the `move_token` that finished the match, and every
later read of that match returned the same 503 (logs: Vercel project
`mobile-games-backend`, team `w3-dev`, requests showed no log lines because the error
was swallowed).

Root cause (reproduced, see below): the match **did** commit as `finished` (the
`ludo_matches`/`ludo_events` rows show `match_finished`). The failure came afterwards in
`settleCoinStakeMatch`, which for a free-play match pays the winner the online win
reward through `claimFreePlayWinWithCap`. That call takes a per-subject wallet advisory
lock, and the lock key was joined with NUL (`\u0000`) bytes. PostgreSQL rejects NUL in a
`text` parameter (`invalid byte sequence for encoding "UTF8": 0x00`), so the claim threw,
`asLudoError` turned it into an opaque 503, and every later `GET` of the finished match
re-ran the settlement and threw again. The same key was used by rewarded-ad claims,
store purchases, the daily reward and the XP claim, so all of those were broken on
Postgres too. Fixed in `economy-store-keys.ts` (`pgLockKey`, unit-separator joiner),
`economy-drizzle-store-purchase.ts` and `economy-drizzle-store-xp-claim.ts`.
`asLudoError` now also logs the underlying cause (`ludo_unexpected_error` with the 503's
`diagnostic_id`) so the next unexpected 503 is diagnosable from Vercel logs.

Evidence (local PostgreSQL 16 with all migrations, same seeded match, 4340 steps):

- Deployed code (git `HEAD`): `FAIL ... roll 1 tokens [56,57,57,57]` with
  `PostgresError: invalid byte sequence for encoding "UTF8": 0x00` on the winning move.
  `economy-drizzle-capped-postgres.test.ts` with `LUDO_TEST_DATABASE_URL` set: 3 of 3 fail
  with the same error.
- Fixed code: `finished finished [0]`, a re-read of the finished match succeeds, and the
  winner has one `online_match_win` +50 ledger row and one `ludo_free_play_win_claims` row.
  The same 3 tests pass.
- Matches already stuck on the live backend (for example `3e3a0bcf-...`, `7a4fa2d5-...`)
  are only unreadable because settlement throws on each read; once the fix is deployed the
  next read settles them (claim keyed by subject and match, so it credits at most once).

Passing smoke transcript (real CLI `runSmoke`/`drive` code, real `@repo/api` Hono app,
real Drizzle stores, local PostgreSQL; only Firebase sign-up and the ID-token exchange are
stubbed, and the CLI's `fetch` is routed to the app in-process). The live backend still
runs the pre-fix code, so a live PASS needs the deploy below:

```text
[smoke] room 2YOLT1 created by smoke-a-wwor (status=waiting)
[smoke] smoke-b-wwor joined; match cad0413b-3839-4273-91c4-281827902e64 active with 2 seats
[smoke] room reports matched with the same match id
[smoke] match cad0413b-... finished: winner seat 1 (green) = smoke-b-wwor; winner order 1; 385 actions, 204 rolls
[smoke] re-read by the second player confirms status=finished
[smoke] PASS
```

`--mode quick` also passed locally (88 actions, winner order 1 > 0).

Deploy order for a live PASS: (1) apply `packages/db/migrations/0012_ludo_debug_dice.sql`
to the shared database (additive: one new table, debug/staging only); (2) deploy
`mobile-games-backend`; (3) `bun run ludo:admin -- smoke`; (4) re-read an old stuck match
with `match show`. Steps 1 and 2 change live infrastructure and were not done by the agent
that wrote this section.

## 2026-12-10 live smoke failure: `409 ludo_wrong_turn` after a turn timeout

A fourth live run (`bun run ludo:admin -- smoke`, match `06d36f14-58da-42ba-9669-c361ed4f93e6`)
failed after 116 actions: `roll_dice by seat 1 ... 409 ludo_wrong_turn`, while the
`GET` kept reporting seat 1 awaiting a roll. Read-only inspection of that match
(`GET /matches/:id/state`, plus `ludo_commands`/`ludo_events` in the shared database) shows:

- Seat 0's `move_token` was event `128` at `20:49:35.587Z`; the next recorded event is
  `turn_timed_out` for seat 1 (`129`, `20:50:19.099Z`, about 44 s later, past the 30 s turn
  deadline), then `turn_timed_out` for seat 1 again (`130`) and a third plus
  `seat_forfeited`/`match_finished` (`131`-`133`). A timeout that really advanced the
  turn would have produced `seat 1, seat 0, seat 1`, so the log shows the read path
  never applied event `129`.
- Cause (reproduced locally): `replay()` in `engine.ts` skipped every non-`dice_rolled`
  event that followed a `token_moved` (to drop the move's own regenerated events), which
  also swallowed a `turn_timed_out` recorded right after a move. A read then reported the
  timed-out seat as still on turn, while the cached `ludo_matches.current_turn_seat` (set
  by the timeout path) had already advanced, so every command from that seat was
  `ludo_wrong_turn`. The three earlier runs did not hit it because no turn expired
  right after a move.
- Fix: `replay()` now stops that skip at `turn_timed_out`. Regression test:
  `timeout.test.ts` "Turn timeout after a completed move (replay regression)" (failed before
  the fix with `expected 1 to be +0`, passes after). The whole `src/games/ludo` suite passes
  (364 passed, 11 Postgres-gated tests skipped here because no local Postgres was running).
- Not sure why the CLI went about 30+ s without acting after event `128` (the timeout only
  fires once the 30 s deadline passes, and the first failing roll must have arrived after
  it). The smoke `FAIL` line now prints `deadline_at`, `updated_at` and the local clock, so a
  stall (deadline already passed) can be told apart from a real desync next time.

This still needs the deploy below; the live backend runs the old `replay()`. A fifth live run
(`--progress-every 50`) was still going at 450+ actions with no `ludo_wrong_turn` when it
hit the 600 s tool timeout (no winner reached, so it is not a PASS).

## Known limits

- Anonymous Firebase users have no email, and `POST /api/auth/exchange` finds or
  creates its `users` row by email, so every anonymous player shares one `users`
  row. `POST /api/auth/refresh` resolves the Firebase uid through that shared row,
  so it is not reliable for anonymous users. The CLI avoids it and always
  re-exchanges a refreshed Firebase ID token.
- The admin commands (`admin dice|grant|expire-turn|bootstrap`) and scripted dice only
  work once the M2b backend (admin routes, `ludo_debug_dice`, bot mover) is deployed
  **and** migration `0012_ludo_debug_dice.sql` is applied. Until then the generic games
  router answers `401 invalid_game_token` for `/debug/admin/...` because no Ludo route
  matches. Reads and commands on `debug`/`staging` tolerate the missing table (they warn
  `ludo_debug_dice_table_missing` and see an empty queue), but queueing dice needs it.

- `phone` commands depend on the app automation contract being present in the
  installed build.
