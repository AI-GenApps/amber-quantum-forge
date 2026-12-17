# Glimmerhorn — native release (milestone R1)

Android and iOS store apps built with Capacitor from `apps-games/crowd-cannon`, modelled on Merge Trails. This file records every decision of
milestone R1, the secrets CI needs, the drafted store answers and the open questions. Web portals are a separate track
(`release-portals.md`, not edited here).

## Decisions

| # | Decision | Why |
|---|---|---|
| N1 | App id, Play package and iOS bundle id: `com.zyberstudio.games.glimmerhorn`; store name **Glimmerhorn**. The registry entry, `ARCADE_GAMES`, the arcade legal list and the docs carry the same id (it replaced the reserved `app.w3dev.crowdcannon`); the registry validator accepts the `com.zyberstudio.games.` prefix next to `app.w3dev.` | Owner decision |
| N2 | Free, no ads, no IAP, no analytics, no crash reporting. Verified in the code: nothing imports an ads, analytics or crash SDK; the kit's opt-in Google Analytics (`configureGamePrivacy`) is never called by this game and is off on native anyway | Owner decision, checked |
| N3 | Capacitor 8.5.3 with the same plugin set and exact versions as Merge Trails (`@capacitor-firebase/authentication` 8.7.0 with `skipNativeAuth`, app, haptics, preferences, screen-orientation, share, status-bar). `package.test.ts` checks the versions stay equal to Merge Trails | Closest model |
| N4 | `capacitor.config.ts`: appId, `appName` Glimmerhorn, `webDir` dist, background `#0F1230`, StatusBar dark on `#0F1230`, `webContentsDebuggingEnabled: false`, `ios.contentInset: never`, the SPM `Google` trait, `FirebaseAuthentication { skipNativeAuth: true, providers: [apple.com, google.com] }` | As Merge Trails |
| N5 | Versions: Android `versionCode 1` / `versionName "1.0.0"`; iOS `MARKETING_VERSION 1.0`, `CURRENT_PROJECT_VERSION 1` (iOS 1.0 (1)). Bump both by hand in `android/app/build.gradle` and `ios/App/project.yml` (then `bun run ios:project`) before each store upload | Owner decision |
| N6 | Portrait only: `android:screenOrientation="portrait"`, `UISupportedInterfaceOrientations` portrait only, `UIRequiresFullScreen`, and the web layer now calls `setupDisplay({ lockPortrait: true })` (a no-op on the web) | Owner decision |
| N7 | iPhone only (`TARGETED_DEVICE_FAMILY 1`, no iPad orientation key), so no iPad screenshots are needed. Merge Trails ships `1,2`; see open question Q-N3 | Less store work; the owner can flip it |
| N8 | Sign in with Apple: `ios/App/App/App.entitlements` with `com.apple.developer.applesignin = Default`. Team `54GU9HH6YU` (same as the other games) with automatic signing | As Merge Trails |
| N9 | Icons and splash come from the game's art: the committed `resources/icon.png` and `icon-foreground.png` (Codex art, see `assets-index.md`), plus `icon-background.png` (a night-indigo gradient) and `splash.png` / `splash-dark.png` (the horn on `#0F1230`) made by `scripts/generate-native-art.ts`. `bun run brand:assets` runs `capacitor-assets` for both platforms and `scripts/generate-app-icons.ts` (flattens the iOS icon onto white, no alpha) | Same flow as the other games |
| N10 | Firebase files are never committed (public repo). `ios/App/App/GoogleService-Info.plist.template` and `android/app/google-services.json.template` hold placeholders; the real files are gitignored by `**/GoogleService-Info.plist` and `**/google-services.json`. The iOS project copies the plist in a build phase when it exists and warns otherwise; the Android Gradle project applies the `google-services` plugin only when the file exists | As Merge Trails |
| N11 | The Google reversed client id (`com.googleusercontent.apps.698799279720-emib954lr3gqnu3sbetvle1uktnv0619`) is committed in `Info.plist` as the URL scheme instead of the Merge Trails placeholder. It is a public value (it ships inside every copy of the app), not a credential, and committing it removes a manual step that silently breaks Google sign-in if forgotten. The API key and the plist itself stay out of git | Avoids a manual step |
| N12 | Privacy manifest (`PrivacyInfo.xcprivacy`): no tracking; linked, app-functionality data: Email Address, Name, User ID, Gameplay Content, Other User Content; required-reason API UserDefaults `CA92.1` (Capacitor Preferences) | Matches the data inventory below |
| N13 | Service worker (`vite/offline.ts`): it is a web-only feature. In the apps the files are already bundled; iOS (WKWebView on `capacitor://`) cannot run a worker anyway, and on Android (`https://localhost`) a cache-first worker would keep serving the previous build's page after an app update. `src/main.tsx` therefore registers it only when `!lifecycle.isNative`, a runtime check (works whatever build command runs, so CI needs no special flag). `vite.config.ts` and `vite/offline.ts` are untouched; the unused `sw.js` stays in the bundle (a few KB). The web build and its production offline e2e are unchanged | Task 2 |
| N14 | CI Android: `game-apk.yml` gains `crowd-cannon`; a release run builds `assembleRelease bundleRelease`, signs the APK with `zipalign` + `apksigner` and the **App Bundle with `jarsigner`** (Play needs an AAB), and runs in the GitHub environment `games-<name>-release`, where `<name>` is the slug except `crowd-cannon` -> `glimmerhorn` (so `games-glimmerhorn-release`). Debug runs use no environment. The Flutter job is unchanged (Ludo keeps `games-ludo-release` through `games-android-release.yml`) | Task 1 |
| N15 | CI iOS: there was no Capacitor iOS CI. New manual `game-ios.yml` archives any Capacitor game unsigned on `macos-26` (`CODE_SIGNING_ALLOWED=NO`) and uploads the `.app` without any Firebase plist. The `games-ci` / `games-build` matrices are Flutter-only and were not changed | Task 1 |
| N16 | The existing `/arcade/crowd-cannon/privacy` and `/support` pages (generic arcade copy) are left as they are; the store listings use the new `/glimmerhorn/*` pages (see Legal pages) | Scope |
| N17 | Android 15+ edge-to-edge (targetSdk 36): `StatusBar overlaysWebView:false` no longer reserves the status bar, so the page must pad itself. It already does, by construction, on the same path as Merge Trails: (1) `index.html` has `viewport-fit=cover`; (2) Capacitor 8 `SystemBars` (`insetsHandling`, default `css`, now set explicitly together with `initialViewportFitValueHint: "cover"` in `capacitor.config.ts`) passes the real insets to Chromium 140+ webviews as `env(safe-area-inset-*)`, and on older webviews pads the webview itself (env is then 0, content never sits under the bars); (3) the web kit pads `.wg-screen`, `.wg-sheet` and `.wg-toast` with `env(safe-area-inset-*)` (`apps-games/web-kit/src/ui/styles.ts`) and the game pads its HUD (`.cc-hud-top` top, `.cc-hud-bottom` bottom, `.cc-home__menu` bottom in `src/styles/battle.ts` and `screens.ts`). `nativeProject.test.ts` pins all of it. **Not tested on a device** (not allowed here); confirm on an Android 15 and an older phone before release | Review round 1 |
| N18 | Sign in with Apple is hidden in the Android app. `@capacitor-firebase/authentication` with `skipNativeAuth` returns an Apple credential only on iOS, so the button could not work there. Shared `arcade-online` (`src/ui/platform.ts`): `providerAvailable(provider) = provider !== "apple" \|\| Capacitor.getPlatform() !== "android"`, used by `ProviderButtons` and the "add another login" list in `AccountSheet`. Safe for the other games: `getPlatform()` is `"android"` only inside a Capacitor Android shell; every browser (including Chrome on Android) and the iOS app return `"web"` or `"ios"` and keep the Apple button and the web Apple flow unchanged. No other game ships an Android app yet, and when one does it gets the same fix. Tested in `apps-games/arcade-online/test/provider-platform.test.tsx`. Consequence: a player whose only login is Apple cannot restore that profile in the Android app (Google works); see Q-N10 | Review round 1 |
| N19 | Review minors: the release-secret error names the `games-<game>-release` environment; `apk-metadata.ts` lists `.aab` files with their SHA-256; `.gitignore` ignores `*.jks`, `*.keystore`, `*.p12` (nothing tracked matches); `Info.plist` requires `arm64` instead of `armv7` | Review round 1 |

