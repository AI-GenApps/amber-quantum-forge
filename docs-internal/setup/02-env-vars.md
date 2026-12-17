# Environment variables

## Browser games

Local Hex Hive play needs no credentials. For online play use the selected client's own template. For example, copy `apps-games/hex-hive/.env.example` to `.env.local` in that directory. Set `VITE_API_BASE_URL` to the backend origin and fill in the four public Firebase web values from that template. Keep fake authentication confined to development and tests.

[Opt-in gameplay statistics](../architecture/analytics.md) use separate build variables, `VITE_GAME_MEASUREMENT_ID` and `VITE_GAME_SLUG`. Leave them unset to disable the integration. Vite exposes client variables in the built app.

## Backend and app services

Use the root `.env.example` as a starting point for the services you run. Never commit credentials. Requirements below apply to the corresponding service.

| Variable | Required | Description | Where to get it |
|---|---|---|---|
| `DATABASE_URL` | yes | PostgreSQL connection string | [Neon](https://neon.tech) / [Supabase](https://supabase.com) / local Postgres |
| `DATABASE_PREPARE` | no | `true` sends drizzle statements as named prepared statements (cached per connection, 1 round trip, pipelined). Default: unprepared (2 round trips each). Safe on Neon's pooler; opt-in because the DB client is shared by every game | Enable after a canary deploy looks clean |
| `DATABASE_POOL_MAX` | no | postgres.js connections per function instance. Default `10` | — |
| `DATABASE_IDLE_TIMEOUT_SECONDS` | no | Close a pooled connection idle this long. Default `20` | — |
| `DATABASE_MAX_LIFETIME_SECONDS` | no | Recycle a pooled connection after this age. Default `300` | — |
| `DATABASE_CONNECT_TIMEOUT_SECONDS` | no | Give up opening a connection after this long. Default `10` | — |
| `FIREBASE_PROJECT_ID` | yes | Firebase project ID | Firebase Console → Project Settings |
| `FIREBASE_CLIENT_EMAIL` | yes | Firebase service account email | Firebase Console → Service Accounts |
| `FIREBASE_PRIVATE_KEY` | yes | Firebase service account private key | Firebase Console → Service Accounts |
| `API_JWT_SECRET` | yes | 64-char hex secret for signing API access tokens | `openssl rand -hex 32` |
| `OPENAI_API_KEY` | yes | OpenAI API key | [platform.openai.com](https://platform.openai.com) |
| `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` | yes | Google OAuth web client ID | Google Cloud Console → Credentials |
| `EXPO_PUBLIC_API_URL` | yes | Base URL for the Hono API | e.g. `https://your-app.vercel.app/api` |
| `GAME_TOKEN_ISSUER` | for game routes | Issuer claim accepted by scoped game tokens | Auth service configuration |
| `GAME_TOKEN_AUDIENCE` | for game routes | Audience claim accepted by scoped game tokens | Auth service configuration |
| `GAME_TOKEN_SECRET_MERGE_RELAY_<ENV>` | for Merge Relay routes | Per-environment HS256 secret, at least 32 characters | Secret manager; one value per environment |
| `MERGE_RELAY_LOCAL_STORE` | local only | Set to `memory` with non-production `NODE_ENV` for ephemeral device HTTP checks | Local shell only; never production |
| `CRON_SECRET` | for Ludo's cron sweeper | Bearer token Vercel Cron sends as `Authorization: Bearer <CRON_SECRET>` when invoking `GET/POST /api/games/ludo/cron/sweep-timeouts` (see `apps/web/vercel.json`); the route fails closed (401) when unset or mismatched. The same token guards the shared match service crons `/api/games/match/cron/sweep-deadlines` (every minute) and `/api/games/match/cron/prune` (daily) | `openssl rand -hex 32`; set in the Vercel project so Vercel's own Cron invoker sends the same value |
| `MATCH_RELAY_URL` | no | Base URL of the realtime relay, e.g. `https://relay.zyberstudio.com`. **Unset means the relay is off**: games keep today's behaviour (cron sweep and lazy updates only) and `relay-token` answers 503 | Set only after the relay is provisioned (epic 33) |
| `MATCH_RELAY_HMAC_SECRET` | with `MATCH_RELAY_URL` | Signs API-to-relay publish requests and verifies relay-to-API `POST /api/games/internal/advance` (HMAC-SHA256 over `timestamp.nonce.body`, 60 s skew, nonces stored in `match_request_nonces`). Without it the advance endpoint answers 503 and publishing stays off | `openssl rand -hex 32`; same value on the relay |
| `MATCH_RELAY_TOKEN_SECRET` | with `MATCH_RELAY_URL` | HS256 secret for relay tokens issued by `POST /api/games/:gameId/matches/:matchId/relay-token` (10 minute TTL) | `openssl rand -hex 32`; same value on the relay |
| `MATCH_RELAY_PUBLIC_WS_URL` | with `MATCH_RELAY_URL` | `wss://` URL returned to clients with the token, e.g. `wss://relay.zyberstudio.com/v1/ws` | Relay DNS name |
| `DATABASE_URL` (relay) | on the relay | Direct (non-pooled) Postgres URL for the relay's own role: `SELECT` on `match_deadlines`, `INSERT` and `UPDATE` on `relay_heartbeats`. LISTEN and advisory locks fail through a pooler | VPS `.env` (see `architecture/match-relay.md`) |
| `MATCH_API_BASE_URL` (relay) | on the relay | Origin of the Vercel API the relay calls back for deadlines, no path | VPS `.env` |
| `RELAY_INSTANCE_ID`, `RELAY_VERSION`, `PORT`, `RELAY_MAX_SOCKETS`, `RELAY_MAX_SOCKETS_PER_ROOM`, `RELAY_ADVANCE_CONCURRENCY` (relay) | no | Heartbeat id, reported version, listen port (8080), and limits; see `architecture/match-relay.md` | VPS `.env` |
| `REDIS_URL` | for chess realtime across instances | Redis connection string (`redis://` or `rediss://`) used by the chess WebSocket transport for Redis Streams fan-out and presence. Unset: single-instance in-process fan-out plus a Postgres tail (see `architecture/chess-online.md`). Set for Production and Preview in `mobile-games-backend` | Vercel Marketplace Redis (owner provisions it); locally `redis-server` (`brew install redis`) and `REDIS_URL=redis://127.0.0.1:6379` |
| `CHESS_INVITE_BASE_URL` | no | Absolute URL a chess room invite code is appended to as `?room=CODE`; when unset the room's `invite.url` is null and the client builds the link | The deployed chess web game URL |
| `CHESS_MATCHMAKING_BOT_FILL_SECONDS` | no | Positive number: every unrated chess quick-match ticket waits exactly this long before a bot fills it (use a small value to test the bot). Unset: a jittered 20 to 35 s per ticket | — |
| `CHESS_BOT_FILL_DISABLED` | no | `1` or `true` switches the chess bot fallback off (unrated tickets then wait for a person until they expire) | Kill switch |
| `LUDO_MATCHMAKING_BOT_FILL_SECONDS` | no | Positive number: every free Ludo matchmaking ticket waits exactly this long before a bot fills it (no jitter). Unset: a jittered 15 to 28 s per ticket. Coin tables never get bots. There is no off switch | — |
| `CHESS_INSTANCE_ID` | no | Overrides the random per-process id that tags Redis stream entries and presence members. Only the realtime integration test sets it | — |
| `REVENUECAT_WEBHOOK_SECRET` | no | RevenueCat server-to-server notification secret | RevenueCat dashboard → Integrations |
| `REVENUECAT_WEBHOOK_SECRET_LUDO` | no | Ludo-specific RevenueCat webhook secret for `POST /api/games/ludo/:environment/revenuecat/webhook`; falls back to `REVENUECAT_WEBHOOK_SECRET` when unset. The route rejects every call (401) when neither is configured | Ludo's RevenueCat project → Integrations → Webhooks |
| `REVENUECAT_API_KEY_LUDO` | no | Ludo's RevenueCat secret API key, used server-side by `POST /api/games/ludo/:environment/revenuecat/sync` to call RevenueCat's REST API. The sync route degrades to a no-op (`synced: false`) when unset | Ludo's RevenueCat project → API keys → Secret key |
| `LUDO_ADMOB_COIN_AD_UNIT_ID` | production only | Numeric (or `ca-app-pub-x/y`) id of Ludo's coin-rewarded AdMob ad unit. With it set, the signed `ad_unit` of an SSV callback decides the reward type; with neither unit id set, production refuses every rewarded-ad callback | AdMob console → Apps → Ludo Vortex → Ad units |
| `LUDO_ADMOB_DIAMOND_AD_UNIT_ID` | production only | Same, for the diamond-rewarded ad unit | AdMob console → Apps → Ludo Vortex → Ad units |

## Local Redis for chess realtime

```bash
brew install redis            # once
redis-server --port 6379 --save "" --appendonly no
# apps/web/.env.local
REDIS_URL=redis://127.0.0.1:6379
```

`next dev` and `next start` cannot upgrade WebSockets (only the Vercel runtime provides `upgradeWebSocket`), so `GET /api/chess/ws` answers 501 locally and clients poll over HTTP. The two-process Redis check is `cd packages/api && bun run test:realtime`; it starts its own throwaway Redis and PostgreSQL on random ports and never reads `.env` files or `DATABASE_URL`.

## Match service and relay (epic 33)

Which variable goes where:

| Where | Variables |
| --- | --- |
| Vercel (API) | `MATCH_RELAY_HMAC_SECRET`, `MATCH_RELAY_TOKEN_SECRET`, `MATCH_RELAY_PUBLIC_WS_URL`, `MATCH_RELAY_URL` (set last), `CRON_SECRET` |
| Relay VPS (`/opt/match-relay/.env`) | `DATABASE_URL`, `MATCH_API_BASE_URL`, `MATCH_RELAY_HMAC_SECRET`, `MATCH_RELAY_TOKEN_SECRET`, `RELAY_DOMAIN`, `ACME_EMAIL`, `RELAY_IMAGE_TAG`, `RELAY_INSTANCE_ID` and the optional limits |
| GitHub (deploy workflow) | secrets `RELAY_SSH_HOST`, `RELAY_SSH_USER`, `RELAY_SSH_KEY`, `RELAY_SSH_KNOWN_HOSTS`; variable `RELAY_DEPLOY_DIR` |
| CI and local tests only | `MATCH_TEST_DATABASE_URL` (match service, relay Postgres adapters), `LUDO_TEST_DATABASE_URL`, `CHESS_TEST_DATABASE_URL`: point at a throwaway database with the migrations applied. The suites skip when unset |

`MATCH_RELAY_HMAC_SECRET` and `MATCH_RELAY_TOKEN_SECRET` must be the same value on Vercel and on the relay. The relay stays off for clients until all four API `MATCH_RELAY_*` variables are set, and then only for clients whose app config flag allows it: `feature_flags.chessRealtimeRelay` must be `true` for the Chess web client and `feature_flags.ludoRealtimeRelay` must not be `false` for the Ludo app. Set flags with `PUT /api/config/feature_flags` (admin); the PUT replaces the whole object, so read it first. Provisioning, rollout order and rollback are in the [relay runbook](relay-runbook).

## Generating `API_JWT_SECRET`

```bash
openssl rand -hex 32
```

## Vercel dashboard

Set all variables (except `EXPO_PUBLIC_*`) in the Vercel project dashboard under Settings → Environment Variables. The `EXPO_PUBLIC_*` variables are baked into the Expo bundle at build time and are not server secrets.
