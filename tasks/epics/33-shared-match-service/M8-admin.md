# M8 — Admin multiplayer insights

Branch `feat/match-service/08-admin` from `07-ludo-client`.

## Build

- `apps/web/app/admin/multiplayer/page.tsx` (+ components, server actions or API route guarded by the existing admin gating), nav item "Multiplayer" in `AdminNav.tsx`.
- Per game (Ludo, Chess, future games from telemetry), with a 1 h / 24 h / 7 d range selector:
  - Live: searching tickets, active matches (human-only vs with bots), open rooms, overdue deadlines.
  - Matchmaking: tickets created, matched with humans vs bot-filled (rate), wait-to-match p50/p90, cancelled/expired.
  - Matches: started, completed, forfeits, abandoned, aborted; turn timeouts; AFK takeovers; average duration.
  - Bots: share of matches with a bot, human win rate vs bots by difficulty (to tune personas).
- Relay health: instances from `relay_heartbeats` (age, leader, sockets, rooms, timers armed, scheduler lag p50/p95, version), plus advances by source (relay vs cron) — a high cron share means the relay is unhealthy.
- Queries live in `packages/api/src/games/match/insights.ts` (tested with memory/Postgres patterns); the page uses existing shadcn components (cards, tables) and a simple chart only if a chart library is already a dependency.

## Acceptance

- Page renders with empty data and with seeded data; admin-only (non-admin redirected); typecheck, check and tests pass; `scripts/check-no-middleware.ts` still passes.
