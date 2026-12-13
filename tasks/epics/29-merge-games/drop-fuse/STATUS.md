# Epic 29 — Drop & Fuse

Status: G4 built, awaiting review (offline client plus sign-in, cloud save merge, daily leaderboard and account deletion, all hidden without `VITE_*` config)

Branch `feat/merge-games/drop-fuse`, PR stacked on the base. Registry id `drop_fuse`, bundle `app.w3dev.dropfuse`, dev port 4033.
Knowledge base: [`.agents/games/drop-fuse/README.md`](../../../../.agents/games/drop-fuse/README.md).

| Id | Milestone | Status |
|---|---|---|
| G1 | [Game design and headless core](G1-core-and-rules.md) | built, awaiting review |
| G2 | [Screens, board and input](G2-screens-and-board.md) | built, awaiting review |
| G3 | [Offline progression, save, daily board, settings, onboarding, audio and haptics](G3-offline-features.md) | not started |
| G4 | [Sign-in, cloud save, daily leaderboard and account deletion UI](G4-online-integration.md) | built, awaiting review |
| G5 | [Art generation, review and integration, brand](G5-art-and-brand.md) | not started |
| G6 | [Capacitor projects, legal copy, store listing, release readiness](G6-packaging-and-release.md) | not started |

Playwright web testing (phone 390x844 and desktop 1280x800, 11 specs per viewport, screenshots of every screen) is recorded in `.agents/resources/2026-12-13/merge-games/drop-fuse/G5/` (the run is labelled G5 in the workflow; the table above keeps the original milestone names).

Only edit this folder, `apps-games/drop-fuse`, `apps-games/drop-fuse-core` and `.agents/games/drop-fuse`.
