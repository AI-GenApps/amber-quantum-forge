# Tide Tiles G4 evidence (online wiring)

- `vitest.log`: the tide-tiles unit and component tests (merge cases, daily payload equals the core encoding, account sheet, sync, leaderboard, offline, online UI hidden without config).
- `browser-check.mjs`: Playwright script used for the screenshots below. Run against `packages/api/scripts/arcade-dev-server.ts` (with `API_JWT_SECRET` set) and `VITE_API_BASE_URL=http://127.0.0.1:4110 VITE_ONLINE_FAKE_AUTH=1 bunx vite --port 4031`.
- `01-home.png`, `02-settings-account-row.png`, `03-account-sheet-guest.png` (the fake sign-in has no Apple/Google, so only guest state and Delete account show), `04-daily-before.png`, `05-daily-result.png`, `06-daily-leaderboard.png` (the player at rank 1 with 116 points after the server replayed the swipes; "Saved to the cloud" chip).
- Observed requests, all 200: POST /api/auth/exchange, GET profile, GET and PUT save, GET leaderboard, POST daily, GET and PUT save again after the run.
- With the dev server stopped (connection refused) the same run was fully playable: the daily banked locally, the chip read "Offline, will retry", the leaderboard card said it needs a connection.
