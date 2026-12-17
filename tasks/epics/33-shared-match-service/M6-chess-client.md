# M6 — Chess web client on the relay

Branch `feat/match-service/06-chess-client` from `05-relay`. `apps-games/chess/src/online/`.

## Build

- New `net/relay-connection.ts`: fetch relay token, connect with `match.v1`, `join {lastSeq}`, map relay `event` frames to the existing event pipeline, `resync_required` → HTTP snapshot, backoff 1–30 s.
- Moves/actions go over HTTP (existing routes) when on the relay.
- Selection order: relay (if config provides a URL and flag `chessRealtime=relay`) → existing Vercel WS → HTTP polling. Same UI states for connecting/offline.
- Bot opponents look like any player (nothing to do if the server wire is right; add a test that the UI never renders a bot badge for persona seats).
- Tests (vitest + existing e2e helpers): relay happy path, resync, fallback chain, token refresh before expiry.

## Acceptance

- `bun run --filter @web-games/chess test`, typecheck, `games` CI scripts relevant to chess pass; the no-network audit script is updated to allow the relay host for online mode only.
