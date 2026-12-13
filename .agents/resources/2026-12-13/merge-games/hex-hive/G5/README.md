# Hex Hive G5 evidence: Playwright web tests

Run: `cd apps-games/hex-hive && bunx playwright test` (Chromium, one worker, Vite on 4032, arcade dev server on 4132 with fake auth, in-memory store).

Result: **30 passed, 0 failed, 0 flaky, 0 skipped** in 213 s. Re-run after fix round 2: 30 passed in 3.3 min; screenshots 61, 62 and 63 regenerated for both viewports (tiles drawn from the colour-blind luminance ramp, no art images).

Screenshots of every screen for both viewports: `phone/` (390x844, 2x) and `desktop/` (1280x800). Every screenshot is taken through `shot()`, which fails the test on sideways scroll, text outside the viewport or clipped text.

Full list output: `playwright-run.log`.

| Project | Spec | Test | Status | Seconds |
|---|---|---|---|---|
| phone | account.spec.ts | fake sign-in, cloud save and a second browser context that gets the same progress | expected | 8.0 |
| desktop | account.spec.ts | fake sign-in, cloud save and a second browser context that gets the same progress | expected | 7.6 |
| phone | account.spec.ts | deleting the account removes the cloud save and keeps local progress by default | expected | 3.6 |
| desktop | account.spec.ts | deleting the account removes the cloud save and keeps local progress by default | expected | 4.1 |
| phone | account.spec.ts | deleting the account can also erase the progress on this device | expected | 2.9 |
| desktop | account.spec.ts | deleting the account can also erase the progress on this device | expected | 3.4 |
| phone | boot.spec.ts | the boot screen shows the game name | expected | 0.2 |
| desktop | boot.spec.ts | the boot screen shows the game name | expected | 0.1 |
| phone | daily.spec.ts | the daily board is played once, submitted and ranked on the leaderboard | expected | 24.4 |
| desktop | daily.spec.ts | the daily board is played once, submitted and ranked on the leaderboard | expected | 8.0 |
| phone | daily.spec.ts | starting a classic game ends the daily attempt with the score so far | expected | 1.4 |
| desktop | daily.spec.ts | starting a classic game ends the daily attempt with the score so far | expected | 1.4 |
| phone | misc.spec.ts | the game stays fully playable with the network off | expected | 2.5 |
| desktop | misc.spec.ts | the game stays fully playable with the network off | expected | 2.5 |
| phone | misc.spec.ts | settings persist across a reload and change the game | expected | 4.7 |
| desktop | misc.spec.ts | settings persist across a reload and change the game | expected | 4.9 |
| phone | misc.spec.ts | how to play, stats and credits are reachable from home, the game and settings | expected | 4.9 |
| desktop | misc.spec.ts | how to play, stats and credits are reachable from home, the game and settings | expected | 4.9 |
| phone | misc.spec.ts | a new game over one in progress asks first; reset progress erases everything | expected | 3.2 |
| desktop | misc.spec.ts | a new game over one in progress asks first; reset progress erases everything | expected | 3.2 |
| phone | play.spec.ts | first launch: boot, the three onboarding steps, then home | expected | 3.4 |
| desktop | play.spec.ts | first launch: boot, the three onboarding steps, then home | expected | 3.3 |
| phone | play.spec.ts | a full seeded game is played to game over with real input | expected | 90.1 |
| desktop | play.spec.ts | a full seeded game is played to game over with real input | expected | 9.1 |
| phone | play.spec.ts | undo takes a move back and the same swipe brings the same tile | expected | 1.5 |
| desktop | play.spec.ts | undo takes a move back and the same swipe brings the same tile | expected | 1.3 |
| phone | play.spec.ts | a game in progress resumes after a reload | expected | 1.6 |
| desktop | play.spec.ts | a game in progress resumes after a reload | expected | 1.4 |
| phone | play.spec.ts | a swipe in each of the six directions is read from the pointer | expected | 0.9 |
| desktop | play.spec.ts | a swipe in each of the six directions is read from the pointer | expected | 0.8 |

## Screenshot index (same names in `phone/` and `desktop/`)

- Onboarding: `01-onboarding-1`, `02-onboarding-2`, `03-onboarding-3`; home: `04-home-new`, `16-home-continue`, `80-home-with-game`
- Game: `10-game-start`, `11-game-mid-play` (high-tier honeycomb), `12-queen-sheet`, `12b-game-after-queen`, `13-game-over`, `15-after-undo`, `14-stats`, `61-game-direction-pad-high-contrast` (six on-screen slide buttons, the six-direction mechanic), `63-game-colour-blind`, `50-offline-classic`
- Daily: `20-daily-before`, `21-daily-mid-play`, `22-daily-over`, `23-daily-leaderboard`, `24-daily-leaderboard-two-players`, `25-daily-give-up-confirm`, `51-offline-daily`
- Account (fake sign-in): `30-account-sheet`, `31-settings-signed-in`, `32-stats-from-cloud`, `33-account-delete-step-1`, `34-account-delete-step-2`, `35-stats-after-erase`
- Settings and info: `60-settings`, `62-settings-colour-blind`, `70-howto`, `71-howto-ladder`, `72-credits`, `73-stats-empty`, `74-game-menu`, `81-new-game-confirm`, `82-reset-confirm`
