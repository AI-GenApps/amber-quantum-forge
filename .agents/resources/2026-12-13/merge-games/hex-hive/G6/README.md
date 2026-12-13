# Hex Hive G6 evidence (build mode, nothing uploaded)

| File | What |
|---|---|
| `xcodebuild-debug.log` | Trimmed log of the simulator Debug build: `xcodebuild -project ios/App/App.xcodeproj -scheme App -configuration Debug -sdk iphonesimulator -destination 'generic/platform=iOS Simulator' -derivedDataPath <aqf-art-inbox>/merge-games/hex-hive/DerivedData build`. Result: `** BUILD SUCCEEDED **` |
| `xcodebuild-release-archive.log` | Trimmed log of the unsigned Release archive (`-configuration Release -sdk iphoneos CODE_SIGNING_ALLOWED=NO archive`, archivePath under `aqf-art-inbox/merge-games/hex-hive/build`). Result: `** ARCHIVE SUCCEEDED **`; archived app has bundle `app.w3dev.hexhive`, version 1.0.0, build 1, display name Hex Hive |
| `cap-sync.log` | `bun run cap:sync` (vite build, then `cap sync` for android and ios) |
| `typecheck.log`, `vitest.log`, `build.log`, `check.log` | App typecheck, 20 test files (166 tests) incl. `test/capacitor` and `test/release`, production build, root Biome check |

Full xcodebuild logs (5 MB) are kept outside the repo in `/Users/ashutosh/Dev/W3DevMobile/aqf-art-inbox/merge-games/hex-hive/logs`.
The Android project is synced but was not compiled (needs Gradle, network and the Android SDK).
