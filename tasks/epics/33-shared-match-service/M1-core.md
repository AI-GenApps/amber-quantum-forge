# M1 — Core package (`@repo/match-core`) and epic docs

Branch `feat/match-service/01-core` from `origin/main`.

## Build

- New workspace `packages/match-core` (`@repo/match-core`): `package.json` (source exports like `@repo/db`), `tsconfig.json` extending `@repo/typescript-config`, `vitest` or `bun test` matching what `packages/api` uses. Register in turbo tasks (typecheck, test) and knip if needed.
- `src/types.ts`: `GameId`, `DeadlineRef`, `QueueKey`, `SeatRef`, `MatchTelemetryEvent` (events: `ticket_created`, `ticket_cancelled`, `ticket_expired`, `matched`, `bot_filled`, `match_started`, `match_ended` {reason: completed|forfeit|abandoned|timeout|aborted}, `turn_timeout`, `afk_takeover`, `relay_advance`, `cron_advance`).
- `src/ports.ts`: `MatchScheduler`, `MatchTransport`, `MatchTelemetry`, `GameAdvanceHandler` (see `architecture.md`). Transaction type is a generic parameter so Drizzle adapters stay outside the core.
- `src/matchmaking/`: pure `groupTickets`, `pickPairs` (oldest first, widening rating window as a policy object), `botFillDecision(ticket, policy, nowMs)` that refuses staked or rated queues.
- `src/clock/`: `turnDeadline`, `firstTurnDeadline`, `onMissedTurn(policy, misses, context) → 'none' | 'takeover' | 'forfeit'`, `abandonDecision` for disconnected players.
- `src/bots/`: `persona(seed, options)`, original name pool (≥300 entries, diverse, no famous names), `thinkTimeMs(seed, profile)` log-normal sampler with a seeded PRNG, `shouldBlunder(seed, difficulty)`.
- `src/relay/`: frame types (protocol v1), `roomKey`, `signRelayToken`/`verifyRelayToken` (HS256, Web Crypto), `signRequest`/`verifyRequest` (HMAC over `timestamp.body`, 60 s skew, nonce), constants.
- `src/index.ts` exports. Unit tests for every module, including determinism of personas and think time, refusal of bots for staked/rated, token expiry, signature tamper and skew.
- Epic folder `tasks/epics/33-shared-match-service/` (already written) and a line in `tasks/STATUS.md` for epic 33.

## Acceptance

- `bun run check`, `bun run typecheck`, the package tests and `bun run knip` (or `knip:ci`) pass.
- No runtime dependency other than what Web Crypto and the standard library provide (zod allowed if already used in `packages/api`).
