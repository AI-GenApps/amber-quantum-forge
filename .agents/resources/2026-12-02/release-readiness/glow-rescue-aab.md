# Glow Rescue production AAB: build, inspection and disclosure reconcile, 2026-12-02

Branch `chore/release-readiness`, HEAD `5edc8fa4`. No device, emulator or adb was used. Nothing was committed. The AAB is not in the repo (it sits in the gitignored `apps-native/games/merge_relay/build/`, and a copy is in the session scratchpad). No password appears here.

## Result per step

| Step | Result |
|---|---|
| 1. Throwaway keystore | PASS. Created in the scratchpad `glow-keystore/` only (PKCS12, alias `glowtest`, `CN=NOT FOR UPLOAD, O=Throwaway`, 30 days, random password in a `chmod 600` file there). The build takes signing from four environment variables, so no `key.properties` was needed or created (it is gitignored anyway: `android/.gitignore:12`). No existing signing file was touched. |
| 2. Production AAB build | PASS, after one environment fix (below). |
| 3. Inspection | PASS, with caveats listed under "Not proven". |
| 4. Reconcile docs | PASS with one open human decision (SDK Data safety answers). |
| 5. 512 icon | Did not exist. Produced from the correct master, not from `logoStacked.png`. |

## 2. Build

Command (from the repo root, Flutter 3.47.3 / Dart 3.13.3 from `~/flutter/bin`, `ANDROID_HOME=~/Library/Android/sdk`, JDK 17.0.11, AGP 9.1.0, NDK 28.2, build-tools 36.0.0, bun 1.4.3):

```
bun run games:build -- --app merge_relay --platform android --mode aab --environment production
```

- First attempt failed: `Cannot find package 'sharp' from scripts/games/icons.ts`. The checkout had no root `node_modules`. This is an environment gap, not a repo bug. Fixed with `bun install --frozen-lockfile --ignore-scripts` (JS dependencies only, 10 s, `bun.lock` unchanged). No other repo or tooling file was changed to make the build work.
- Second attempt: Gradle `bundleRelease` 66 s, "Built build/app/outputs/bundle/release/app-release.aab (55.4MB)". The CLI did not rewrite `game.config.json` or any tracked file.
- `flutter analyze` in `apps-native/games/merge_relay`: no issues. Tests were not run (no code changed, and a failing golden would write more untracked `failures/` files).

## 3. The AAB that was inspected

| | |
|---|---|
| Path | `/Users/ashutosh/Dev/W3DevMobile/amber-quantum-forge/apps-native/games/merge_relay/build/app/outputs/bundle/release/app-release.aab` (copy: `<scratchpad>/aab/glow.aab`) |
| Built | 2026-12-02 23:07:22 IST |
| Size | 55,363,949 bytes (55.4 MB; this is the all-ABI bundle, not the per-device download) |
| sha256 | `4a7bdf1d85837ff3523ff4821e097e7c1d60c85265b7db227fe403044601cae6` |
| Bundle tool | `BundleConfig.pb` written by bundletool 1.18.3 (inside AGP 9.1.0) |

Tools: bundletool was not installed, and aapt2/readelf were not on PATH. Used `aapt2 36.0.0` on a repackaged `base/manifest/AndroidManifest.xml` + `resources.pb` + `res/`, `llvm-readelf` from NDK 28.2, `keytool`/`jarsigner` (JDK 17), `unzip`, `strings`, and the build's own intermediates. Sources per fact:

