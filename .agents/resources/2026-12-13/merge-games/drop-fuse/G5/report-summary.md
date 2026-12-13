# Drop & Fuse G5: Playwright summary

Command: `cd apps-games/drop-fuse && bunx playwright test` (Vite on 4033, arcade dev server on 4133 with fake auth, chromium, 1 worker).

Result: 22 passed, 0 failed, 0 flaky, 0 skipped; wall time 66.5s.

| Project | Spec | Test | Status | Time |
|---|---|---|---|---|
| phone-390x844 | account.spec.ts | sign in, save to the cloud, and find the progress on a second device | expected | 3.3s |
| desktop-1280x800 | account.spec.ts | sign in, save to the cloud, and find the progress on a second device | expected | 3.2s |
| phone-390x844 | account.spec.ts | deleting the account removes the cloud copy, and can erase this device too | expected | 3.9s |
| desktop-1280x800 | account.spec.ts | deleting the account removes the cloud copy, and can erase this device too | expected | 3.4s |
| phone-390x844 | daily.spec.ts | the daily board plays once, submits, and shows up on the leaderboard | expected | 4.4s |
| desktop-1280x800 | daily.spec.ts | the daily board plays once, submits, and shows up on the leaderboard | expected | 4.2s |
| phone-390x844 | daily.spec.ts | a finished daily stays finished after a reload | expected | 1.0s |
| desktop-1280x800 | daily.spec.ts | a finished daily stays finished after a reload | expected | 0.8s |
| phone-390x844 | offline.spec.ts | with the network off, classic and the daily board are fully playable | expected | 3.0s |
| desktop-1280x800 | offline.spec.ts | with the network off, classic and the daily board are fully playable | expected | 2.9s |
| phone-390x844 | pages.spec.ts | statistics, how to play and credits are reachable from home and from the game | expected | 3.8s |
| desktop-1280x800 | pages.spec.ts | statistics, how to play and credits are reachable from home and from the game | expected | 3.7s |
| phone-390x844 | play.spec.ts | first launch tour, then a full seeded game to game over | expected | 7.8s |
| desktop-1280x800 | play.spec.ts | first launch tour, then a full seeded game to game over | expected | 7.1s |
| phone-390x844 | progress.spec.ts | undo takes the last drop back, once per move, three times per game | expected | 1.3s |
| desktop-1280x800 | progress.spec.ts | undo takes the last drop back, once per move, three times per game | expected | 1.0s |
| phone-390x844 | progress.spec.ts | reloading brings back the same board, score and moves | expected | 1.6s |
| desktop-1280x800 | progress.spec.ts | reloading brings back the same board, score and moves | expected | 1.4s |
| phone-390x844 | settings.spec.ts | settings persist across a reload and change the look | expected | 2.4s |
| desktop-1280x800 | settings.spec.ts | settings persist across a reload and change the look | expected | 2.4s |
| phone-390x844 | settings.spec.ts | reset progress asks first and leaves settings alone | expected | 0.9s |
| desktop-1280x800 | settings.spec.ts | reset progress asks first and leaves settings alone | expected | 0.8s |

Screenshots: `390/` (phone, 390x844 at 2x) and `1280/` (desktop, 1280x800), 30 each, named in play order.
Every screenshot was taken after a layout check (no text outside the viewport, no sideways scroll, no clipped text) passed.