## Files

| What | Path |
|---|---|
| Capacitor config, scripts, deps | `apps-games/crowd-cannon/{capacitor.config.ts,package.json}` |
| Android project | `apps-games/crowd-cannon/android/` |
| iOS project (XcodeGen + SPM) | `apps-games/crowd-cannon/ios/` (`ios/App/project.yml` is the source of the `.xcodeproj`) |
| Art inputs and generators | `apps-games/crowd-cannon/resources/`, `scripts/generate-native-art.ts`, `scripts/generate-app-icons.ts` |
| Native project tests | `apps-games/crowd-cannon/test/release/` |
| CI | `.github/workflows/game-apk.yml`, `.github/workflows/game-ios.yml`, tests in `scripts/games/` |
| Legal pages | `apps/web/app/glimmerhorn/` (home, `privacy`, `support`, `delete-account`), source copy `docs-public/legal/glimmerhorn-privacy-policy.md` |
| Docs | `docs-internal/gaming/game-apk-workflow.md`, `docs-internal/setup/10-ci-cd.md` |

## Legal pages

Public URLs on the backend host (`https://mobile-games-backend.vercel.app`, as the other games): `/glimmerhorn` (about), `/glimmerhorn/privacy`,
`/glimmerhorn/support`, `/glimmerhorn/delete-account`. Layout, wording style and footer follow `/solitaire` (privacy and support) and `/ludo` (about
and delete-account). **Operator: "ZyberStudio"** (owner decision, milestone R3; the pages first named W3 Dev Private Limited) **and contact `support@games.w3dev.app`**, kept
from the other game pages. The operator name is the `GLIMMERHORN_DEVELOPER` constant and the address the `GLIMMERHORN_SUPPORT_EMAIL` constant in
`apps/web/app/glimmerhorn/legal-page.tsx`, so each changes in one place (the Markdown copy in `docs-public/legal/` repeats the address three times). (Ludo uses a different Play developer name and mailbox, not used here.) Last updated date: 2026-12-16.