| Fact | Value | Source |
|---|---|---|
| applicationId | `app.w3dev.mergerelay` (no `.debug`/`.staging` suffix) | AAB manifest; `BuildConfig` `APPLICATION_ID` |
| versionCode / versionName | 1 / 0.1.0 | AAB manifest |
| minSdk / targetSdk / compileSdk | 24 / 36 / 36 | AAB manifest `uses-sdk` |
| Debuggable | No. No `android:debuggable` attribute in the AAB manifest or the release intermediate manifest; `BuildConfig.DEBUG=false`, `BUILD_TYPE=release`, `MERGE_RELAY_ENVIRONMENT=production`; r8 metadata: shrinking, obfuscation and optimisation on | AAB manifest, `BuildConfig.java`, `r8.json` |
| Label, backup | `Glow Rescue`; `allowBackup=false`, `fullBackupContent`+`dataExtractionRules` set, `usesCleartextTraffic=false`, `extractNativeLibs=false` | AAB manifest |
| Permissions | `android.permission.INTERNET`; `app.w3dev.mergerelay.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION` (declared with `protectionLevel=signature` and also used). Nothing else. No `AD_ID`, location, camera, storage, notification | AAB manifest |
| Exported components | `MainActivity` (exported, launcher + `mergerelay://challenge` VIEW/BROWSABLE filter); `com.google.android.gms.games.internal.v2.appshortcuts.PlayGamesAppShortcutsActivity` (exported, no intent filter); `androidx.profileinstaller.ProfileInstallReceiver` (exported, guarded by `android.permission.DUMP`, 4 androidx actions) | AAB manifest |
| Non-exported | `GamesResolutionActivity`, `GoogleApiActivity`, `androidx.startup.InitializationProvider` (lifecycle-process and profileinstaller initialisers) | AAB manifest |
| `<queries>` | intent `PROCESS_TEXT` text/plain (Flutter); packages `com.google.android.gms` and `com.android.vending` (Play Games SDK) | AAB manifest |
| Application meta-data | `com.google.android.gms.games.SUPPRESS_GAME_PROFILE_CREATION=true` (app-set); `com.google.android.gms.games.version`; `com.google.android.gms.version`; `flutterEmbedding=2`. No `games.APP_ID`. `PlayGamesInitProvider` absent (removed). `uses-library` `androidx.window.extensions` and `.sidecar`, both `required=false` | AAB manifest; source manifest lines 18-22 |
| https intent filter | None (no `MERGE_RELAY_PUBLIC_ORIGIN` set) | AAB manifest; `BuildConfig.MERGE_RELAY_PUBLIC_ORIGIN=""` |
| PGS ids | all four `MERGE_RELAY_PGS_*` BuildConfig fields are `""` | `BuildConfig.java` |
| Native ABIs | `arm64-v8a`, `armeabi-v7a`, `x86_64`; each has `libapp.so`, `libflutter.so`, `libdartjni.so` (9 `.so`) | `unzip` listing |
| 16 KB ELF alignment, 64-bit | Every LOAD segment of all six 64-bit libs is aligned >= 0x4000: arm64 `libapp` 0x10000, `libflutter` 0x10000, `libdartjni` 0x4000; x86_64 same. (The three armeabi-v7a libs are also 0x4000/0x10000.) | `llvm-readelf -lW` on every LOAD row |
| Signing | Signed with the throwaway: signer `CN=NOT FOR UPLOAD, O=Throwaway`, SHA256withRSA 2048, `jarsigner -verify` "jar verified", certificate SHA-256 `8B:5A:3D:67:5D:5D:73:24:C4:49:45:F4:FA:28:89:3B:86:B0:B6:CF:46:8F:8D:AA:58:99:DB:81:02:BE:79:0D` identical to the keystore's. (A Play-uploadable build needs the real upload key.) | `jarsigner`, `keytool -printcert -jarfile`, `keytool -list` |
| Release dependencies | `play-services-games-v2` 22.1.0, `play-services-base` 18.5.0, `-basement` 18.9.0, `-tasks` 18.2.0, AndroidX (core 1.13.1, lifecycle 2.7.0, startup 1.1.1, profileinstaller 1.3.1, window 1.2.0, fragment, activity, exifinterface 1.4.1, ...), Kotlin stdlib 2.4.0, coroutines 1.7.1, relinker 1.4.5, Flutter engine/embedding `1.0.0-06a2e2a1...`. No Firebase, Crashlytics, ads, billing, analytics or Sentry artifact. Flutter plugins: `audioplayers`, `path_provider` (Dart side), `jni`/`jni_flutter` | `BUNDLE-METADATA/.../dependencies.pb`, `GeneratedPluginRegistrant.java`, `pubspec.yaml` |
| URLs and keys | Only doc/issue links (`developer.android.com`, `docs.flutter.dev`, `github.com/bluefireteam/audioplayers`, `github.com/flutter/flutter/issues/...`, `api.flutter.dev`, `pub.dev`, `ns.adobe.com/xap`) in the dex and `libapp.so`. No `localhost` of ours, no `10.0.2.2`, no vercel/ngrok, no `w3dev` host, no `AIza...`/`sk-`/`ca-app-pub`/private-key text. The only `localhost` string is inside the Flutter framework in `libapp`. No `MergeRelayGateway`/HTTP client strings in `libapp.so`: the relay client is tree-shaken. `flutter_assets` text files contain no URL or key (only `LICENSES.md`) | `strings` + `grep` on `classes.dex`, `libapp.so`, assets |
| Debug symbols | Native debug-symbol `.sym` files are in `BUNDLE-METADATA` (Play uses them); not in the download | `unzip` listing |

