# chess-admin

Admin-only CLI that acts and plays online chess as a **test player**
(`chess-test:<handle>`), so a person on a phone can play a real online game
against it: they create a room in the app, the CLI joins with the room code and
plays moves over the realtime socket (or the reverse).

```bash
bun run chess-admin -- help
bun run chess-admin -- player bot1                       # create/reuse test player, cache tokens
bun run chess-admin -- join ABC234 --as bot1 --play      # join the phone's room and play it
bun run chess-admin -- create-room --as bot1 --time 10+0 --play   # host; plays once the phone joins
bun run chess-admin -- play <matchId> --as bot1 --strategy ai --persona ravi
bun run chess-admin -- play --room ABC234 --as bot1      # wait for the room's match, then play
bun run chess-admin -- delete --as bot1                  # delete the test player's account (as the in-app button does)
bun run chess-admin -- status --as bot1                  # cache, token expiry, active matches
```

`--strategy random` (default) plays uniformly random legal moves; `ai` uses the
`@web-games/chess-core` personas (`pip` weakest ... `cordelia` strongest,
default `odette`). `--think <ms>` (default 800) pauses before each move so the
person can follow; `--max-minutes` (default 120) bounds a run. The default base
URL is `https://mobile-games-backend.vercel.app`; override with `--base <url>` or
`CHESS_ADMIN_BASE_URL`.

## Server endpoint

`POST /api/games/chess/admin/players` with `{ "handle": "bot1", "nickname"?: "..." }`
returns `{ uid, handle, profile, accessToken, refreshToken, expiresIn, tokenType }`.
The nickname is the player's username: 3-20 letters, digits or `_`, unique, and not starting with
`guest_` (default `Test_<handle>`); a bad one answers 400 `invalid_username`, a taken one 409
`username_taken`.
The uid is `chess-test:<handle>`; the tokens work on every chess HTTP route and the
WebSocket. `401` without a valid API token, `403` for non-admins, `404` when the
server sets `CHESS_TEST_PLAYERS_ENABLED=false`. Test players are recognisable in the
database by their `auth.provider = 'chess-test'` and the synthetic
`chess-test:<handle>@firebase-uid.invalid` user email; `/api/auth/exchange` refuses
that uid namespace for real Firebase identities.

## Admin credential

The endpoint needs an admin API access token (Firebase custom claim
`chess_debug_admin: true`, platform claim `admin: true`, or the uid in the
`ADMIN_UIDS` allowlist; checked live on the server). Two ways to get one:

1. **`admin bootstrap`** (mirrors `ludo:admin admin bootstrap`). With a Firebase
   service account in the environment (`FIREBASE_CLIENT_EMAIL`,
   `FIREBASE_PRIVATE_KEY`, optional `FIREBASE_PROJECT_ID`, default `w3dev-games`)
   it signs up an anonymous Firebase user, sets the scoped claim
   `chess_debug_admin: true` on it (never the platform `admin` claim) and caches its
   refresh token. Later runs refresh Firebase token -> `/api/auth/exchange` by
   themselves. The Firebase web API key comes from `FIREBASE_API_KEY`,
   `VITE_FIREBASE_API_KEY`, or the Ludo `google-services.json`. If you cannot set
   claims, add the uid that `admin bootstrap` prints to `ADMIN_UIDS` on the server.
2. **`CHESS_ADMIN_TOKEN`**: an API access token of any admin, used as is.

Everything cached lives in `.agents/local/chess-admin/players.json` (mode 0600,
covered by the `.agents/local/` rule in `.gitignore`). It holds refresh tokens:
never commit it.