What the privacy page says, and why it is accurate (checked in code):

- Offline play makes no network request. Online (opt-in) is Firebase anonymous sign-in, then optional Apple or Google linking
  (`apps-games/arcade-online/src/firebase-identity.ts`).
- Server data: `arcade_players` (uid, game, optional display name), `arcade_saves` (the core `Save`: coins, gems, stars, best scores, tracks, buildings,
  champions, skins, daily streak, settings), `arcade_daily_results` (date, recorded controls, server-computed score) (`packages/db/src/schema-arcade.ts`).
- Platform account record: `/api/auth/exchange` upserts a `users` row with the verified email (or a synthetic `@firebase-uid.invalid` address for a
  guest), name and picture URL from the Firebase token (`packages/api/src/lib/identity.ts`, `routes/auth-tokens.ts`). The page therefore says that
  an Apple or Google sign-in keeps the email (or Apple relay address), name and picture link, and that they are never shown to other players.
- The leaderboard shows rank, display name and score. **No screen of the game lets the player type a display name** (only the API has
  `setDisplayName`), so entries read "Player". The page says so.
- In-app deletion path: Settings, Account card, Account, Delete account, Continue, Delete my account (`arcade-online` `account.delete*` strings;
  `deleteArcadeAccount` removes the rows, and the guest identity when nothing else remains; Apple or Google identities stay, as for chess).
- No ads, IAP, analytics or crash reporting (N2). Android permission: `INTERNET` only (asserted in `nativeProject.test.ts`).

## Secrets and variables still to set

Nothing was set by this milestone (no Vercel env, no GitHub secret).

