# Chess Capacitor packaging evidence (task 07)

Date: 2026-12-11. Everything below was produced headlessly: no browser, simulator, emulator, device, APK,
AAB or IPA, and no Xcode.

## Tool versions

| Tool | Version |
|---|---|
| `@capacitor/cli` (`bunx cap --version`) | 8.5.3 |
| `@capacitor/assets` (`bunx capacitor-assets --version`) | 3.0.5 |
| `@capacitor/android`, `@capacitor/ios`, `@capacitor/core` | 8.5.3 |
| `sharp` | 0.35.3 |

## Commands (run from `apps-games/chess`)

1. `bun run --filter '@web-games/chess' build` (writes `dist/`)
2. `bun scripts/render-brand-sources.ts` (package script `brand:sources`) writes `resources/*.png`
3. `bunx cap add android` and `bunx cap add ios` (Swift Package Manager, `ios/App/CapApp-SPM`; no CocoaPods)
4. `bunx capacitor-assets generate --android --ios` (package script `brand:assets`; log `capacitor-assets.log`)
5. Hand edits: Android manifest `screenOrientation="portrait"`, `versionName "0.1.0"`, walnut `styles.xml` and
   `ic_launcher_background.xml`; iOS `Info.plist` portrait-only orientation lists plus `UIRequiresFullScreen`,
   `MARKETING_VERSION = 0.1.0`, walnut `LaunchScreen.storyboard`. `capacitor.config.ts` was already correct
   (`backgroundColor` and `plugins.StatusBar` walnut `#2A1B12`, no `server`).
6. Cleanup: the template `splash-2732x2732*.png` files in `Splash.imageset` (unreferenced after generation) and the
   Gradle leftovers `android/.gradle`, `android/app/build`, `android/local.properties` were deleted.
7. `bunx cap sync` (log `cap-sync.log`, home paths stripped)

## Which icon path was used

Code-drawn fallback, not accepted art. The art track result was `style_anchor_failed` with nothing accepted;
`icon`, `key-art`, `portrait-novice` and `backdrop-studio` were rejected or skipped (files missing, `out/` empty).
`scripts/render-brand-sources.ts` draws the same badge as the in-app `AppIcon` placeholder (walnut field, emerald
disc, brass ring, ivory Staunton knight taken from `src/board/pieces/shapes.ts`):

- `resources/icon.png`: 1024x1024 opaque RGB.
- `resources/icon-foreground.png`: 1024x1024 RGBA, badge fitted into the central 66% (676 px), transparent elsewhere.
- `resources/icon-background.png`: flat `#2A1B12`, 1024x1024.
- `resources/splash.png` and `splash-dark.png`: 2732x2732 `#2A1B12` with the badge inside the central 1200 px
  square (identical files, one dark look).

## File counts and sizes

| Folder | Files a commit would contain | Bytes |
|---|---|---|
| `android/` | 77 | 1,660,174 |
| `ios/` | 23 | 1,431,568 |
| `resources/` | 5 | 601,044 |

Counts come from `git ls-files --cached --others --exclude-standard`, so the ignored synced web copies
(`android/app/src/main/assets/public`, `ios/App/App/public`), generated `capacitor.config.json` and `config.xml`
files and plugin folders are excluded. Android has 50 PNGs under `res/` (24 `mipmap-*` launcher PNGs plus splash
variants); iOS has the 1024 `AppIcon-512@2x.png` (RGB, no alpha) and six 2732x2732 splash images (3 light, 3 dark).
`capacitor-assets` totals: android 136 generated (2.33 MB), ios 13 generated (2.01 MB, before the template cleanup).

## Honest note on Gradle

`bunx cap add android` runs a "Syncing Gradle" step inside the Capacitor CLI (46.9 s) using the Gradle wrapper and a
Java 17 runtime that was already on this machine. That is the CLI's own step, not a build: no `./gradlew`
assemble, build, bundle or test task was run by hand, no APK or AAB was produced, and no JDK or Android SDK tooling
was installed. The step left `android/.gradle`, `android/app/build` and `android/local.properties` (all gitignored);
they were deleted. `cap sync` and `capacitor-assets` run no Gradle.

## What the tests prove (`apps-games/chess/test/capacitor/`)

- `platforms.test.ts`: both platform structures, Android `namespace` and `applicationId`, iOS bundle id in every
  configuration, app name in `strings.xml` and `Info.plist`, versions 0.1.0 / 1, portrait only on Android and on
  iPhone and iPad, INTERNET as the only permission, walnut launch colours, `capacitor.config.ts` with no `server.url`,
  the brand package scripts.
- `icons.test.ts`: the five `resources/` PNGs at their sizes and alpha rules (PNG headers), the render path, walnut
  corners, splash motif inside the 1200 px safe square, adaptive foreground inside the 66% safe zone, Android
  launcher, round and foreground icons in all five densities, adaptive icon XML, Android light and dark splash, iOS
  1024 icon without alpha, six iOS splash images.
- `sync.test.ts`: the synced `index.html` equals `dist/index.html` (skipped with a console message when `dist` or the
  sync is absent), neither synced `capacitor.config.json` has `server.url`, and the committed folders hold no build
  output, `local.properties`, keystore, APK/AAB or synced web copy and stay under 5 MB.

## Statement

No Gradle build (beyond the Capacitor CLI's own "Syncing Gradle" step described above), no Xcode, no JDK install, no
simulator, emulator or device command was run.
