# Tide Tiles browser tests

Playwright (Chromium) drives the real app in a real browser. Every spec runs twice: on a phone viewport
(390x844, touch, scale 2) and on a desktop viewport (1280x800).

```bash
cd apps-games/tide-tiles
bunx playwright test                              # both viewports
bunx playwright test --project=phone-390x844      # one viewport
bunx playwright test daily.spec.ts                # one spec
```

`playwright.config.ts` starts two servers (and stops them afterwards):

- the arcade dev server (`packages/api/scripts/arcade-dev-server.ts`) on `ARCADE_API_PORT=4131`: the real arcade
  routes on an in-memory store, with a stand-in for `POST /api/auth/exchange` that accepts only `e2e.<uid>` tokens;
- Vite on port 4031 with `VITE_API_BASE_URL` pointing at it and `VITE_ONLINE_FAKE_AUTH=1`.

No database, Redis, Firebase project or Vercel setting is touched.

## How a game is played

`bot.ts` is a deterministic player. It reads the board from the page, rebuilds a core state and picks a move with a
two-move look-ahead over the real rules (`@web-games/tide-tiles-core`), then sends it as a real input event: a mouse
drag across the board on the phone viewport, an arrow key on desktop. Specs that need a repeatable board set
`seed`, which fixes `Math.random` in the page, so a new run is the same board on every execution. The daily board is
seeded by its date, so every player gets the same sea.

Two browser contexts with the same `uid` are two devices of one cloud profile (fake sign-in has no Apple or Google
button; the id token is `e2e.<uid>`).

## Specs

| Spec | Covers |
|---|---|
| `first-run.spec.ts` | three-step tour once, how to play, credits, replay the intro, game menu, settings persist after a reload |
| `game.spec.ts` | a full bot game to game over (tide rises and recedes), the tide mechanic and frozen tiles, undo, resume after a reload |
| `daily.spec.ts` | daily board plays once, submits, leaderboard rank, unfinished daily resumes, two players ranked |
| `account.spec.ts` | guest account sheet, cloud save to a second device and back, delete account (with and without erasing the device) |
| `offline.spec.ts` | API unreachable from the start, connection lost mid-run, daily queued then submitted when back online |

Screenshots of every screen are written to
`.agents/resources/2026-12-13/merge-games/tide-tiles/G5/<project>/`.
