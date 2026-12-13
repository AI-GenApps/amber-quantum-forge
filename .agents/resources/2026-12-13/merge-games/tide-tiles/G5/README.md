# Tide Tiles G5 evidence (Playwright on phone and desktop)

- `playwright-run.log`: the full run, 30 passed (15 tests on `phone-390x844`, the same 15 on `desktop-1280x800`), 1.8 minutes.
- Command: `cd apps-games/tide-tiles && bunx playwright test` (starts the arcade dev server on 4131 and Vite on 4031 itself; see `apps-games/tide-tiles/e2e/README.md`).
- `phone-390x844/` and `desktop-1280x800/`: 29 screenshots each, one per screen state, same file names in both.

| Screenshot | Screen |
|---|---|
| `00-onboarding-1-swipe`, `-2-merge`, `-3-tide` | first-launch tour |
| `02-home` | home |
| `03-game-start`, `04-game-mid-play` | a new run, a few swipes in |
| `04b-tide-one-row`, `04c-tide-two-rows` | the mechanic: water rising, frozen (hatched) tiles under it, tide meter |
| `04d-game-menu` | paused menu |
| `05-game-over` | game over sheet |
| `06-daily-before`, `06b-daily-playing`, `06c-daily-result`, `06d-daily-leaderboard`, `06e-daily-leaderboard-two-players` | daily board and leaderboard |
| `07-stats`, `07b-stats-after-sync` | statistics (own run, and after a cloud save from another device) |
| `08-settings-default`, `08-settings-changed` | settings |
| `09-how-to-top`, `09-how-to-bottom` | how to play |
| `10-credits` | credits |
| `11-account-sheet`, `11-settings-account-row` | account sheet and the settings account row |
| `12-account-delete-step-1`, `-step-2` | delete account flow |
| `13-offline-game`, `13-offline-settings`, `13-offline-daily` | offline: game, "Offline, will retry" chip, leaderboard needing a connection |

Every screenshot is taken after `expectNoSideScroll` passed (no element scrolled sideways, no page or outlet wider than the window).
