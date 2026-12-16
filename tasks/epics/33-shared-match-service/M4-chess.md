# M4 — Chess onto the core, bot fallback, fixes

Branch `feat/match-service/04-chess` from `03-ludo`. Server only (`packages/api/src/games/chess/`).

## Build

- Chess `GameAdvanceHandler`: match → existing `applyTimeout`/clock logic; ticket → pairing retry, expiry, bot fill; room → expiry. Upsert deadlines (clock deadline, first-move window, bot think deadline, ticket bot-fill/expiry) in the same transaction as the change.
- Telemetry as in M3.
- Bot fallback (unrated quick match only, `bot-policy.md`): after the jittered wait, pair the ticket with a server bot seat (persona with rating near the human ± 60). Bot moves come from `@web-games/chess-engine` run server-side within a strict time budget (≤ 250 ms per move, depth/time mapped to the persona rating, plus blunder rate); if the engine cannot run in the API runtime within budget, use a bounded search from `chess-core`. Bot moves are applied by the advance handler at the sampled think time (and lazily on read). Bot matches are always unrated: no Elo change, excluded from leaderboards/training stats.
- Wire: opponent appears as a normal player (persona name, display rating); no bot flag or bot uid prefix sent to clients.
- Fixes:
  - Abandonment: clocks stay authoritative for timed games (no early forfeit). For untimed games add an inactivity expiry: 72 h without a move ends the game as `abandoned` in favour of the player who is not on move (unrated if the game had fewer than 10 plies). Document the rule in the PR and `chess-online.md`.
  - Cap active matches per player (default 1 active quick match, 3 open rooms); return a typed error.
  - Rate limit ticket and room creation per user (reuse any existing limiter in `packages/api`, else a small DB- or memory-backed one with tests).
  - Idempotency key on ticket and room creation.
- Keep the Vercel WS hub working unchanged; it now also receives deadline-driven updates through the publisher.

## Acceptance

- All chess tests pass, plus new tests: bot fill only for unrated, never rated/rooms, bot match unrated (no Elo rows change), engine budget respected, persona on wire with no bot marker, caps, rate limits, idempotent create, untimed inactivity expiry, deadlines written/cleared.