Findings worth a human look (none block Internal testing):

1. `libapp.so` embeds the build host's absolute path (`file:///Users/ashutosh/Dev/W3DevMobile/amber-quantum-forge/apps-native/games/merge_relay/.dart_tool/flutter_build/dart_plugin_registrant.dart`). This is normal Flutter AOT behaviour; it leaks the local username and path. Decide whether to build releases from CI only.
2. `PlayGamesAppShortcutsActivity` is exported with no intent filter or declared shortcuts. It is shipped by the SDK, not by us; harmless until PGS is enabled, but it is the one exported SDK component.
3. The bundle's native libs are Deflate-compressed inside the AAB (normal). Zip alignment of the libs in the APKs Play generates (`extractNativeLibs=false` means uncompressed there) was not checked, because bundletool is not installed.

### Not proven

- bundletool validation / `build-apks`, `dump config` alignment (`PAGE_ALIGNMENT_16K`) and per-device download size: no bundletool here. Run `bundletool dump config` and `build-apks --mode=universal` on an owner machine or in CI.
- Nothing was launched. No run-time behaviour, no network capture, no 16 KB device test. Everything above is static.
- No Play Console processing, no Play pre-launch report, no Android vitals.

## 4. Reconcile with Google's current rules

Cited pages were read on 2026-12-02.

- Target API: Google Play requires new apps and app updates for phones/tablets to target Android 16 (API 36) from **31 August 2026** (Android 15 / API 35 from 31 August 2025). Existing apps must target API 35+ to stay visible to new users on newer Android (extension to 1 November 2026 was available). Source: https://support.google.com/googleplay/android-developer/answer/11926878. Our `targetSdk` 36 meets today's requirement. The page showed no later (API 37) date.
- 16 KB: "all apps targeting Android 15 (API level 35) and higher must support 16 KB memory page sizes on 64-bit devices on Google Play. Starting February 1, 2027, if your app updates don't support 16 KB memory page sizes, you won't be able to release these updates." Source: https://developer.android.com/guide/practices/page-sizes. The 64-bit libs here pass the LOAD-alignment check and the page's RELRO rule (`libapp` has no GNU_RELRO; `libdartjni` and x86_64 `libflutter` end RELRO on a 0x4000 boundary; arm64 `libflutter`'s RELRO fills its whole RW LOAD segment).
- Play Games Services SDK data: https://developer.android.com/games/pgs/data-collection lists under **automatic** collection gamer identity (game account create/update), analytics and diagnostics; under **usage-dependent** collection game service data, achievements/scores, metagame data, saved games. It says the developer alone decides the Data safety answers. HTTPS in transit; users can delete via their Play Games profile.
- Data safety rule for SDKs: https://support.google.com/googleplay/android-developer/answer/10787469 requires that data collected through bundled third-party SDKs is reflected in the form, and that collection need only be declared when data is actually collected; on-device-only processing need not be declared. Neither page addresses a bundled-but-never-started SDK.

Comparison of actual vs documents:

| Document claim | Actual | Action |
|---|---|---|
| Permissions: INTERNET + DYNAMIC_RECEIVER... only | Matches | none |
| Exported: MainActivity, PlayGamesAppShortcutsActivity, ProfileInstallReceiver | Matches | none |
| SDK is `play-services-games-v2:22.1.0`, init provider removed, no APP_ID | Matches | none |
| Deps "only `play-services-games-v2` and `junit`" | Matches (direct deps); transitive `play-services-base/basement/tasks` are mentioned | none |
| Merged-manifest list omitted `SUPPRESS_GAME_PROFILE_CREATION`, `uses-library` entries and the non-exported startup provider | Present in AAB | added to `store-listing.md` |
| Icon: "export from `logoStacked.png`" (store-listing, release plan, audit) | Wrong source: that file has the wordmark and a ~340 px tile | corrected; icon produced |
| Open question #10: "configuring `key.properties` outside git" | The build uses four environment variables; there is no `key.properties` | corrected |
| `app-source-registry.md` calling it "Merge Relay" (audit finding) | Already says Glow Rescue. `docs-internal/gaming/sources/merge-relay.json` still has `"public_title": "Merge Relay"` but is a Drive provenance record for the historical source set, so left alone | none |
| Policy: "no analytics SDK that communicates with a server" | True of the app, but Google's PGS page says the SDK itself collects analytics/diagnostics when used | added a short, conservative paragraph to the privacy policy PGS section; bumped "Last updated" to 2026-12-02 |
| Data safety: all "No" | Defensible for the game's own code and a never-started SDK; not confirmed by Google for the dormant case | documented both readings in `store-listing.md` ("Reconciled against the 2026-12-02 production AAB"); **owner/human decides** |

