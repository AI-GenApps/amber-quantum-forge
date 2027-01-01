---
title: Game APK workflow
description: Build a debug and a signed release APK of any game from GitHub Actions, without building locally.
---

`.github/workflows/game-apk.yml` ("Game APK (manual)") builds an APK of any game in this repository on a
GitHub runner. You start it by hand, it never runs on push, and the APKs are only ever **workflow
artifacts** (kept 14 days). Nothing is committed to the repository or attached to a release.

## Run it

```bash
# Debug and signed release APK of Solitaire (Hearthfold)
gh workflow run game-apk.yml -f game=solitaire -f variant=both

# Only the debug APK (needs no secrets)
gh workflow run game-apk.yml -f game=chess -f variant=debug

# Thumbfoolery debug APK that plays on the live server (the default is staging)
gh workflow run game-apk.yml -f game=two-player-mobile -f variant=debug -f server=production

# Find the run, watch it, download the artifact
gh run list --workflow game-apk.yml --limit 3
gh run watch <run-id>
gh run download <run-id> --dir ./apk
```

The artifact is named `<game>-<variant>-apk-<short sha>`. It holds the APK files (for a Capacitor release
also a signed `<game>-release.aab`, the format Google Play requires) and a `metadata.txt` with the commit, the
run URL, the package id, `versionName`, `versionCode` and the SHA-256 of every APK.
Install with `adb install -r <file>.apk`.

Inputs:

| Input | Values |
|---|---|
| `game` | Capacitor games by folder slug: `chess`, `city-drive`, `cloud-observatory`, `crowd-cannon`, `dress-rehearsal`, `drop-fuse`, `element-forge`, `floodplain-dispatch`, `hex-hive`, `lantern-loops`, `lost-parcel-desk`, `merge-trails`, `solitaire`, `the-last-window`, `tide-tiles`, `two-player-mobile`. Flutter games by stable ID: `ludo`, `meme_court`, `merge_relay`, `pocket_biome`, `sixty_second_heist`, `snapquest`. |
| `variant` | `debug`, `release` or `both` (default). |
| `server` | `staging` (default) or `production`. Only used by a `two-player-mobile` debug run; the APK name includes it. |

Runs for the same game queue one behind another (concurrency group `game-apk-<game>`).

## What it builds

| Kind | Toolchain | Debug | Release |
|---|---|---|---|
| Capacitor (every `apps-games/*` with an `android/` folder) | JDK 21, Node 24, Bun | `bun run build`, `cap sync android`, `./gradlew assembleDebug` | the same sync, `./gradlew assembleRelease bundleRelease`, then `zipalign` and `apksigner` for the APK and `jarsigner` for the App Bundle (the generated Gradle projects have no release signing config) |
| Flutter (`apps-native/games/<id>`) | JDK 17, Flutter 3.47.3, Bun | `scripts/games/cli.ts build --mode debug --environment debug` | `--mode release --environment production`: Gradle signs it with the `gamesRelease` config; one APK per ABI (install `arm64-v8a` on a phone) |

A new Capacitor game needs an entry in the workflow `game` choice and in the `plan` step's `case`;
`scripts/games/game-apk-workflow.test.ts` fails in CI until both match the `apps-games/*/android` folders.

## Secrets and variables

Release signing uses secrets with the same names as the Android release workflow. For a **Capacitor** game the
release run executes in the GitHub environment `games-<name>-release`, so each game signs with its own upload
key; environment secrets win over repository secrets of the same name. `<name>` is the folder slug, except
`crowd-cannon`, whose store name gives the environment `games-glimmerhorn-release`. The Flutter job of this
workflow still reads repository secrets (Ludo's Play uploads use `games-ludo-release` through
`games-android-release.yml`). The debug variant never reads any secret and uses no environment, and a release
run without the signing secrets stops in the first step with a message that names what is missing. A game whose
environment does not exist yet gets an empty one created by GitHub on its first release run.