| Where | Name | Value / how to make it | Needed for |
|---|---|---|---|
| GitHub environment `games-glimmerhorn-release` | `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEY_ALIAS` (`glimmerhorn-upload`), `ANDROID_KEY_PASSWORD`, `ANDROID_STORE_PASSWORD` | **already set by the owner** | signed APK and AAB |
| GitHub environment `games-glimmerhorn-release` | `GOOGLE_SERVICES_JSON_BASE64` (new, optional but wanted) | `base64 < ~/MSync/AndroidKeys/com.zyberstudio.games.glimmerhorn/firebase/google-services.json \| tr -d '\n' \| gh secret set GOOGLE_SERVICES_JSON_BASE64 --env games-glimmerhorn-release` | Firebase in the Android release build (without it: a warning and a build with no online sign-in) |
| Vercel project, environment `mobile-ci` (Encrypted, not Sensitive) | `CROWD_CANNON_IOS_GOOGLE_SERVICE_INFO_PLIST_PRODUCTION` (new, optional) | `base64 -i ~/MSync/AndroidKeys/com.zyberstudio.games.glimmerhorn/firebase/GoogleService-Info.plist \| tr -d '\n'`, pasted as the value (the owner sets it; no agent touches Vercel) | Firebase in the unsigned iOS CI archive. Not needed for the local TestFlight build, which uses the local plist |
| GitHub repository variables | `VITE_API_BASE_URL`, `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID` | **already set** (checked with `gh variable list`: project `w3dev-games`, backend `mobile-games-backend.vercel.app`) | the web layer's online config in both CI builds |
| GitHub repository secret | `VERCEL_TOKEN` | **already set** | the iOS plist fetch |
| Play Console | upload key registration, Data safety, content rating, listing | see below | submission (manual) |
| App Store Connect | app record `com.zyberstudio.games.glimmerhorn`, Sign in with Apple capability on the App ID, privacy label | see below | submission (manual) |

Note: the Android debug build in CI is signed with a fresh debug key on every runner, so Google sign-in never works in a CI debug APK (its SHA-1
is not the one registered in Firebase). Test sign-in with a release build signed by the upload key, or a locally built debug APK on the machine whose
debug SHA-1 is registered. Play App Signing re-signs the store build with a different key: add the **Play app signing key SHA-1 and SHA-256** (Play
Console, App integrity) to the Firebase Android app after the first upload, or Google sign-in fails in the store build.

## Build and test results (this worktree, 2026-12-16)

| Check | Result |
|---|---|
| `bun run --filter @web-games/crowd-cannon test` | 16 files, 156 tests, all pass (includes `test/release/nativeProject.test.ts`) |
| Playwright `e2e/online.spec.ts` + `e2e/offline.spec.ts` | 10 passed (phone and desktop projects) |
| Playwright `e2e/offline-production.spec.ts` (service worker still works on the web) | 4 passed |
| `bun run typecheck` in crowd-cannon | clean |
| `bun run check` (Biome, whole repo) | exit 0 (21 warnings and 2 infos exist on main too) |
| `bunx knip --workspace apps-games/crowd-cannon` | no findings (4 existing "redundant entry" hints, same as Merge Trails) |
| `bunx cap sync` (android and ios, through `cap add` and `cap sync`) | both platforms synced, 7 plugins each |
| `./gradlew assembleDebug` (JDK 21.0.13 Temurin; the machine only has 11, 17 and 26) | BUILD SUCCESSFUL, `app-debug.apk` 12.9 MB |
| `./gradlew assembleRelease bundleRelease` + throwaway key (never the real one): `zipalign` + `apksigner sign/verify`, `jarsigner` sign/verify | succeeded; badging `com.zyberstudio.games.glimmerhorn` versionCode 1 versionName 1.0.0 |
| `xcodebuild` Debug, iphonesimulator, generic destination (no simulator touched) | BUILD SUCCEEDED |
| `xcodebuild` Release archive, iphoneos, `CODE_SIGNING_ALLOWED=NO` | ARCHIVE SUCCEEDED; `.app` is `com.zyberstudio.games.glimmerhorn`, 1.0 (1), "Glimmerhorn", min iOS 15.0, URL scheme set |
| `bun test scripts/games` | 183 pass, 3 fail: the three failures need `dart` and `flutter`, which are not installed here and fail identically on main |
| `bun test scripts/games/game-apk-workflow.test.ts scripts/games/game-ios-workflow.test.ts` | 17 pass |
| `apps/web` `next dev` smoke: `/glimmerhorn`, `/glimmerhorn/privacy`, `/glimmerhorn/support`, `/glimmerhorn/delete-account` | all HTTP 200 with the expected heading |
| `apps/web` `tsc --noEmit` | 7 existing errors on main (an `@repo/ui` import and `Set` iteration in other packages), none in the new pages. `apps/web` has no unit tests for these pages |
| `bun run check:doc-paths` | passes |
| Review round 1: `apps-games/arcade-online` tests and `tsc` | 13 files, 143 tests pass (incl. the new platform test); clean |
| Review round 1: Playwright `e2e/offline.spec.ts` + `e2e/offline-production.spec.ts` | 10 passed |

