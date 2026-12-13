# Epic 28 — Solitaire pack (full-fledged web game)

Three solitaire variants in one app on the shared web-games kit: **Klondike** (draw 1 and draw 3),
**Spider** (1, 2 and 4 suits) and **FreeCell**. Modelled on the Chess game (epics 25 to 27), which is the
"full-fledged" reference: save with migrations, daily deals and streaks, stars and unlocks, audio and
haptics, onboarding and how-to, accessibility, art slots with code-drawn fallbacks, Firebase guest plus
Apple and Google linking, API JWT exchange, account deletion, legal pages and a store listing.

Slug `solitaire`, branch `feat/web-solitaire`, appId `app.w3dev.solitaire`, working brand Hearthfold
(`apps-games/solitaire/src/brand.ts`, confirmation is open question Q1).

Knowledge base: [`.agents/games/solitaire/`](../../../.agents/games/solitaire/README.md). Progress:
[`STATUS.md`](STATUS.md).

## Milestones

| File | Milestone |
|---|---|
| [`M1-scaffold-and-plan.md`](M1-scaffold-and-plan.md) | Scaffold packages, registry, CI, epic plan, knowledge base, brand and art direction |
| [`M2-core-rules-and-solver.md`](M2-core-rules-and-solver.md) | Headless rules for the three variants, deals, solver, hints, scoring, daily generator |
| [`M3-offline-game-app.md`](M3-offline-game-app.md) | The offline app: save, stats, progression, daily, screens, SVG cards, settings, onboarding, audio, haptics, accessibility |
| [`M4-backend.md`](M4-backend.md) | API routes, additive database migration, sync, leaderboard, account deletion (parallel with M3) |
| [`M5-online-client.md`](M5-online-client.md) | Firebase guest and linking, JWT exchange, cloud sync, leaderboard and deletion UI |
| [`M6-capacitor-and-release.md`](M6-capacitor-and-release.md) | Capacitor Android and iOS projects, icons, store copy, legal pages, release readiness |
| [`Art-generated-art.md`](Art-generated-art.md) | Generated art slots, review and integration with code-drawn fallbacks |

## Parallelism

M2 first. After M2: M3 and M4 run in parallel (disjoint files), Art can start after M1. M5 needs M3 and M4.
M6 needs M3 and M5. Only M1 touches `bun.lock`, `knip.json`, `scripts/games` and the CI workflow (backend
path filters are added by M4, see its file).
