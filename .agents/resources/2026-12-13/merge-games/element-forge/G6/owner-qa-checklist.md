# Element Forge: owner QA checklist (G6, before the approval gate)

Built locally only. Nothing was uploaded; no App Store Connect record, Firebase app or Apple resource exists.
Evidence in this folder: `debug-build.txt`, `release-archive.txt`, `archive-contents.txt`, `cap-sync.txt`, `typecheck.txt`,
`unit-tests.txt`, `build.txt`, `check.txt`, `native-files.txt`.

## Decide

- [ ] Confirm the store name (Element Forge, Glimmerforge, Cinderglass; `.agents/games/element-forge/store-listing.md`). Search the App Store and Play for collisions first. Changing it: `src/brand.ts`, `capacitor.config.ts`, `ios/App/App/Info.plist`, Android `strings.xml`, `apps/web/app/arcade/games.ts`.
- [ ] Confirm the icon (`apps-games/element-forge/resources/icon.png`) and the splash (`splash.png`, `splash-dark.png`).
- [ ] Confirm the listing copy, 4+ age rating and the privacy labels (User ID and Gameplay Content only).

## Check on a simulator or phone (after the name is confirmed)

- [ ] Launch: splash, then home; portrait only; no white flash.
- [ ] Play a classic game: swipe in four directions, merge, undo (3), catalyst after 25 moves, result sheet, resume after a relaunch.
- [ ] Collection book fills as new materials are forged; settings toggles (sound, vibration, reduced motion, high contrast, colour-blind tiles) work.
- [ ] Airplane mode: everything plays, no online UI errors.
- [ ] With config (TestFlight mode only): guest sign-in, Apple and Google linking, cloud save on a second device, daily board and leaderboard, account deletion.

## Human steps in TestFlight mode (not done)

- [ ] Create the App Store Connect record for `app.w3dev.elementforge` (Q10).
- [ ] Register the Firebase iOS and Android apps, add `GoogleService-Info.plist` and `google-services.json`, replace the Info.plist URL scheme placeholder, enable Sign in with Apple on the App ID (Q11).
- [ ] Android signing and the Play record (Q12).
- [ ] Public host for `/arcade/element-forge/privacy` and `/arcade/element-forge/support`, support email (Q3).
