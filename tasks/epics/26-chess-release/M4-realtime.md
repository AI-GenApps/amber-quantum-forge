---
epic: 26-chess-release
task: M4-realtime
status: todo
commit_scope: api
depends_on: [M3]
estimate: XL
owner: agent
---

# M4 Realtime WebSocket transport with Redis fan-out

## Goal

Deliver live match updates over WebSockets on Vercel Functions, following the Vercel KB guide
"Publish and subscribe to realtime data on Vercel": `upgradeWebSocket()` from `@vercel/functions`
(3.10 or newer, needs `ws`) in a Next.js route handler, Postgres as the source of truth, Redis for
cross-instance fan-out and presence.

## Context / Decisions

- Route `apps/web/app/api/chess/ws/route.ts`: `export async function GET(req)` authenticates the API
  JWT (query param `token` or `Sec-WebSocket-Protocol`, since browsers cannot set headers) and returns
  `upgradeWebSocket()`. If the Next 16 build needs `connection()` first, call it. The Hono catch-all
  stays for HTTP.
- Fan-out (env `REDIS_URL`, Vercel Marketplace Redis, owner provisions it; already set for Production
  and Preview, never add, change or pull Vercel env vars): Redis Streams per match, `XADD
  chess:match:<id> MAXLEN ~ 200` with field `origin=<instanceId>`, one blocking `XREAD` loop per
  instance on a duplicated connection, cursor seeded with `XREVRANGE`, own-origin entries skipped,
  local broadcast first. Presence: sorted set `presence:chess:<matchId>`, heartbeat 5 s, stale 30 s,
  ref-counted per uid. Client: `redis` (node-redis) or `ioredis`.
- No `REDIS_URL`: in-process bus (single instance) and clients fall back to HTTP polling of the match
  state route.
- Connections close at the function max duration (300 to 800 s): the client reconnects with backoff
  1 s doubling to 30 s and re-sends `join` with its last event seq; the server replays missed events
  from Postgres `match_events` (no gaps, no duplicates), then streams live events.
- Protocol (JSON frames, versioned). Client to server: `join {matchId, lastSeq}`, `move {clientMoveId,
  uci, expectedSeq, thinkMs}`, `resign`, `draw_offer/accept/decline`, `abort`, `rematch_offer/accept`,
  `chat {phraseId}`, `ping`. Server to client: `snapshot`, `event {seq, ...}`, `clock {whiteMs,
  blackMs, turn, serverNow}`, `presence {white, black online}`, `error`, `pong`. Clock frames are sent
  on join and with every event, not on a timer; the client interpolates with `serverNow`.
- Moves over WebSocket go through the same service functions as the M3 HTTP routes (single code path).
- Local dev uses local `.env` files and a local Redis; never deploy.

## Implementation Checklist

- [ ] WebSocket route with JWT authentication; reject unauthenticated and non-participant connections.
- [ ] Protocol types and a versioned frame codec shared by server and (later) client.
- [ ] Implement M3's publish hook with Redis Streams as above, plus the in-process fallback bus.
- [ ] Presence with heartbeat, stale expiry and ref counting.
- [ ] Replay on join from Postgres `match_events` after `lastSeq`.
- [ ] Unit tests with a fake Redis and in-memory bus.
- [ ] Integration test in `packages/api/test/chess-realtime`: starts a real local Redis on a random port (`brew install redis` if `redis-server` is missing) and TWO separate server processes sharing it; one ws client per process; plays moves and asserts the opponent receives each move in under 300 ms, plus a forced disconnect and reconnect that replays missed events with no gaps. Gated behind `REDIS_INTEGRATION=1` with an explicit logged skip otherwise; add a package script `test:chess-realtime`.
- [ ] Document env var `REDIS_URL` in `docs-internal/setup/02-env-vars.md` and the protocol in `docs-internal/architecture/chess-online.md`.
- [ ] Record decisions in `.agents/games/chess/decisions-log.md`.

## Files Touched

- `apps/web/app/api/chess`, `apps/web/package.json`, `apps/web/next.config.js`
- `packages/api/src/games/chess/realtime`, `packages/api/src/games/chess/publish.ts`, `packages/api/package.json`, `packages/api/test/chess-realtime`
- `docs-internal/architecture/chess-online.md`, `docs-internal/setup/02-env-vars.md`, `bun.lock`

## Acceptance Criteria

- [ ] `GET /api/chess/ws` upgrades via `@vercel/functions` `upgradeWebSocket`, authenticates the API JWT, and rejects unauthenticated or non-participant connections.
- [ ] Moves over WebSocket use the same service as the HTTP routes (single code path) and stay server-validated.
- [ ] Redis Streams fan-out with origin tagging, a duplicated blocking-read connection, cursor seeding and the presence heartbeat are implemented; the no-`REDIS_URL` fallback works.
- [ ] The integration test with real Redis and two separate server processes passes locally (`REDIS_INTEGRATION=1`): cross-instance move delivery under 300 ms and reconnect replay with no gaps or duplicates.
- [ ] The `apps/web` build passes with the new route; `bun run check`, typecheck and `packages/api` tests pass.

## Verification Commands

```
bun run check
bun run typecheck
cd packages/api && bun run test
cd packages/api && REDIS_INTEGRATION=1 bun run test:chess-realtime
bun run --filter web build
```

## Out of Scope

Client WebSocket code and UI (M5), provisioning Redis, Vercel env changes, deployment.

## Commit message

`feat(api): chess realtime over Vercel WebSockets with Redis stream fan-out and replay [26-chess-release/M4]`
