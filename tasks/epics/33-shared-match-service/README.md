# Epic 33 — Shared match service and realtime relay

One shared backend for online multiplayer: matchmaking, bot fill, turn clocks, forfeits, scheduling, realtime fan-out and telemetry. Ludo and Chess move onto it; future online games plug in by writing a game adapter. Progress: [`STATUS.md`](STATUS.md). Design detail: [`architecture.md`](architecture.md), [`bot-policy.md`](bot-policy.md).

## Why

Ludo (`packages/api/src/games/ludo/`) and Chess (`packages/api/src/games/chess/`) each built their own lobby, store, cron sweep, timeout and realtime stack. Nothing is shared, bots exist only in Ludo, bot turns and timeouts stall without polling (up to 60 s via Vercel cron), and there is no operational view of multiplayer health.

## Owner decisions (2026-12-16)

| Topic | Decision |
| --- | --- |
| Bot presentation | Human-like personas (name, avatar, rating, think-time jitter, mistakes) in **free / unrated play only**. Never in coin-stake or rated matches; never affect Elo, leaderboards or rewards. Store listings and terms disclose "matches may include AI opponents". Server keeps `isBot`; clients never see it. |
| Scope | Shared core package. Ludo and Chess keep their own tables and adopt the core through adapters (no data migration). New generic tables serve future games. |
| Scheduler and realtime | Dedicated **thin relay** at `relay.zyberstudio.com` (Bun, Docker on the owner's VPS). It holds timers and WebSocket rooms; game rules stay in the API. Postgres is the source of truth. Vercel cron + lazy updates remain the fallback so games degrade, not break, when the relay is down. |
| Transport | Both Chess (web) and Ludo (Flutter) clients move to relay WebSockets, with existing transports kept as fallback (Chess: Vercel WS then HTTP polling; Ludo: Firestore + polling). |
| Delivery | Stacked PRs, one worktree each under `~/.worktrees/AI-GenApps/amber-quantum-forge/<branch>`. Sonnet/Haiku implement and verify, Opus reviews. Claude merges bottom-up once checks and review pass. Owner runs prod migration and provisions the VPS, DNS/TLS and secrets. |
| Admin | New `/admin/multiplayer` page with per-game insights and relay health. |

## Packages and apps

- `packages/match-core` (`@repo/match-core`): pure TypeScript. Types, ports, matchmaking policy, bot-fill policy, turn clock and forfeit policy, bot persona and think time, relay token and HMAC signing, telemetry event types. No DB, no Hono, no Node-only APIs beyond `crypto` (Web Crypto preferred).
- `packages/db`: migration `0018_match_service.sql` (deadlines, telemetry, relay heartbeats, generic match tables, Ludo active-ticket uniqueness).
- `packages/api/src/games/match/`: Drizzle adapters for the core ports, internal relay endpoints, generic deadline cron, relay publisher, admin insight queries, a reference game adapter used in tests.
- `apps/relay` (`@repo/relay`): Bun + Hono WebSocket service, Dockerfile, compose file, deploy workflow.
- Clients: `apps-games/chess/src/online/net/` and `apps-native/games/ludo/lib/src/net/`.
- Admin: `apps/web/app/admin/multiplayer/`.

## Stack order

Each branch is created from the previous one. Branch prefix `feat/match-service/`.

| # | Branch | Milestone | Depends on |
| --- | --- | --- | --- |
| 1 | `01-core` | [M1 core package + epic docs](M1-core.md) | main |
| 2 | `02-schema` | [M2 schema, adapters, internal endpoints](M2-schema.md) | 1 |
| 3 | `03-ludo` | [M3 Ludo onto core + fixes + personas](M3-ludo.md) | 2 |
| 4 | `04-chess` | [M4 Chess onto core + bot fallback + fixes](M4-chess.md) | 3 |
| 5 | `05-relay` | [M5 relay service + API publisher](M5-relay.md) | 4 |
| 6 | `06-chess-client` | [M6 Chess web client on relay](M6-chess-client.md) | 5 |
| 7 | `07-ludo-client` | [M7 Ludo Flutter client on relay](M7-ludo-client.md) | 6 |
| 8 | `08-admin` | [M8 admin multiplayer insights](M8-admin.md) | 7 |
| 9 | `09-golive` | [M9 docs, disclosure, runbook](M9-golive.md) | 8 |

## Rules for every milestone

- `bun run check`, `bun run typecheck` and the affected tests pass before every commit. Never `--no-verify`. Conventional commits (commitlint).
- Behaviour behind flags where it changes live traffic: `MATCH_RELAY_URL` unset means relay is off and today's behaviour stays.
- Existing Ludo and Chess tests keep passing; change a test only when the behaviour change is intended and stated in the PR.
- Respect `scripts/check-max-lines.ts`; split files rather than growing them.
- Docs go in `docs-internal/` (never `docs/`).
