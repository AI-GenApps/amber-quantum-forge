# Merge Trails — knowledge base

A puzzle campaign of sliding merges: forty handcrafted levels with ice that cracks, stones that never move and locks that need the right key tile.

Single source of truth for the game (working name "Merge Trails", slug `merge-trails`, epic 29). Keep it current: every
decision or number change is updated here in the same commit as the code. Evidence lives under
`.agents/resources/2026-12-13/merge-games/merge-trails/<milestone>/`.

| File | Use it to answer |
|---|---|
| [`product.md`](product.md) | The pitch, the owner decisions, the exact rules, modes, controls, daily board |
| [`store-listing.md`](store-listing.md) | Store answer-bank skeleton (names, descriptions, category, privacy) |
| [`assets-index.md`](assets-index.md) | Art slots, generation commands, code and evidence locations |
| [`decisions-log.md`](decisions-log.md) | Dated owner and design decisions with rationale |
| [`open-questions.md`](open-questions.md) | Unresolved items and follow-ups |

## Quick facts

| | |
|---|---|
| Working name / slug / registry id | Merge Trails / `merge-trails` / `merge_trails` (name is final only after the owner approval gate) |
| Packages | app `@web-games/merge-trails` (`apps-games/merge-trails`), rules `@web-games/merge-trails-core` (`apps-games/merge-trails-core`), shared `@web-games/kit`, `@web-games/arcade-contract`, `@web-games/arcade-online` |
| Capacitor | appId `app.w3dev.mergetrails`, appName `Merge Trails`, webDir `dist`, portrait, dev port 4034 |
| Stack | TypeScript 5.9.3, Preact 11.0.1, Vite 8.3.4, Vitest 5.0.5, Capacitor 8.5.3; DOM, SVG and Canvas 2D; no game engine |
| Modes | Campaign (40 levels), Endless, Daily Trail (seeded board, leaderboard). |
| Controls | Swipe or arrow keys or WASD; undo and restart on levels (not in daily). |
| Core contract | Implements `GameCore` from `@web-games/arcade-contract`: seeded, pure, replayable; `GAME_ID = "merge-trails"` |
| Online | Firebase guest, Apple and Google linking, cloud save sync, daily leaderboard (server replays the move list), account deletion; hidden without env config |
| Monetization | None: no ads, no IAP, no analytics |
| Status | G1 done (headless core, 40 levels with proven solutions); G2 done (full offline client: board, input, all screens, save and resume, daily, settings, accessibility; online account entry hidden until G4); see [`tasks/epics/29-merge-games/merge-trails/STATUS.md`](../../../tasks/epics/29-merge-games/merge-trails/STATUS.md) |
| Epic | [`tasks/epics/29-merge-games`](../../../tasks/epics/29-merge-games/STATUS.md) |

Sibling games in the epic:

- `tide-tiles`
- `hex-hive`
- `drop-fuse`
- `element-forge`

Overview: `docs-internal/gaming/merge-games.md`.
