# M5 — Relay service (`apps/relay`) and API publisher wiring

Branch `feat/match-service/05-relay` from `04-chess`.

## Build

- `apps/relay` (`@repo/relay`): Bun + Hono (`hono/bun` WebSocket helper or `Bun.serve` websocket). Imports `@repo/match-core` only (plus `postgres` driver). Structure: `src/server.ts`, `src/rooms.ts` (room registry, ring buffer 256, presence), `src/ws.ts` (protocol v1, token verify, per-socket rate limit 20 frames/s, max frame 4 KB, ping/pong 25 s), `src/publish.ts` (`POST /v1/publish`, HMAC verify), `src/scheduler.ts` (advisory-lock leadership on a dedicated connection, initial load of deadlines due in the next 10 min + periodic refill, min-heap timers, LISTEN `match_deadline`, fire → signed POST `/api/games/internal/advance` with retry/backoff and jitter, at most N concurrent), `src/heartbeat.ts` (`relay_heartbeats` every 15 s), `src/health.ts` (`/healthz` liveness, `/readyz` DB + leader state), structured JSON logs, graceful shutdown (close code 1012, release lock).
- Tests with `bun test`: protocol, rooms/ring buffer/resync, HMAC/token, scheduler with a fake clock and fake DB, publish auth.
- Deploy: `apps/relay/Dockerfile` (multi-stage, `oven/bun` slim, non-root, healthcheck), `deploy/relay/docker-compose.yml` with Caddy for TLS on `relay.zyberstudio.com`, `.env.example`, and `.github/workflows/deploy-relay.yml` (build on changes to `apps/relay` or `packages/match-core`, push `ghcr.io/ai-genapps/match-relay:<sha>` and `:latest`; optional SSH deploy step gated on secrets `RELAY_SSH_HOST/USER/KEY` that runs `docker compose pull && up -d`). Add relay tests to CI.
- API side: wire `RelayTransport` into Ludo and Chess publishers (fan-out alongside Firestore / the Vercel WS hub) when `MATCH_RELAY_URL` is set; relay-token route enabled for both games; config endpoint returns `MATCH_RELAY_PUBLIC_WS_URL` so clients can discover the relay.

## Acceptance

- `bun test` in `apps/relay`, `docker build` succeeds locally (if Docker is available; otherwise state it), API tests pass, relay disabled ⇒ zero behaviour change.
- An end-to-end test (in-process relay + memory API) proves: publish → client receives; deadline insert → advance called once; relay restart → `resync_required`.
