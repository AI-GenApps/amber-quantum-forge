# Online play E2E

Two real Chromium contexts play each other through the real HTTP routes and the real WebSocket
stack of `packages/api/src/games/chess`, on an **in-memory store**. Nothing here touches Postgres,
Redis, Firebase, a remote database or Vercel.

```bash
cd apps-games/chess
bunx playwright test            # or: bun run e2e
```

`playwright.config.ts` starts both servers itself:

| Server | Command | Port |
| --- | --- | --- |
| API stand-in | `bun ../../packages/api/scripts/chess-dev-server.ts` with `API_JWT_SECRET` (a throwaway value set in the config) | 4101 |
| Web app | `bunx vite --port 4027` with `VITE_API_BASE_URL=http://127.0.0.1:4101` and `VITE_ONLINE_FAKE_AUTH=1` | 4027 |

`chess-dev-server.ts` mounts the real `createChessRoutes`, `ChessRealtime` (in-process bus) and the
`ws` server. It replaces `POST /api/auth/exchange` with a stand-in that accepts only `e2e.<uid>`
id tokens (the client's fake guest in `VITE_ONLINE_FAKE_AUTH=1` mode, which is ignored in
production builds), and adds `POST /dev/drop-sockets` to simulate a network failure. To run it by
hand: `API_JWT_SECRET=anything bun packages/api/scripts/chess-dev-server.ts`.

## What it proves

1. `play.spec.ts` "room code and Scholar's mate": two guests set nicknames, one creates a rated
   room, the other joins by code, they play 1.e4 e5 2.Bc4 Nc6 3.Qh5 Nf6 4.Qxf7#, both see the
   checkmate result and equal and opposite rating changes (mobile and desktop viewports).
2. "1+0 timeout": after two plies the clock of the player to move runs out; the server ends the
   game on time and both screens show it (about a minute of real time).
3. "dropped connection": the server terminates every socket mid-game; the banner appears, a move
   made during the outage still reaches the opponent, the banner clears and play continues.

Screenshots are written to `.agents/resources/2026-12-11/chess-release/M5/`.

## Real Firebase

Not used here. To exercise the real anonymous sign-in, copy `.env.example` to `.env.local` and fill
the `VITE_FIREBASE_*` values (public web config of the Firebase project, anonymous sign-in
enabled) and `VITE_API_BASE_URL` of a server that has the matching Firebase Admin credentials.
