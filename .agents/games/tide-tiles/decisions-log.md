# Tide Tiles — decisions log

Dated owner and design decisions with rationale. Newest section last. A change to any number or rule
in the other files is a new entry here, in the same commit as the code.

## 2026-12-13 — owner decisions (final, do not reopen)

See the table in [`product.md`](product.md) (O1 to O8).

## 2026-12-13 — milestone B1

| # | Decision | Rationale |
|---|---|---|
| D1 | Working name "Tide Tiles", slug `tide-tiles`, registry id `tide_tiles`, appId `app.w3dev.tidetiles`, dev port 4031 | Fixed by the epic brief; the name is read only from `apps-games/tide-tiles/src/brand.ts` |
| D2 | The core is a stub implementing the full `GameCore` contract so the server, app and tests can be wired in parallel | Later milestones replace the stub without changing the surface |
| D3 | The `GAME_ID` is the slug `tide-tiles` (also the API path segment and the daily seed namespace) | One id everywhere |
