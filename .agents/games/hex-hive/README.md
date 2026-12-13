# Hex Hive — knowledge base

A swipe-merge game on a honeycomb: nineteen hexagonal cells, six slide directions, and a hive of tiles that grows from bee-sized to queen-sized.

Single source of truth for the game (working name "Hex Hive", slug `hex-hive`, epic 29). Keep it current: every
decision or number change is updated here in the same commit as the code. Evidence lives under
`.agents/resources/2026-12-13/merge-games/hex-hive/<milestone>/`.

| File | Use it to answer |
|---|---|
| [`product.md`](product.md) | The pitch, the owner decisions, the exact rules, modes, controls, daily board |
| [`store-listing.md`](store-listing.md) | Final store answer bank (name candidates, descriptions, keywords, category, age rating, privacy labels, URLs) |
| [`assets-index.md`](assets-index.md) | Art slots with generator, round and status, conversion scripts, evidence locations |
| [`art-bible.md`](art-bible.md) | Original art direction: palette, tile shape, lighting, strict review rubric |
| [`decisions-log.md`](decisions-log.md) | Dated owner and design decisions with rationale |
| [`open-questions.md`](open-questions.md) | Unresolved items and follow-ups |

## Quick facts

| | |
|---|---|
| Working name / slug / registry id | Hex Hive / `hex-hive` / `hex_hive` (name is final only after the owner approval gate) |
| Packages | app `@web-games/hex-hive` (`apps-games/hex-hive`), rules `@web-games/hex-hive-core` (`apps-games/hex-hive-core`), shared `@web-games/kit`, `@web-games/arcade-contract`, `@web-games/arcade-online` |
| Capacitor | appId `app.w3dev.hexhive`, appName `Hex Hive`, webDir `dist`, portrait, dev port 4032 |
| Stack | TypeScript 5.9.3, Preact 11.0.1, Vite 8.3.4, Vitest 5.0.5, Capacitor 8.5.3; DOM, SVG and Canvas 2D; no game engine |
| Modes | Classic hive (endless), Daily Hive (seeded board, leaderboard). |
| Controls | Swipe (60-degree sectors), keys Q W E A S D. |
| Core contract | Implements `GameCore` from `@web-games/arcade-contract`: seeded, pure, replayable; `GAME_ID = "hex-hive"` |
| Online | Firebase guest, Apple and Google linking, cloud save sync (`src/online/merge.ts`), daily leaderboard (server replays the move list), account deletion; wired in G4, exercised end to end by the Playwright suite in G5 against the in-memory arcade dev server (fake sign-in), hidden without env config (`apps-games/hex-hive/.env.example`) |
| Monetization | None: no ads, no IAP, no analytics |
| Status | G1 core done; G2 offline client built (all screens, animated board, save/resume, daily, settings, a11y); G4 online integration wired (sign-in, cloud sync, daily submit, leaderboard, account deletion); Playwright web tests (30 tests, phone 390x844 and desktop 1280x800) with screenshots of every screen, evidence in `.agents/resources/2026-12-13/merge-games/hex-hive/G5/`; G6 packaging built (iOS and Android Capacitor projects, brand assets, store copy, release tests; local builds only, nothing uploaded, awaiting owner approval); see [`tasks/epics/29-merge-games/hex-hive/STATUS.md`](../../../tasks/epics/29-merge-games/hex-hive/STATUS.md) |
| Art | Generated with Codex (all eight plan slots accepted, original honey-glass hexagon direction, [`art-bible.md`](art-bible.md)); code-drawn fallbacks remain |
| Epic | [`tasks/epics/29-merge-games`](../../../tasks/epics/29-merge-games/STATUS.md) |

Sibling games in the epic:

- `tide-tiles`
- `drop-fuse`
- `merge-trails`
- `element-forge`

Overview: `docs-internal/gaming/merge-games.md`.
