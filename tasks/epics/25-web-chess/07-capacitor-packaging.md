---
epic: 25-web-chess
task: 07-capacitor-packaging
status: in-progress
commit_scope: chess
depends_on: [04, 05, 06]
estimate: M
owner: agent
---

# Capacitor Android/iOS projects, icons and splash

## Goal

Generate the Capacitor 8 `android` and `ios` platform projects for Chess with the launcher icon and
splash screen made from the accepted `icon` (or a code-drawn fallback), portrait only, app id
`app.w3dev.chess`, name "Chess", and the web build synced into both projects. Nothing is built with
Gradle or Xcode, no JDK is installed, no simulator or device is touched. Tests read the generated files
and prove the configuration.

## Context / Decisions

- Follow the `lantern-loops` and `city-drive` pattern (`apps-games/<game>/{android,ios,resources}`):
  platform projects committed inside the app folder, brand sources in `resources/`; `capacitor.config.ts`
  already has `appId: "app.w3dev.chess"`, `appName: "Chess"`, `webDir: "dist"` and no `server.url` (a
  test from task 00 keeps this).
- Dependencies are already declared (`@capacitor/android`, `@capacitor/ios`, `@capacitor/cli`,
  `@capacitor/assets`, `sharp`); add or change none. Add only the package scripts `brand:sources` and
  `brand:assets` (as in `lantern-loops`) if missing. Use `bunx cap` and `bunx capacitor-assets` from the
  app directory.
- Capacitor 8 uses Swift Package Manager for iOS (`ios/App/CapApp-SPM`); do not run CocoaPods. Android
  needs no JDK for `cap add` and `cap sync`; do not run `./gradlew`.
- Brand sources: `resources/icon.png` (1024x1024, opaque; the accepted `icon` master or the fallback),
  `icon-foreground.png` and `icon-background.png` (Android adaptive, foreground on a 66% safe zone,
  background flat walnut `#2A1B12`), `splash.png` and `splash-dark.png` (2732x2732: walnut field with the
  knight mark centred inside the safe 1200 px square). If `icon` was rejected or skipped, render the
  fallback mark (SVG knight on a walnut and emerald badge, the same drawing as the in-app placeholder)
  with sharp via `scripts/render-brand-sources.ts`; record which path was used.
- Orientation: Android `android:screenOrientation="portrait"` on the main activity; iOS
  `UISupportedInterfaceOrientations` (and the iPad variant) portrait only; the kit lifecycle lock stays as
  a second layer.
- Permissions: keep Capacitor's default Android manifest unchanged.
- Root `.gitignore` is outside the scope fence: rely on the `.gitignore` files `cap add` writes inside
  `android/` and `ios/`. Keep generated web copies (`android/app/src/main/assets/public`,
  `ios/App/App/public`) out of the commit; if a root change is truly needed, stop and report blocked
  naming the change.
- `biome.json` already excludes `apps-games/**/android` and `apps-games/**/ios`; confirm
  `bunx biome check` stays green after the sync. Platform folders stay far below 5 MB (excluding web assets).

## Implementation Checklist

- [x] `bun run --filter '@web-games/chess' build`, then from `apps-games/chess` run `bunx cap add android` and `bunx cap add ios`; keep the generated project files.
- [x] `scripts/render-brand-sources.ts` (re-runnable, listed in `tsconfig.json` include): writes `resources/*.png` from the accepted art master or the code-drawn fallback.
- [x] `bunx capacitor-assets generate --android --ios` (icons, adaptive icons, splash light and dark); keep `resources/` as the single source.
- [x] Set orientation in `AndroidManifest.xml` and `Info.plist`; set display name "Chess", ids `app.w3dev.chess`, version name `0.1.0` / code 1 (Android) and marketing version 0.1.0 / build 1 (iOS); status bar style and launch background to walnut `#2A1B12`.
- [x] `bunx cap sync`; save the command output under `.agents/resources/2026-12-10/web-games/chess/07/cap-sync.log` (strip absolute home paths).
- [x] Tests (below) and an evidence README listing commands, versions of `@capacitor/cli` and `@capacitor/assets`, which icon path was used, file counts, and the statement that no Gradle, Xcode, JDK, simulator or device command was run.
- [x] Update `assets-index.md` (icon and splash status) and `decisions-log.md` if anything deviates.

## Files Touched

- `apps-games/chess/{android,ios,resources}/**`, `scripts/render-brand-sources.ts`, `tsconfig.json`, `package.json` (scripts only)
- `apps-games/chess/test/capacitor/*.test.ts`
- `.agents/resources/2026-12-10/web-games/chess/07/**`
- `.agents/games/chess/{assets-index,decisions-log,open-questions}.md`

## Acceptance Criteria

- [x] `android/` and `ios/` exist with the Capacitor 8 structure; a test asserts the Android `applicationId` and `namespace` and the iOS bundle identifier equal `app.w3dev.chess`, the app name is "Chess" in `strings.xml` and `Info.plist`, versions are 0.1.0, and `capacitor.config.ts` still has no `server.url`.
- [x] Portrait only: the manifest has `android:screenOrientation="portrait"`; `Info.plist` lists only portrait orientations for iPhone and iPad.
- [x] Icons: the Android `mipmap-*` launcher icons (all five densities, round and adaptive foreground) and the iOS `AppIcon.appiconset` (1024 marketing icon present, no alpha) exist and are non-empty; splash assets exist for light and dark; `resources/` holds the five source PNGs at the stated sizes (the test reads PNG headers).
- [x] The synced web copy matches `dist` (the test compares the `index.html` hash after a build, skipped with a clear message only if `dist` is absent) and neither `capacitor.config.json` contains `server.url`.
- [x] No Gradle build, Xcode, JDK install, simulator or device command was run (stated in the evidence README).
- [x] Committed platform folders contain no build output, no `local.properties`, no keystores.
- [x] All verification commands below pass.

## Verification Commands

```
bun run --filter '@web-games/chess*' typecheck
bun run --filter '@web-games/chess*' test
bun run --filter '@web-games/chess' build
bunx biome check apps-games/chess apps-games/chess-core
```

## Out of Scope

Building an APK, AAB or IPA, installing a JDK, the Android SDK or Xcode tooling, signing, store submission, store graphics beyond noting needs, extra Capacitor plugins, editing the root `.gitignore`.

## Commit message

`feat(chess): Capacitor android and ios projects with icons and splash [25-web-chess/07]`
