# M9 — Docs, disclosure, runbook

Branch `feat/match-service/09-golive` from `08-admin`.

## Build

- `docs-internal/architecture/match-service.md` (from `architecture.md`, kept current), linked from the docs navigation; update `docs-internal/architecture/chess-online.md` and Ludo docs where they describe transport, timers or bots.
- `docs-internal/setup/02-env-vars.md`: all new variables.
- `docs-internal/setup/relay-runbook.md`: VPS provisioning, DNS/TLS, Postgres role SQL, secrets, deploy, rollout order (migration → API with relay env but flags off → relay up → verify heartbeats in admin → enable scheduler-driven advance → enable client flags), rollback (unset `MATCH_RELAY_URL`), monitoring (admin page signals, cron share), incident checklist.
- Disclosure: Ludo store listing (`ludo-store-listing.md` and any public docs/terms in `docs-public/` or app help text) and Chess listing/help: "Online matches may include AI opponents when no other player is available." Replace the Ludo "bot filling any empty seat" line.
- `tasks/epics/33-shared-match-service/STATUS.md` and `tasks/STATUS.md` updated.

## Acceptance

- `bun run docs:validate` (or `check:staged-docs`) passes; `check:doc-paths` passes; all links resolve.
