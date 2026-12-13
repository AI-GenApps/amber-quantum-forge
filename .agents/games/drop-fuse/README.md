# Drop & Fuse — knowledge base

A tap-to-drop merge game: drop tiles into five columns, let equal neighbours fuse, and chase chain reactions with a growing combo multiplier.

Single source of truth for the game (working name "Drop & Fuse", slug `drop-fuse`, epic 29). Keep it current: every
decision or number change is updated here in the same commit as the code. Evidence lives under
`.agents/resources/2026-12-13/merge-games/drop-fuse/<milestone>/`.

| File | Use it to answer |
|---|---|
| [`product.md`](product.md) | The pitch, the owner decisions, the exact rules, modes, controls, daily board |
| [`store-listing.md`](store-listing.md) | Store answer bank (three names, descriptions, keywords, category, rating, privacy labels) |
| [`assets-index.md`](assets-index.md) | Art slots, generation commands, code and evidence locations |
| [`art-bible.md`](art-bible.md) | Original art direction, palette and the strict review rubric for generated art |
| [`decisions-log.md`](decisions-log.md) | Dated owner and design decisions with rationale |
| [`open-questions.md`](open-questions.md) | Unresolved items and follow-ups |

## Quick facts

| | |
|---|---|
| Working name / slug / registry id | Drop & Fuse / `drop-fuse` / `drop_fuse` (name is final only after the owner approval gate) |
| Packages | app `@web-games/drop-fuse` (`apps-games/drop-fuse`), rules `@web-games/drop-fuse-core` (`apps-games/drop-fuse-core`), shared `@web-games/kit`, `@web-games/arcade-contract`, `@web-games/arcade-online` |
| Capacitor | appId `app.w3dev.dropfuse`, appName `Drop & Fuse`, webDir `dist`, portrait, dev port 4033 |
| Stack | TypeScript 5.9.3, Preact 11.0.1, Vite 8.3.4, Vitest 5.0.5, Capacitor 8.5.3; DOM, SVG and Canvas 2D; no game engine |
| Modes | Classic (endless), Daily Drop (seeded queue, leaderboard). |
| Controls | Tap a column or number keys 1 to 5; hold to preview the landing cell. |
| Core contract | Implements `GameCore` from `@web-games/arcade-contract`: seeded, pure, replayable; `GAME_ID = "drop-fuse"` |
| Online | Firebase guest, Apple and Google linking, cloud save sync, daily leaderboard (server replays the move list), account deletion; hidden without env config |
| Monetization | None: no ads, no IAP, no analytics |
| Status | G1 built (headless core); G2 built (offline client: screens, board, input, undo, save and resume, daily, stats, settings, a11y); G3 built (art); G4 built (online: sign-in, cloud save merge, daily leaderboard, account deletion); see [`tasks/epics/29-merge-games/drop-fuse/STATUS.md`](../../../tasks/epics/29-merge-games/drop-fuse/STATUS.md); G6 built (Capacitor iOS and Android projects, brand assets, store listing, release tests; local Simulator Debug build and unsigned Release archive succeed, nothing uploaded; evidence in `.agents/resources/2026-12-13/merge-games/drop-fuse/G6/`); Playwright web tests built (22 runs: 11 specs at 390x844 and 1280x800, screenshots of every screen in `.agents/resources/2026-12-13/merge-games/drop-fuse/G5/`) |
| Epic | [`tasks/epics/29-merge-games`](../../../tasks/epics/29-merge-games/STATUS.md) |

Sibling games in the epic:

- `tide-tiles`
- `hex-hive`
- `merge-trails`
- `element-forge`

Overview: `docs-internal/gaming/merge-games.md`.
