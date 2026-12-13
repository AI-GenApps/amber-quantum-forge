# Drop & Fuse browser tests

Real Chromium plays the real app against the real arcade routes (`packages/api/src/games/arcade`) on
an **in-memory store**, with a stand-in for Firebase sign-in. No database, Redis, Firebase project or
Vercel env is touched.

```bash
cd apps-games/drop-fuse
bunx playwright test            # or: bun run e2e
bunx playwright test --project=phone-390x844
```

`playwright.config.ts` starts both servers itself:

| Server | Command | Port |
| --- | --- | --- |
| Arcade API stand-in | `bun ../../packages/api/scripts/arcade-dev-server.ts` with a throwaway `API_JWT_SECRET` | 4133 |
| Web app | `bunx vite --port 4033` with `VITE_API_BASE_URL=http://127.0.0.1:4133` and `VITE_ONLINE_FAKE_AUTH=1` | 4033 |

The dev server's exchange only accepts `e2e.<uid>` id tokens (the client's fake guest, ignored in
production builds). Each test picks its own uid, so players never meet each other's data.

Every spec runs twice, as the `phone-390x844` project (touch, so the bot taps) and the
`desktop-1280x800` project (mouse and keyboard).

## The bot

`helpers.ts` drives the game the way a player does: it reads the five column labels the app shows
("Fuses into Ember", "Overflow: ...", "3 of 7 filled") and taps or clicks a column. `build` chases
fuses and keeps columns low, `sabotage` stacks the fullest column until it overflows, so a game
always ends. `Math.random` is replaced by a seeded generator in the page, which makes the seed of a
classic game (and so the whole run) repeatable. The daily board has a fixed seed per date.

## What is covered

| Spec | Proves |
| --- | --- |
| `play.spec.ts` | first-launch tour, a seeded game with a visible fuse preview, fuse and chain, keyboard drop, danger state, game over sheet, play again |
| `progress.spec.ts` | undo (one step per move, three per game, keyboard U), reload resumes the same tiles, score and moves |
| `daily.spec.ts` | the daily board plays once, submits with a rank, shows on the leaderboard next to a second player, stays finished after a reload |
| `account.spec.ts` | fake sign-in, cloud save pushed after a game and restored on a second browser context, account deletion (with "erase this device") leaves an empty cloud |
| `offline.spec.ts` | network off: classic, undo, stats and the daily board stay playable, the result is queued and sent when the network is back |
| `settings.spec.ts` | toggles persist across a reload and restyle the app, reset progress asks first |
| `pages.spec.ts` | statistics, how to play, credits, and the in-game menu are reachable |

`shot()` also fails a test when text sticks out of the viewport, the page scrolls sideways or a box
clips its text, then writes the screenshot to
`.agents/resources/2026-12-13/merge-games/drop-fuse/G5/<390|1280>/`.
