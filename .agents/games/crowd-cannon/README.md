# Glimmerhorn — knowledge base

A vertical lane-defence game: slide a brass horn-cannon along the bottom, blow a stream of glims up the field, push them through
light-gates that multiply them (or tax them), cancel the Murk coming down and topple each world's spire before the Murk reaches
your cannon.

Single source of truth for the game (brand name "Glimmerhorn", owner confirmed 2026-12-16; slug `crowd-cannon`, epic 32). The player-facing name
lives ONLY in `apps-games/crowd-cannon/src/brand.ts`. Keep this folder current: every decision or number change is updated here
in the same commit as the code. Evidence lives under `.agents/resources/2026-12-16/crowd-cannon/<milestone>/`.

| File | Use it to answer |
|---|---|
| [`product.md`](product.md) | Pitch, audience, pillars, what is original versus the genre leaders, the owner decisions, look and feel |
| [`game-design.md`](game-design.md) | The exact rules: arena, units, gates and their maths, enemies, collisions, cannon, charge meter, champions, tower, lose condition, tick rate, input log |
| [`economy.md`](economy.md) | Coins, gems, stars, upgrade curves, champion unlocks, base-building meta, daily rewards |
| [`content-plan.md`](content-plan.md) | The 60 levels in 4 worlds, the mechanic each introduces, difficulty curve, bosses, daily challenge rules |
| [`assets-index.md`](assets-index.md) | Art slots (size, format, transparency, status), generator order, code-drawn fallbacks |
| [`decisions-log.md`](decisions-log.md) | Dated owner and design decisions, the three candidate names and the pick |
| [`open-questions.md`](open-questions.md) | Unresolved items and follow-ups (Q1, the name confirmation, is resolved) |

## Quick facts

| | |
|---|---|
| Brand name / slug / `GAME_ID` | Glimmerhorn / `crowd-cannon` / `crowd-cannon` (name confirmed by the owner on 2026-12-16, Q1; a store and trademark search is still needed before store use) |
| Packages | app `@web-games/crowd-cannon` (`apps-games/crowd-cannon`), rules `@web-games/crowd-cannon-core` (`apps-games/crowd-cannon-core`), shared `@web-games/kit`, `@web-games/arcade-contract`, `@web-games/arcade-online` |
| Stack | TypeScript 5.9.3, Preact 11.0.1, Vite 8.3.4, Vitest 5.0.5, PixiJS 8.23.0 (arena only), kit UI for everything else |
| Platform | Web only (Cloudflare static deploy); no Capacitor projects in this epic |
| Simulation | Headless, deterministic, fixed step 60 Hz, integer / Q8 fixed point only; arena 1000 x 1800 units; the render is driven by sim state (interpolated), never the reverse |
| Content | 60 handcrafted levels in 4 worlds, 5 champions, 3 cannon skins, 4 cannon upgrade tracks, 8 base buildings, a daily challenge |
| Core contract | Implements `GameCore` from `@web-games/arcade-contract`; a move is a run of ticks of held input, so the move list is the per-tick input log and the server replays the run to verify the score |
| Online | Optional Firebase guest to Google or Apple, cloud save sync, daily-challenge leaderboard validated by replay (via `@web-games/arcade-online`); fully playable offline, online never blocks play |
| Monetization | None: no ads, no IAP, no analytics |
| Status | **Built, awaiting owner QA.** M1 design, M2 core, M3 renderer and screens, art, M4 backend registry, M5 sign-in, cloud save and leaderboard, M6 registry, Cloudflare, CI and docs (see D-M5-1 to D-M5-9, D-M6-1 to D-M6-6); see [`tasks/epics/32-crowd-cannon/STATUS.md`](../../../tasks/epics/32-crowd-cannon/STATUS.md) |
| Epic | [`tasks/epics/32-crowd-cannon`](../../../tasks/epics/32-crowd-cannon/STATUS.md) |
| Internal docs | [`docs-internal/gaming/crowd-cannon.md`](../../../docs-internal/gaming/crowd-cannon.md) (run, env vars, architecture, determinism, replay, art pipeline) |