Publisher identity, contact and URL placeholders were left as TBD.

## 5. 512 icon

`assets/art/logoStacked.png` exists (610x606 RGBA) but is the tile character plus the "Glow Rescue" wordmark on a transparent background; cropping the tile gives about 340 px that would need upscaling, so it does not crop sensibly. The final icon master exists at `.agents/resources/2026-09-25/merge-relay-art/logo/final/icon.png` (1024x1024). Exported with Lanczos downscale to:

`/Users/ashutosh/Dev/W3DevMobile/amber-quantum-forge/.agents/resources/2026-12-02/release-readiness/glow-rescue-play-icon-512.png` (512x512, RGBA PNG, 261,791 bytes, sha256 `4cac762990bceeca9d9350f44332c6c4cbc1f58b4e4ec36b8c6c1ac5557e8d18`). It is a full-bleed square; Play applies its own corner mask.

## Blocking issues for Internal testing

Nothing in the build blocks it. Remaining blockers are human:

1. Real upload keystore (guide in `docs-internal/gaming/merge-relay-release-plan.md`), and the four secrets in the `games-merge_relay-release` environment for `games-android-release.yml`. The AAB in `build/` is signed with a throwaway key and cannot be uploaded to Play.
2. Play developer account, app record for `app.w3dev.mergerelay`, Play App Signing opt-in.
3. Privacy policy public URL and support email/developer name (all TBD placeholders).
4. Data safety decision on the dormant Play Games SDK (see section 4).
5. The task 25 device pass (nothing has been launched from this build).

## Remaining human checklist

- [ ] Look at the 512 icon in the Play Console preview; upload the existing feature graphic and 6 screenshots from `.agents/resources/2026-09-25/merge-relay-store/`.
- [ ] Run `bundletool validate`, `dump config` (expect `PAGE_ALIGNMENT_16K`), and a universal-APK `zipalign -c -P 16 -v 4` on the final signed AAB.
- [ ] Decide Data safety reading 1 or 2 (store-listing.md) and the Play SDK Index disclosure for `play-services-games-v2`.
- [ ] Complete Play content rating (IARC), ads declaration (no), target audience, news/health/etc. declarations.
- [ ] Verify the live closed-testing requirement for the account type at submission.
- [ ] Install the Internal-testing build on a device and check launch, Daily, save/restore, audio, and (if possible) a 16 KB-page device or emulator image.
- [ ] Re-check the target API requirement on the day of submission; today's page says API 36.
- [ ] Mintlify validation of the edited `docs-public` page (bun/mintlify validate was not run here).

## Files changed

- `/Users/ashutosh/Dev/W3DevMobile/amber-quantum-forge/.agents/games/merge-relay/store-listing.md`
- `/Users/ashutosh/Dev/W3DevMobile/amber-quantum-forge/.agents/games/merge-relay/open-questions.md`
- `/Users/ashutosh/Dev/W3DevMobile/amber-quantum-forge/.agents/games/merge-relay/assets-index.md`
- `/Users/ashutosh/Dev/W3DevMobile/amber-quantum-forge/docs-internal/gaming/merge-relay-release-plan.md`
- `/Users/ashutosh/Dev/W3DevMobile/amber-quantum-forge/docs-public/legal/glow-rescue-privacy-policy.md`
- new: `.agents/resources/2026-12-02/release-readiness/glow-rescue-aab.md` (this file) and `glow-rescue-play-icon-512.png`

Not mine, present in the shared checkout: modified `apps-games/floodplain-dispatch-core/test/daily-generator.test.ts`, untracked `zz-before-copy.test.ts` there, `.agents/resources/2026-12-02/release-readiness/ludo-firebase-branch.md`, and the pre-existing golden `failures/` directories.

The throwaway keystore and its password were deleted after inspection.