Not run: the signed CI jobs themselves (they need the GitHub environment secrets and run only on GitHub); a real device or simulator run (not allowed here).

## Drafted store answers

Based on what the code does (see Legal pages). All of it is a draft for the owner to enter by hand.

### Category, age, audience

- **Google Play category:** Games > Action (owner decision 2026-12-17). **App Store:** Games, primary subcategory Action, secondary Casual. Tags: tower defence, arcade, offline.
- **Price:** free, no ads, no in-app purchases (Play: "Contains ads: No"; App Store: no IAP).
- **Target audience (Play):** 13 and over, not designed for children, so the Families policy does not apply (matches the privacy page).
- **Apple age rating (new questionnaire):** Cartoon or Fantasy Violence: **Infrequent or Mild**; everything else None/No (no realistic violence, sexual content,
  profanity, horror, gambling, contests, medical content, alcohol or drugs); Unrestricted Web Access: No; User-Generated Content: No; Messaging or chat: No.
  Expected rating **9+**. In-app controls, parental controls, age assurance: not needed.
- **Google Play content rating (IARC) answers:** category Game. Violence: yes, mild fantasy violence only (cartoon creatures called Murk are defeated by glims;
  no blood, no gore, no humans). Sexuality: no. Language: none. Controlled substances: no. Crude humour: no. Gambling or simulated gambling: no (coins and
  gems are earned, never bought, and there are no random paid rewards). Users can interact or exchange content: no (the leaderboard shows rank, a display
  name and a score; no chat, no free text). Users' location shared: no. Digital purchases: no. Unrestricted internet access: no. Expected result
  **PEGI 7, ESRB Everyone 10+ (fantasy violence), USK 6, IARC 7+ / ClassInd 10**, to be confirmed by the questionnaire.

### Google Play Data safety

- Collects data: **Yes, all of it optional** (nothing is collected unless the player turns on cloud save or signs in). **Shares data with third parties: No.**
  Firebase Authentication and Vercel host or process the data for ZyberStudio as service providers, which Play does not count as sharing.
- Data types collected (purpose for each: **App functionality** and **Account management**; not for ads, analytics, personalisation or fraud):
  - Personal info > **Email address** (Apple or Google sign-in only), **Name** (only if the provider sends it), **User IDs** (Firebase uid).
  - App activity > **Other actions** (cloud save of game progress; daily controls and scores). Alternative label if the owner prefers: App interactions.
  - Personal info > **Other info**: the profile picture link, if the provider sends one (a link, not the image).
- Not collected: location, financial info, health, messages, photos or videos, audio, files, contacts, calendar, web browsing, **device or other IDs**,
  app info and performance (no crash logs, no diagnostics).
- Security: **data is encrypted in transit** (HTTPS). **Users can request deletion: Yes**, in the app (Settings > Account > Delete account) and on the web
  (`https://mobile-games-backend.vercel.app/glimmerhorn/delete-account`); data that remains after deletion is described on that page.
  Independent security review: No. Committed to Play Families policy: No.
- Account creation: the app has an optional account (guest, Apple or Google), so Play requires the **account deletion URL** above.
- Privacy policy URL: `https://mobile-games-backend.vercel.app/glimmerhorn/privacy`.

### Apple App Privacy ("nutrition label")

- **Data used to track you: none.** (No tracking domains; the privacy manifest says `NSPrivacyTracking` false.)
- **Data linked to you**, purpose **App Functionality** only:
  - Contact Info > **Email Address**, **Name** (only after an Apple or Google sign-in).
  - Identifiers > **User ID**.
  - User Content > **Gameplay Content** (cloud save, daily controls and scores) and **Other User Content** (display name and profile picture link).
