---
epic: 26-chess-release
task: M5-online-client
status: todo
commit_scope: chess
depends_on: [M1, M2, M3, M4]
estimate: XL
owner: agent
---

# M5 Online play in the Chess app

## Goal

Add online multiplayer to the client: Firebase anonymous guest sign-in with a nickname, lobby (quick
match per time control, private rooms with code and invite link), and an online game screen with
server-driven clocks, connection states and a realtime WebSocket client with polling fallback.

## Context / Decisions

- Identity: Firebase anonymous sign-in plus nickname (no Google yet). Exchange via
  `POST {VITE_API_BASE_URL}/api/auth/exchange`, token refresh, nickname 3 to 20 chars validated
  server-side. Firebase JS SDK config from `VITE_FIREBASE_*` env: copy the PUBLIC web config values
  from `apps/web/.env.local` (`NEXT_PUBLIC_FIREBASE_*`) into `apps-games/chess/.env.local`, which stays
  gitignored; only `.env.example` is committed. Never commit secrets.
- Chat: preset phrases only. Quick match uses a rating window; ratings are Elo, rated and casual.
- The client never decides a flag on its own; clocks are interpolated from the server `serverNow`.
- Offline modes (vs AI, pass-and-play, puzzles, daily) must still make zero network calls.
- Existing offline-only guards are updated deliberately, not deleted: `test/files.test.ts` (lines
  41 to 44), `scripts/no-data-audit.ts` (16 to 23), `test/release/noData.test.ts` (20 to 27),
  `src/copy/screens.ts:67` and `.agents/games/chess/*`. Network is allowed ONLY in `src/online/**`,
  to the configured API base and the Firebase auth hosts. About and privacy copy states what is sent
  (anonymous id, nickname, moves, rating).

## Implementation Checklist

- [ ] Online services module in `src/online/**`: Firebase anonymous sign-in, exchange, refresh, nickname setup.
- [ ] Home gets "Play online". Lobby: quick match for the six time controls (1+0, 2+1, 3+2, 5+0, 10+0, 15+10) with a searching state and cancel; create private room (code plus invite link shared via Capacitor Share, `navigator.share` or copy); join by code; deep link `?room=CODE`.
- [ ] Online game screen in the Shatranj style: opponent and you panels with server clocks, connection banner (connecting, reconnecting, opponent disconnected with their remaining time), resign, draw offer, abort (first moves), rematch, preset chat phrases, rating change on the result sheet; optimistic move submission with rollback on server rejection.
- [ ] WebSocket client: reconnect with backoff 1 s doubling to 30 s, rejoin with `lastSeq`, HTTP polling fallback when WebSocket is unavailable.
- [ ] Update the offline guards as described above; add a test that offline modes make zero network requests.
- [ ] Playwright two-context E2E against local dev servers (if no local Postgres is available, use a test server entry with the memory store that M3 and M4 support; document how): two guests create and join a room and play Scholar's mate to checkmate; a 1+0 game where one side times out; a forced socket close mid-game that recovers. Screenshots into the M5 evidence folder.
- [ ] `.env.example` committed, `.env.local` gitignored.
- [ ] Record decisions in `.agents/games/chess/decisions-log.md` and update `product.md`.

## Files Touched

- `apps-games/chess/src`, `apps-games/chess/test`, `apps-games/chess/scripts`, `apps-games/chess/e2e`
- `apps-games/chess/package.json`, `apps-games/chess/.env.example`, `apps-games/chess/vite.config.ts`, `apps-games/chess/playwright.config.ts`
- `packages/api/src/games/chess` (only for small server fixes found by the E2E), `bun.lock`
- `.agents/games/chess/**`, `.agents/resources/2026-12-11/chess-release/M5/**`

## Acceptance Criteria

- [ ] Guest sign-in and nickname work end to end against `/api/auth/exchange`; no secrets are committed (`.env.local` gitignored, only `.env.example` tracked).
- [ ] The lobby supports quick match per time control, private room create and join by code, and an invite link.
- [ ] The online game shows server-driven clocks, connection states, resign, draw, abort and rematch, preset chat and the rating change; the client never decides a flag on its own.
- [ ] Offline modes still make zero network requests (test); network is confined to `src/online/**` and the audits and tests were updated deliberately.
- [ ] The Playwright two-player E2E passes: room game to checkmate, timeout game, reconnect recovery; screenshots saved.
- [ ] chess tests, typecheck, build, `bun run check` and `packages/api` tests pass.

## Verification Commands

```
bun run --filter '@web-games/chess*' typecheck
bun run --filter '@web-games/chess*' test
bun run --filter '@web-games/chess' build
bun run check
cd packages/api && bun run test
cd apps-games/chess && bunx playwright test
```

## Out of Scope

Google sign-in, free-text chat, new server features beyond small fixes, Vercel env changes, deployment.

## Commit message

`feat(chess): online play with guest sign-in, lobby, rooms, quick match and live clocks [26-chess-release/M5]`
