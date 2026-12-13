# Epic 29 — Drop & Fuse

Status: G6 built, awaiting owner approval (Capacitor iOS and Android projects, brand assets, store listing and release tests; local Simulator Debug build and unsigned Release archive succeed; nothing uploaded, no Apple or Firebase resource created). Earlier: G4 built (sign-in, cloud save merge, daily leaderboard and account deletion, hidden without `VITE_*` config)

Branch `feat/merge-games/drop-fuse`, PR stacked on the base. Registry id `drop_fuse`, bundle `app.w3dev.dropfuse`, dev port 4033.
Knowledge base: [`.agents/games/drop-fuse/README.md`](../../../../.agents/games/drop-fuse/README.md).

| Id | Milestone | Status |
|---|---|---|
| G1 | [Game design and headless core](G1-core-and-rules.md) | built, awaiting review |
| G2 | [Screens, board and input](G2-screens-and-board.md) | built, awaiting review |
| G3 | [Offline progression, save, daily board, settings, onboarding, audio and haptics](G3-offline-features.md) | not started |
| G4 | [Sign-in, cloud save, daily leaderboard and account deletion UI](G4-online-integration.md) | built, awaiting review |
| G5 | [Art generation, review and integration, brand](G5-art-and-brand.md) | not started |
| G6 | [Capacitor projects, legal copy, store listing, release readiness](G6-packaging-and-release.md) | built, awaiting owner approval |

Playwright web testing (phone 390x844 and desktop 1280x800, 11 specs per viewport, screenshots of every screen) is recorded in `.agents/resources/2026-12-13/merge-games/drop-fuse/G5/` (the run is labelled G5 in the workflow; the table above keeps the original milestone names).

Only edit this folder, `apps-games/drop-fuse`, `apps-games/drop-fuse-core` and `.agents/games/drop-fuse`.

## G6 result (2026-12-13)

- Projects: `apps-games/drop-fuse/ios` (XcodeGen `ios/App/project.yml`, bundle `app.w3dev.dropfuse`, team `54GU9HH6YU`, automatic signing, 1.0.0 (1), portrait, Sign in with Apple entitlement, Google URL scheme placeholder, gitignored `GoogleService-Info.plist` with a committed template) and `apps-games/drop-fuse/android` (applicationId `app.w3dev.dropfuse`, 1.0.0, code 1, portrait). `bun run cap:sync` succeeds.
- Brand: icon, adaptive icon and splash (light and dark) generated from the accepted art with `bun run brand:assets`.
- Builds (local only): Simulator Debug build and unsigned Release archive both succeeded; trimmed logs in `.agents/resources/2026-12-13/merge-games/drop-fuse/G6/`.
- Store copy: `.agents/games/drop-fuse/store-listing.md` complete (three names, subtitle, descriptions, keywords, category, rating and privacy answers); `apps-games/drop-fuse/test/release/storeListing.test.ts` guards it.
- Owner actions before TestFlight mode: confirm the store name, create the App Store Connect record for `app.w3dev.dropfuse` and the Firebase apps (`.agents/games/drop-fuse/open-questions.md` Q20 to Q22).
