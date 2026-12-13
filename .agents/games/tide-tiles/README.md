# Tide Tiles — knowledge base

A 4x4 swipe-to-slide merge game where the sea fights back: every few swipes the tide rises and freezes the bottom of the board until you merge your way out.

Single source of truth for the game (working name "Tide Tiles", slug `tide-tiles`, epic 29). Keep it current: every
decision or number change is updated here in the same commit as the code. Evidence lives under
`.agents/resources/2026-12-13/merge-games/tide-tiles/<milestone>/`.

| File | Use it to answer |
|---|---|
| [`product.md`](product.md) | The pitch, the owner decisions, the exact rules, modes, controls, daily board |
| [`store-listing.md`](store-listing.md) | Store answer bank: name candidates, descriptions, category, age rating, privacy labels, URLs |
| [`assets-index.md`](assets-index.md) | Art slots, generation commands, code and evidence locations |
| [`decisions-log.md`](decisions-log.md) | Dated owner and design decisions with rationale |
| [`open-questions.md`](open-questions.md) | Unresolved items and follow-ups |

## Quick facts

| | |
|---|---|
| Working name / slug / registry id | Tide Tiles / `tide-tiles` / `tide_tiles` (name is final only after the owner approval gate) |
| Packages | app `@web-games/tide-tiles` (`apps-games/tide-tiles`), rules `@web-games/tide-tiles-core` (`apps-games/tide-tiles-core`), shared `@web-games/kit`, `@web-games/arcade-contract`, `@web-games/arcade-online` |
| Capacitor | appId `app.w3dev.tidetiles`, appName `Tide Tiles`, webDir `dist`, portrait, dev port 4031; iOS 1.0.0 (1) team `54GU9HH6YU` iPhone only, project from `ios/App/project.yml`; Android 1.0.0 (1) |
| Stack | TypeScript 5.9.3, Preact 11.0.1, Vite 8.3.4, Vitest 5.0.5, Capacitor 8.5.3; DOM, SVG and Canvas 2D; no game engine |
| Modes | Classic run (endless), Daily Tide (seeded board, leaderboard). |
| Controls | Swipe, arrow keys or WASD; undo (button, Ctrl or Cmd Z, or U) takes back one swipe, 3 per classic run, none on the daily board. |
| Core contract | Implements `GameCore` from `@web-games/arcade-contract`: seeded, pure, replayable; `GAME_ID = "tide-tiles"` |
| Online | Firebase guest, Apple and Google linking, cloud save sync, daily leaderboard (server replays the move list), account deletion; hidden without env config |
| Monetization | None: no ads, no IAP, no analytics |
| Status | Milestone G1 done (headless core). Milestone G2 built (playable offline app: board, animations, screens, input, save and resume, daily board, stats, settings, a11y; awaiting review). Art (workflow milestone G3, task G5) is generated and integrated: all slots accepted from Codex, see [`assets-index.md`](assets-index.md); awaiting review. Online (G4) is built: Account entry in Settings (Apple/Google sign-in, sign out, delete account), cloud save sync with a game-specific merge, daily result submission and the leaderboard on the Daily screen, all hidden without `VITE_*` config (decisions D45 to D53; awaiting review). Browser tests (workflow milestone G5) are built: a Playwright suite of 30 tests on a phone and a desktop viewport with screenshots of every screen (decisions D54 to D58; awaiting review). Release packaging (G6) is built: iOS (XcodeGen) and Android Capacitor projects, icons and splash from the accepted art, store listing answer bank, release tests, local simulator build and unsigned archive both succeed, nothing uploaded (decisions D59 to D68; awaiting owner approval); see [`tasks/epics/29-merge-games/tide-tiles/STATUS.md`](../../../tasks/epics/29-merge-games/tide-tiles/STATUS.md) |
| Epic | [`tasks/epics/29-merge-games`](../../../tasks/epics/29-merge-games/STATUS.md) |

Sibling games in the epic:

- `hex-hive`
- `drop-fuse`
- `merge-trails`
- `element-forge`

Overview: `docs-internal/gaming/merge-games.md`.
