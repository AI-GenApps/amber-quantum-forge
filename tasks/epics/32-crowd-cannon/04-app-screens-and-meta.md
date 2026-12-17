---
epic: 32-crowd-cannon
task: 04-app-screens-and-meta
status: built (awaiting owner QA)
commit_scope: crowd-cannon
depends_on: [02-core, 03-renderer-and-input]
estimate: XL
owner: agent
---

# 04 — App screens, meta and save

## Goal

Build every non-arena screen on the shared kit and the offline progression: save with migrations, stars, coins and gems, upgrades, Lantern
Isle buildings, champions and skins, daily challenge, settings, onboarding and how to play, accessibility.

## Checklist

1. Screens: boot, onboarding and how to play, home, world and level select (60 levels, stars), pre-level, in-level HUD (charge ring, Swap, pause), results, Lantern Isle, upgrades, champions, skins, daily, settings, credits.
2. Save (kit save with versioned migrations), economy applied exactly as `economy.md`, local daily best and streak with an injected UTC clock.
3. Settings: sound, music, haptics, reduced motion, high contrast, colour-blind shapes; keyboard reachable menus; announcer.
4. Tests: every screen, the economy flows, daily streak, save migration.

## Files owned

`apps-games/crowd-cannon/src` (except `arena`, `input`, `art`), `apps-games/crowd-cannon/test`, `apps-games/crowd-cannon/e2e`, `.agents/games/crowd-cannon`, `.agents/resources/2026-12-16/crowd-cannon/04`.

## Acceptance Criteria

- [ ] The whole campaign and the daily are playable offline with no network.
- [ ] Coins, gems, upgrades, buildings, champions and stars match `economy.md` (a sync test fails otherwise).
- [ ] Phone and desktop screenshots of every screen are in the evidence folder.
- [ ] Typecheck, tests, Biome and build pass.

## Verification Commands

```
bun run --filter '@web-games/crowd-cannon' typecheck
bun run --filter '@web-games/crowd-cannon' test
bun run --filter '@web-games/crowd-cannon' build
cd apps-games/crowd-cannon && bunx playwright test
```

## Out of Scope

Generated art, online, release wiring.
