# Element Forge — knowledge base

A sliding-merge game where tiles are materials, not numbers: pebbles become sand, sand becomes glass, glass becomes lenses and prisms, and a collection book remembers every element you discover.

Single source of truth for the game (working name "Element Forge", slug `element-forge`, epic 29). Keep it current: every
decision or number change is updated here in the same commit as the code. Evidence lives under
`.agents/resources/2026-12-13/merge-games/element-forge/<milestone>/`.

| File | Use it to answer |
|---|---|
| [`product.md`](product.md) | The pitch, the owner decisions, the exact rules, modes, controls, daily board |
| [`store-listing.md`](store-listing.md) | Final store answer bank (names, copy, category, age rating, privacy labels, URLs), tested |
| [`assets-index.md`](assets-index.md) | Art slots, generator and round per slot, code and evidence locations |
| [`art-bible.md`](art-bible.md) | Art direction, palette and the strict review rubric |
| [`decisions-log.md`](decisions-log.md) | Dated owner and design decisions with rationale |
| [`open-questions.md`](open-questions.md) | Unresolved items and follow-ups |

## Quick facts

| | |
|---|---|
| Working name / slug / registry id | Element Forge / `element-forge` / `element_forge` (name is final only after the owner approval gate) |
| Packages | app `@web-games/element-forge` (`apps-games/element-forge`), rules `@web-games/element-forge-core` (`apps-games/element-forge-core`), shared `@web-games/kit`, `@web-games/arcade-contract`, `@web-games/arcade-online` |
| Capacitor | appId `app.w3dev.elementforge`, appName `Element Forge`, webDir `dist`, portrait, dev port 4035 |
| Stack | TypeScript 5.9.3, Preact 11.0.1, Vite 8.3.4, Vitest 5.0.5, Capacitor 8.5.3; DOM, SVG and Canvas 2D; no game engine |
| Modes | Classic forge (endless), Daily Forge (seeded board, leaderboard), Collection book. |
| Controls | Swipe or arrow keys or WASD; Z or U undoes (classic). |
| Core contract | Implements `GameCore` from `@web-games/arcade-contract`: seeded, pure, replayable; `GAME_ID = "element-forge"` |
| Online | Firebase guest, Apple and Google linking, cloud save sync, daily leaderboard (server replays the move list), account deletion; hidden without env config |
| Monetization | None: no ads, no IAP, no analytics |
| Status | Milestone G6 done (iOS and Android Capacitor projects, brand assets, store listing, release tests; built, awaiting owner approval, nothing uploaded); G5 done (web QA); G4 done (online wiring, pending review); G2 done: full offline client (home, classic and daily game, collection book, statistics, settings, how to play, credits, onboarding, save and resume, undo, reduced motion, high contrast, colour-blind tiles); G4 added the online client (account sheet in settings, cloud save sync, daily submit and leaderboard, hidden without `VITE_*` config); see [`tasks/epics/29-merge-games/element-forge/STATUS.md`](../../../tasks/epics/29-merge-games/element-forge/STATUS.md) |
| Epic | [`tasks/epics/29-merge-games`](../../../tasks/epics/29-merge-games/STATUS.md) |

Sibling games in the epic:

- `tide-tiles`
- `hex-hive`
- `drop-fuse`
- `merge-trails`

Overview: `docs-internal/gaming/merge-games.md`.
