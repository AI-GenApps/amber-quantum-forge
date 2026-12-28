# Two Player Games · Five-theme redesign

Epic 41 · Baseline df1c8d5e · Staging previews only

[Interactive concepts](/home/ashutosh/Designs/Thumbfoolery/five-directions.html) · [Original brief](/home/ashutosh/Designs/Thumbfoolery/implementation-plan.md) · [Inventory](inventory.csv)

## Product decision

Make Pop the default for new installs and existing installations with no valid preference. Offer Pop, Rush, Club, Puff and Byte to everyone. Use the same theme across the whole app on each device. A shared screen has one theme. Separate phones can choose independently. Keep the existing app name, game names, saved data, room protocol and production URL. A rename is a separate decision.

Success means 104 games with five intentional art treatments each, 520 distinct game covers and 520 playable visual treatments. Count the live catalog again before implementation. New games increase the denominator by five. The concepts illustrate directions. Final artwork still needs to be produced and reviewed.

**Recommended release policy.** Keep the current public appearance until all five themes cover the full catalog. Deploy each review milestone behind a preview switch so physical devices can try it. Pop becomes the public default at cutover. This avoids a half-themed catalog and makes every release reversible.

## Ownership and boundaries

| Area | Owns | Must preserve |
| --- | --- | --- |
| App settings | Persisted theme ID, preview and cancel | Sound, haptics, motion, FPS, scores and favourites |
| Theme provider | Active theme, fonts, CSS variables, asset readiness | Stable mounted game and room services |
| Shared UI | Navigation, dialogs, player identity, feedback | Familiar actions, accessibility and consistent seat identity |
| Art libraries | Reusable dice, cards, tokens, surfaces, particles | Overrides at the game level |
| Each game | Five art packages, covers, custom assets, fixtures | Rules, hit areas, board geometry, input and timing |
| Verification | Coverage, baselines, reports and approval state | Reproducible evidence without personal data |

Use the Two Player Games app in the existing Bun workspace. Keep game rules in two-player-core. Keep the theme provider specific to this app so unrelated games using web-kit retain their existing defaults. Coordinate catalog and room UI changes with Epic 39. Private games must use approved seat projections. Do not change their authority, eligibility or multiplayer release flags.


## Delivery checkpoints

Epic 40 shipped the public turn games. Shared rooms now include 24 games. Keep the original art batches for traceability and verify each against current online eligibility. Human review is required before bulk production.

- [01 · Inventory the real catalog](01.md) · in progress
- [02 · Approve five design guides](02.md) · in progress
- [03 · Implement theme selection and persistence](03.md) · in progress
- [04 · Define game artwork contracts](04.md) · in progress
- [05 · Build the skill, validator and coverage report early](05.md) · in progress
- [06 · Redesign the entire shared experience](06.md) · in progress
- [07 · Pilot seven games across five themes](07.md) · in progress
- [08 · Complete the catalog in reviewable batches](08.md) · in progress
- [09 · Testing and production gates](09.md) · in progress
- [10 · Deployment and rollback](10.md) · in progress

## Web rollout

The owner requested production deployment of the complete catalog. Enable Pop by default and all five choices in Settings. Load artwork indexes one theme at a time to preserve the cold game launch budget. Keep the unthemed pilot isolation check and verify all five settings choices against the actual production build. Physical device and individual artwork reviews remain unrecorded.

Production verification includes the 104-game multiplayer catalog and passkeys. DUO_ALL_PAIRS=1 exercises all 89 Quick pair games in batches of at most 18 per shared room to respect signalling limits. Board visibility checks allow the same 12 seconds for dynamically loaded public and private games.
