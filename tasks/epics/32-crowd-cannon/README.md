# Epic 32 — Crowd cannon (original web game, working name Glimmerhorn)

An original lane-defence web game in the "crowd cannon" genre: slide a cannon along the bottom of a vertical arena, stream units up
the field through gates that multiply or tax them, cancel the enemies coming down, call a champion when the charge meter fills, and
destroy the enemy tower before enemies reach the cannon. Inspired by the genre only; every name, art, level and rule is original
(never "Mob Control" or any other existing game).

Slug `crowd-cannon`, branch `feat/crowd-cannon`, working brand **Glimmerhorn**
(`apps-games/crowd-cannon/src/brand.ts`, confirmation is open question Q1). Web only, delivered as one PR against `main`, never merged by
the workflow.

Knowledge base: [`.agents/games/crowd-cannon/`](../../../.agents/games/crowd-cannon/README.md). Progress: [`STATUS.md`](STATUS.md).

## Tasks

| File | Task |
|---|---|
| [`01-design.md`](01-design.md) | Design, brand, knowledge base, epic docs, package scaffolds (M1) |
| [`02-core.md`](02-core.md) | Headless deterministic core: sim, gates, enemies, champions, levels, economy, arcade-contract core, replay, `verify:levels` |
| [`03-renderer-and-input.md`](03-renderer-and-input.md) | PixiJS arena renderer (pooled sprites, interpolation), drag and key input, input-log recorder, 60 fps budget |
| [`04-app-screens-and-meta.md`](04-app-screens-and-meta.md) | Preact screens on the kit: home, level select, results, upgrades, Lantern Isle, champions, daily, settings, save |
| [`05-art-and-audio.md`](05-art-and-audio.md) | Generated art (Codex, then agy, then MCP) with code-drawn fallbacks; synthesised audio |
| [`06-online.md`](06-online.md) | Arcade registry and backend, Firebase guest to Google or Apple, cloud save, daily leaderboard by replay |
| [`07-release.md`](07-release.md) | Registry and Cloudflare static deploy, legal pages, QA, performance check, PR |

## Parallelism

01 first. 02 next. After 02: 03 and 06 (backend half) can run in parallel (disjoint files); 04 needs 02 and 03; 05 can start after 01
(it touches only art files and `src/art`); 06 client half needs 04; 07 needs everything.
