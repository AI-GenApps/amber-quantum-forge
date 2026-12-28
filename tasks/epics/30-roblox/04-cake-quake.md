---
epic: 30-roblox
task: 04-cake-quake
status: completed
commit_scope: roblox
depends_on: []
estimate: XL
owner: agent
---

# Wobblecake! Roblox: endless social stacking

## Goal

Expand the Wobblecake! slice into an endless tower run with data-driven flavor themes, visible same-server rival towers, durable progression, and a responsive phone layout.

## Scope and constraints

- Keep all game changes under apps-roblox/cake-quake and this task file. Do not change the shared epic STATUS file.
- Keep scores, rewards, unlocks and progression server-owned through the shared Roblox progression service and Roblox DataStores.
- Use Roblox DataStore and OrderedDataStore only; persist daily claims and deduplicated purchase receipts through the shared progression store.
- Keep rival tower snapshots in the current server only and bounded for 50 players. Do not add cross-server ghosts or external services.
- Keep Roblox Chat and PlayerList enabled and use the platform chat experience.
- Do not publish or edit a live Roblox experience. Document that private servers can only be enabled after the experience is public.

## Implementation checklist

- [x] Keep stacking after each eight-layer crown; track cumulative run score and saved best beyond eight while rendering no more than twelve layers.
- [x] Move cake and stage colors into a data-driven theme catalog with free and purchasable themes.
- [x] Add bounded same-server rival tower snapshots and render up to five competing stacks.
- [x] Award coins and record best stack only from server-validated outcomes; use stable idempotency keys.
- [x] Integrate saved profile data, once-per-day claims, a receipt-idempotent 500-coin developer product, and the 2× earnings pass.
- [x] Enable Chat and PlayerList, improve phone layout and action text, and wire action, success and miss audio cues.
- [x] Update the proposed Roblox listing description and release notes, including saved progression and private-server constraints.
- [x] Add deterministic tests for theme selection, endless round progression, rival snapshot limits and request throttles.
- [x] Run package tests and build checks.

## Proposed listing description

Stack cakes without a finish line. Every eight successful layers earns a crown and coins, then the tower keeps climbing until one miss topples it. Choose a bakery theme, beat your saved best, and race up to five live rival towers in your current server. Touch, click, Space, or controller A to drop. Best stack, coins and theme unlocks are saved to this Roblox experience; rivals are server-local.

## Verification

`bun run check` passes from `apps-roblox/cake-quake`: 23 tests, 171 assertions, roblox-ts compilation, and Rojo build. Parent-verified iPhone Studio evidence: the run reached 13 layers, retained 12 rendered layers, showed score 13 and 24 coins, and the music toggle worked.

## Release gates

- Product and pass IDs remain `0` placeholders; configure them before enabling purchases.
- Enable and verify live DataStore and OrderedDataStore access; test daily claim limits, duplicate receipt delivery, and 2× pass earnings in a published test server.
- Complete Roblox content, eligibility, moderation, and publication reviews.
- Roblox requires an experience to be public before private servers can be enabled; enable private servers only after public release.