- **Data not linked to you:** none. **Data not collected:** everything else, including Usage Data, Diagnostics, Location, Purchases, Contacts.
- Privacy Policy URL as above; Support URL `https://mobile-games-backend.vercel.app/glimmerhorn/support`; marketing URL `.../glimmerhorn`.
- Sign in with Apple is offered next to Google (guideline 4.8), account deletion is in the app (guideline 5.1.1(v)).
- Export compliance: `ITSAppUsesNonExemptEncryption = false` is set (HTTPS only, no custom cryptography).

## Owner steps before submitting (manual)

1. Make sure `games-glimmerhorn-release` has the four signing secrets (done) and add `GOOGLE_SERVICES_JSON_BASE64`; run
   `gh workflow run game-apk.yml -f game=crowd-cannon -f variant=release` (after the PR merges, or `--ref` the branch) and download the signed `.aab`.
2. Play Console: create the app, enable Play App Signing with this upload key, add the Play signing SHA-1 and SHA-256 to the Firebase Android app, fill in
   Data safety, content rating and listing from this file, upload the AAB to internal testing first.
3. Apple: register the App ID `com.zyberstudio.games.glimmerhorn` with Sign in with Apple, create the app record, archive and upload from Xcode with the
   local plist (`cd apps-games/crowd-cannon && bun run cap:sync`, copy `GoogleService-Info.plist` into `ios/App/App/`, open `ios/App/App.xcodeproj`).
4. Store art: the feature graphic (`resources/feature-graphic.png`, 1024x500) exists. Phone screenshots (portrait) are not made yet; iOS needs 6.9-inch screenshots.
5. Run a trademark and store-name search for "Glimmerhorn" (open since Q1).
6. Real-device QA of what only a device shows: Google and Apple sign-in, back button, orientation lock, haptics, 60 fps with a full crowd (Q7).

## Open questions for the owner

| # | Question | Default taken |
|---|---|---|
| Q-N1 | **Developer entity.** ANSWERED (owner, R3): the publisher and developer name is **ZyberStudio** everywhere (stores, legal pages, docs); the Play developer account is the W3 Dev organisation account with the developer name ZyberStudio | ZyberStudio |
| Q-N1b | **Support mailbox.** The pages still use `support@games.w3dev.app`, which may not receive mail. Confirm it works or give a ZyberStudio address (one constant in `legal-page.tsx`, three lines in `docs-public/legal/glimmerhorn-privacy-policy.md`, and the store contact fields in `store/listing.md`) | Unchanged |
| Q-N2 | The existing generic `/arcade/*` pages, `/solitaire/privacy` and `docs-public/legal/arcade-privacy-policy.md` say "we never keep your email or name". The code keeps both for an Apple or Google sign-in (`users` table). The new Glimmerhorn page says so; the older pages should be corrected | Glimmerhorn page is accurate; others untouched |
| Q-N3 | iPhone only (no iPad screenshots) or iPhone and iPad like Merge Trails? ANSWERED (owner, R3): iPhone only | iPhone only |
| Q-N4 | The game has no way to enter a display name, so the leaderboard shows "Player" for everyone. Add a name field before launch (needs a small UI task and a profanity policy), or ship as is? ANSWERED (owner, R3): ship as is, everyone shows as "Player" | Ship as is; the policy states it |
| Q-N5 | Keep `/arcade/crowd-cannon/privacy` and `/support` alive (they say the same minus the sign-in detail) or redirect them to `/glimmerhorn/*`? | Left alone |
| Q-N6 | The environment is `games-glimmerhorn-release` although the workflow input is `crowd-cannon`; the workflow maps one to the other. Is that naming acceptable for future games (rename the folder later?) | Mapping in `game-apk.yml` |
| Q-N7 | Committing the public Google reversed client id in `Info.plist` (N11): acceptable? | Committed |
| Q-N8 | Age rating 9+ and Play target audience 13+: correct for this game? ANSWERED (owner, R3): yes | As drafted |
| Q-N9 | `GOOGLE_SERVICES_JSON_BASE64` is optional in CI and a missing value only warns. Should a Glimmerhorn release instead fail without it? | Warn |
| Q-N10 | Apple-only profiles cannot sign in on the Android app (N18). Acceptable, or add a web-based Apple flow in the Android shell later? | Hidden on Android |