For Ludo, `games-android-release.yml` also accepts `test_apk=true` to publish a separate signed arm64 production APK artifact.

| Secret | Value |
|---|---|
| `ANDROID_KEYSTORE_BASE64` | the keystore file, base64 encoded on one line |
| `ANDROID_STORE_PASSWORD` | keystore password |
| `ANDROID_KEY_ALIAS` | key alias |
| `ANDROID_KEY_PASSWORD` | key password |

```bash
base64 < release.jks | tr -d '\n' | gh secret set ANDROID_KEYSTORE_BASE64
gh secret set ANDROID_STORE_PASSWORD
gh secret set ANDROID_KEY_ALIAS
gh secret set ANDROID_KEY_PASSWORD
```

| `GOOGLE_SERVICES_JSON_BASE64` (optional, Capacitor, same environment) | `google-services.json` of the Firebase Android app, base64 encoded on one line. The release run writes it to `android/app/google-services.json` and checks that it lists the game's package. Missing means a warning and a build without Firebase |

```bash
base64 < google-services.json | tr -d '\n' | gh secret set GOOGLE_SERVICES_JSON_BASE64 --env games-glimmerhorn-release
```

Capacitor games read their build-time `VITE_*` settings from repository **variables**. They are the public
Firebase web config and the API origin, not secrets. Unset variables are fine: the games are offline-first
and the online features stay off.

```bash
gh variable set VITE_API_BASE_URL --body "https://mobile-games-backend.vercel.app"
gh variable set VITE_FIREBASE_API_KEY --body "<web api key>"
gh variable set VITE_FIREBASE_AUTH_DOMAIN --body "<project>.firebaseapp.com"
gh variable set VITE_FIREBASE_PROJECT_ID --body "<project id>"
gh variable set VITE_FIREBASE_APP_ID --body "<web app id>"
```

Flutter games read the optional variables `GAMES_API_BASE_URL` and `LUDO_API_BASE_URL` the same way (they
become `--dart-define`s).

## Things to know

- Use the **same keystore** as the Play upload key if you want the APK to update an installed store build.
  Debug builds use the Android debug key, and Capacitor debug builds are not debuggable by Chrome
  (`webContentsDebuggingEnabled` is off).
- The Flutter release signing secrets live in per-game environments for the AAB workflow
  (`games-<id>-release`). The Flutter job of this workflow uses repository secrets only, so set them at
  repository level for it.
- A Play upload needs a higher `versionCode` every time: edit `versionCode` (and `versionName`) in the game's
  `android/app/build.gradle` and the iOS `CURRENT_PROJECT_VERSION` and `MARKETING_VERSION` in
  `ios/App/project.yml` (then `bun run ios:project`).
- The decoded keystore is written to the runner temp folder and deleted in an `always()` step.
- Once the workflow file is on `main` you can build any branch with `gh workflow run game-apk.yml --ref <branch> -f game=...`.

## iOS (Capacitor)

`.github/workflows/game-ios.yml` ("Game iOS (manual)") archives a Capacitor game on a `macos-26` runner
**without code signing** (`CODE_SIGNING_ALLOWED=NO`) and publishes the `.app` as a 14-day artifact. It proves
that the Xcode project, the Swift packages and the assets build. It makes no IPA and uploads nothing to App
Store Connect; signing and TestFlight stay a local, owner-approved step.

```bash
gh workflow run game-ios.yml -f game=crowd-cannon
```

The Firebase iOS config is fetched like the Flutter games do (see [CI and CD](../setup/10-ci-cd.md)): the base64 of
`GoogleService-Info.plist` in the Vercel `mobile-ci` environment under
`<GAME>_IOS_GOOGLE_SERVICE_INFO_PLIST_PRODUCTION`, the slug upper-cased with `-` as `_`
(`CROWD_CANNON_IOS_GOOGLE_SERVICE_INFO_PLIST_PRODUCTION`). It is optional, and the plist is removed from the
`.app` before upload.
