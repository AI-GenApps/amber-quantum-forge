---
epic: 15-ludo-launch
task: 30-analytics-and-install-attribution
status: in-progress
commit_scope: ludo
depends_on: [15-ludo-launch/26g-inventory-and-store-ui, 15-ludo-launch/26h-rewarded-ads-and-daily-rewards, 15-ludo-launch/27-release-hardening]
estimate: L
---

# Add product analytics, revenue events and install attribution for the paid UA test

## Goal

Make Ludo Vortex (Android) measurable for the first run of the
`paid-ua-test` playbook (`.claude/skills/paid-ua-test/SKILL.md`): Meta
app-install ads, India. The playbook's hard gate 2 needs three things that do
not exist today: **D1 retention per install cohort**, **ad + IAP revenue per
user**, and **install attribution by source / campaign / creative**. This task
adds Firebase Analytics, ad-impression and purchase revenue events, Play
Install Referrer user properties, and the Meta (Facebook) App Events SDK, all
behind seams that no-op when config is absent, plus the consent, policy and CI
changes that go with them.

This is a code and docs task. It does not buy ads or create campaigns (see Out
of Scope); the keys it needs are owner inputs (see "Owner inputs").

## Context

Verified 2026-12-17 against the tree:

- **No analytics or attribution package.** `apps-native/games/ludo/pubspec.yaml`
  has `firebase_core ^3.6.0`, `firebase_auth ^5.3.1`, `firebase_crashlytics
  ^4.1.3`, `cloud_firestore ^5.4.4`, `google_mobile_ads ^9.1.0` and
  `purchases_flutter ^8.2.1`. Nothing for Firebase Analytics, Meta or the Play
  Install Referrer.
- **Firebase init.** `Firebase.initializeApp()` is called with no options at
  `lib/src/net/ludo_firebase_gateway.dart:266`; native config comes from
  `google-services.json`, which is gitignored. CI decodes the secret
  `LUDO_GOOGLE_SERVICES_JSON` into `android/app/google-services.json` and
  deletes it afterwards (`.github/workflows/games-android-release.yml:97-115`,
  deleted at line 227). Keep this handling unchanged.
- **Crash reporter pattern to mirror.** `lib/src/telemetry/ludo_crash_reporter.dart`
  (~121, 159-169) defines an interface, a Firebase implementation that
  swallows its own failures, and a `NullCrashReporter`, chosen by whether
  Firebase initialized. The analytics service must follow the same shape.
- **A telemetry layer already exists, but it never leaves the device.**
  `lib/src/telemetry/ludo_telemetry.dart` (`LudoTelemetry`, tasks 12 and 26)
  records `ludo_onboarding_completed`, `ludo_onboarding_skipped`,
  `ludo_match_started`, `ludo_match_finished`, `ludo_turn_timed_out`,
  `ludo_settings_changed`, `ludo_room_created`, `ludo_room_joined`,
  `ludo_matchmaking_started`, `ludo_matchmaking_matched` and
  `ludo_bot_fill_triggered` through `platform_core`'s `TelemetrySink`
  (`apps-native/games/packages/platform_core/lib/src/telemetry.dart`). Its
  default sink is `MemoryTelemetrySink`, so no event reaches any backend. The
  right integration point is a **Firebase-backed `TelemetrySink`**, not a
  second event API. Note `sanitizeFields` in that file drops every field key
  not in a fixed allow-list (and `platform_core` is shared by the other five
  games), so new field keys must be added there additively or routed around it
  with a recorded reason. Task 26b noted there is no server-side emitter.
- **Keys and CI plumbing.** AdMob units come from `String.fromEnvironment`
  `LUDO_ADMOB_COIN_AD_UNIT_ID` / `LUDO_ADMOB_DIAMOND_AD_UNIT_ID`
  (`lib/src/net/ludo_ads_config.dart:25-28`); a release build with no unit
  disables ads (line 69). RevenueCat reads `REVENUECAT_API_KEY`
  (`lib/src/net/ludo_purchases_gateway.dart:33`). CI vars
  `LUDO_ADMOB_APP_ID`, `LUDO_ADMOB_COIN_AD_UNIT_ID`,
  `LUDO_ADMOB_DIAMOND_AD_UNIT_ID`, `LUDO_API_BASE_URL` and secret
  `REVENUECAT_API_KEY` are passed at workflow lines 121-131 (warn step) and
  162-168 (build step); `scripts/games/cli-build.ts` forwards them as
  `--dart-define` (and the AdMob app id to Gradle). These values were still
  unset on 2026-12-14 (task 29 provisions them).
- **Ad plumbing.** Rewarded ads sit behind `LudoRewardedAdSdk` /
  `LudoRewardedAdHandle` (`lib/src/net/ludo_ads_service.dart:129-160`), with
  the `google_mobile_ads` binding in `lib/src/net/ludo_google_ads_sdk.dart` and
  UMP outcomes in `LudoConsentOutcome` (`canRequestAds`, `consentDeclined`,
  `unavailable`). IAP sits behind `LudoPurchasesGateway.purchase`
  (`ludo_purchases_gateway.dart:60-141`).
- **Package / ids.** `applicationId` is `app.w3dev.ludo` (`.debug` and
  `.staging` suffixes for non-production builds).
- **Policy text that must change.** `docs-internal/gaming/ludo-data-safety.md`
  lines 80-81 and 96-97 say Firebase Analytics is NOT in the tree and not to
  declare analytics beyond the existing rows; lines 72-73 say the `AD_ID`
  permission is not declared in the app's own manifest (it merges in from the
  Google Mobile Ads SDK). Task 27 drafted the privacy policy in three copies
  that must stay in step: `apps/web/app/ludo/privacy/page.tsx`,
  `docs-internal/gaming/ludo-privacy-policy.md` and
  `docs-public/legal/ludo-privacy-policy.md`. The policy says the game is for
  ages 13 and over. The Play answer bank is
  `.agents/games/ludo-vortex/store-listing.md`.
- **Why now.** The playbook's gate 2 states "No Firebase Analytics,
  GameAnalytics or PostHog SDK exists in game code", so step 0 of the first
  ad test is instrumentation, verified on a device, before any spend.

## Design decisions (the plan; the implementer may adjust with a recorded reason)

1. **Seam, not SDK calls in screens.** Add `lib/src/telemetry/ludo_analytics.dart`:
   `abstract interface class LudoAnalytics` (`logEvent`, `setUserProperty`,
   `setConsent`, `setCollectionEnabled`), `FirebaseLudoAnalytics` (the only file
   importing `firebase_analytics`, swallows every failure, never throws) and
   `NullLudoAnalytics`. A factory picks Firebase only when Firebase initialized
   (same condition as `createLudoCrashReporter`). A `LudoAnalyticsTelemetrySink
   implements TelemetrySink` forwards existing `LudoTelemetry` events, so the
   task 12/26 event names are reused unchanged. Inject it like the crash
   reporter (constructor parameter on the app, default resolved at startup).
2. **Event taxonomy, at most 24 events, `snake_case`, `ludo_` prefix.** Reused
   (already defined): `ludo_onboarding_completed`, `ludo_onboarding_skipped`,
   `ludo_match_started`, `ludo_match_finished`, `ludo_turn_timed_out`,
   `ludo_room_created`, `ludo_room_joined`, `ludo_matchmaking_started`,
   `ludo_matchmaking_matched`, `ludo_bot_fill_triggered`,
   `ludo_settings_changed`. New: `ludo_session_started` (param
   `is_first_session`), `ludo_tutorial_step_completed` (`step`),
   `ludo_first_session_step` (`step`: home_reached, mode_chosen,
   first_roll, first_capture, match_finished, rematch_tapped, store_opened),
   `ludo_rewarded_ad_requested`, `ludo_rewarded_ad_shown`,
   `ludo_rewarded_ad_completed` (`placement`: coin or diamond),
   `ludo_purchase_started`, `ludo_purchase_completed` (`product_id`, `value`,
   `currency`), and `ludo_purchase_failed` (`reason`). Wallet events only if
   they come for free from existing controllers; otherwise skip. Firebase
   collects `first_open`, `session_start`, `app_remove`, `os_update` on its own,
   and `first_open` is what retention cohorts key on, so do not re-log them.
   `match_finished` carries `mode`, `result` (win/loss/abandoned) and
   `duration_seconds`; map the existing `ludo_match_finished` fields onto
   these, do not emit a duplicate event. Event names must not collide with
   Firebase reserved names (`ad_impression`, `purchase`, `in_app_purchase`,
   `first_open`, `session_start`, ...). Firebase limits: event names up to 40
   characters, 25 params per event, param values up to 100 characters.
3. **Ad revenue per user.** In `ludo_google_ads_sdk.dart` set `onPaidEvent` on
   each `RewardedAd` and forward through the seam to Firebase's standard
   `ad_impression` event with `value` (micros converted to units), `currency`,
   `ad_platform: admob`, `ad_source`, `ad_format: rewarded` and `ad_unit_name`.
   This is the event Firebase's AdMob-linked revenue reporting expects. The
   AdMob to Firebase link is an owner step. Without the link the event still
   lands in the Firebase export for per-user sums.
4. **IAP revenue, no double counting.** Take the price from RevenueCat's
   `StoreProduct` / `CustomerInfo` (`priceString` is not enough; use the numeric
   `price` and `currencyCode`) and log `ludo_purchase_completed` after a
   successful `LudoPurchasesGateway.purchase`. Firebase on Android may also
   emit its own automatic `in_app_purchase`. Decide on a device with a license
   tester account: open DebugView, buy one product, and record in this file
   whether `in_app_purchase` fired. If it fired, do NOT also log the standard
   `purchase` event, and read revenue totals from `in_app_purchase` while the
   custom event stays the per-product funnel step. If it did not fire, log
   standard `purchase` (with `value`, `currency`, `transaction_id`, `items`)
   alongside the custom event. Same rule for Meta: Meta's Android SDK can log
   purchases implicitly, so check Events Manager test events and keep exactly
   one `fb_mobile_purchase` per transaction. Record the outcome and why.
5. **Cohorts by install source.** Firebase retention cohorts need nothing
   beyond `first_open`. To split cohorts by campaign and creative, read the
   Play Install Referrer once per install (an `android_play_install_referrer`
   style package, or the equivalent platform channel; pick the maintained one
   compatible with the toolchain), parse `utm_source`, `utm_medium`,
   `utm_campaign`, `utm_content` and `utm_term` in a pure function
   `parseInstallReferrer(String)` in `lib/src/telemetry/ludo_install_referrer.dart`,
   and set user properties `install_source`, `install_campaign`,
   `install_content`. Firebase caps: user property names 24 characters, values
   36 characters, 25 properties per app, so truncate values to 36. Meta
   app-install ads often put an opaque (encrypted) blob in the referrer rather
   than a readable `utm_campaign`: keep the first 36 characters of `utm_content`
   or the raw referrer as a fallback and record what a real Meta test install
   actually produced. Persist a "referrer read" flag so it runs once, and do not
   block startup on it (timeout, then continue).
6. **Meta App Events.** Add the maintained Flutter wrapper for the Meta App
   Events SDK (e.g. `facebook_app_events`). Config comes from new build-time
   values `LUDO_META_APP_ID` and `LUDO_META_CLIENT_TOKEN`. The Android manifest
   needs the Facebook app id and client token meta-data (via manifest
   placeholders fed from Gradle properties or env, mirroring how
   `LUDO_ADMOB_APP_ID` reaches the manifest). With either value absent: the
   placeholders resolve to a harmless empty value, the SDK is not initialized,
   `NullMetaEvents` is used, and no exception escapes (debug, CI and local runs
   keep working). Create `lib/src/telemetry/ludo_meta_events.dart` with the same
   interface / real / null split. Meta logs app installs and activations
   itself once initialized; mirror only `ludo_match_finished` (as a
   `fb_mobile_level_achieved`-style or custom `match_completed`), the first
   completed tutorial, the first rewarded ad completed and purchases, so
   campaign optimization has signal without sending the whole stream.
7. **Consent and age.** Ludo is 13+. Analytics, advertising-ID and ad-related
   collection must follow the same gate as ads: nothing ad-related starts until
   the UMP outcome is `canRequestAds` (consent given or not required). Concretely:
   set Firebase default consent in the manifest to denied for
   `ad_storage`, `ad_user_data`, `ad_personalization`
   (`google_analytics_default_*` meta-data), then call `setConsent` after UMP;
   keep `analytics_storage` on for anonymous product analytics unless the owner
   decides otherwise (see Owner inputs); initialize the Meta SDK only after
   consent allows it (manifest `AutoInitEnabled` and `AutoLogAppEventsEnabled`
   false by default, enabled in code after consent), and call the Meta
   advertiser-tracking / advertising-ID collection switch to match. Where UMP
   is not required, treat that as allowed. The `AD_ID` permission stays merged
   in via Google Mobile Ads and Firebase Analytics; do not add it by hand, and
   confirm it in the merged manifest. No event param, user property or user id
   may carry a display name, email, Firebase UID or token: use the anonymous
   Firebase app instance id only, and never call `setUserId`.
8. **CI.** In `.github/workflows/games-android-release.yml` pass
   `LUDO_META_APP_ID` (`vars.`) and `LUDO_META_CLIENT_TOKEN` (`secrets.`) in
   both the "Check production build config (ludo)" step (add them to the
   warning loop, lines ~129-131) and the "Build signed Android artifact" step
   env, and teach `scripts/games/cli-build.ts` to forward them as
   `--dart-define` and Gradle properties, exactly like the AdMob values. A missing
   value warns and never fails the build. Do not touch the `google-services.json`
   write, validate or delete steps.

## Implementation Checklist

- [x] Add `firebase_analytics` (the release compatible with
  `firebase_core ^3.6.0`, resolve with `flutter pub add` and commit the lockfile
  change), the Play Install Referrer package and the Meta App Events package to
  `apps-native/games/ludo/pubspec.yaml`; run `flutter pub get` and fix any
  resolution conflict with the existing Firebase 3.x line without bumping
  Firebase major versions.
- [x] Create `lib/src/telemetry/ludo_analytics.dart`: `LudoAnalytics`,
  `FirebaseLudoAnalytics`, `NullLudoAnalytics`, a `createLudoAnalytics` factory
  keyed on Firebase init success, and `LudoAnalyticsTelemetrySink` that forwards
  `TelemetryEvent`s (event name plus sanitized fields) to the service.
- [x] Extend `platform_core`'s `sanitizeFields` allow-list additively for the
  new field keys (`mode`, `result`, `duration_seconds`, `is_first_session`,
  `step`, `placement`, `product_id`, `value`, `currency`, ...) or document why
  Ludo's sink bypasses it; add a `platform_core` test, and run the other five
  games' tests since the package is shared.
- [x] Wire the sink into `LudoTelemetry`'s production construction in
  `lib/src/app.dart` and the two other construction sites
  (`ludo_online_client.dart:108`, `ludo_preview_online.dart:110`) so release
  builds emit events and tests still default to `MemoryTelemetrySink`.
- [x] Add the new `LudoTelemetry` methods (`sessionStarted`,
  `tutorialStepCompleted`, `firstSessionStep`, `rewardedAd*`, `purchase*`) and
  call them from the existing seams: app start, onboarding / tutorial, match
  start and finish, `LudoAdsService`, `LudoPurchasesGateway` callers. Do not
  put analytics calls inside widgets' build methods.
- [x] Add `ludo_install_referrer.dart` with the pure `parseInstallReferrer`, a
  `LudoInstallReferrerReader` seam over the plugin and a once-only
  `applyInstallAttribution` that sets `install_source`, `install_campaign`,
  `install_content` user properties (values truncated to 36).
- [x] Add `onPaidEvent` handling in `ludo_google_ads_sdk.dart` and forward to
  `LudoAnalytics` as the custom `ludo_ad_revenue` event (not `ad_impression`,
  which Firebase logs itself once AdMob is linked) with value, currency,
  platform, source, format and unit name.
- [ ] Log the IAP revenue event per design decision 4; run the DebugView check
  (owner/device step) and record in this file whether Firebase's automatic
  `in_app_purchase` fired and which single revenue event the code keeps.
- [x] Add `ludo_meta_events.dart` (`LudoMetaEvents`, real and null
  implementations), the manifest placeholders and Gradle plumbing for
  `LUDO_META_APP_ID` / `LUDO_META_CLIENT_TOKEN`, and the mirrored events. With
  either value unset the SDK is never initialized.
- [x] Add consent wiring: manifest default consent entries, `setConsent` and the
  Meta enable switch driven by the existing `LudoConsentOutcome`; initialize
  analytics collection only after Firebase init, and respect a debug-build
  switch so developer runs do not pollute production data (debug builds use
  DebugView, not the production stream, or collection is off unless a
  `--dart-define=LUDO_ANALYTICS_DEBUG=true` is passed).
- [ ] Update `.github/workflows/games-android-release.yml` and
  `scripts/games/cli-build.ts` for the two Meta values (design decision 8); add
  a test for the new forwarding in the existing cli-build test file if one
  covers the AdMob values.
- [ ] Update `docs-internal/gaming/ludo-data-safety.md` (replace the "not in the
  tree" statements at lines 80-81 and 96-97, add Analytics rows for
  App activity, App info and performance, and Device or other IDs, shared with
  Google (Firebase Analytics) and Meta for Analytics and Advertising or
  marketing, fix the `AD_ID` wording at lines 72-73, extend "SDK check" with the
  new SDKs and a re-run note), the three privacy policy copies (add Firebase
  Analytics, the install referrer, ad-revenue events and the Meta SDK, what is
  and is not sent, and how to opt out via the consent form), and the answer bank
  `.agents/games/ludo-vortex/store-listing.md`. Policy and Data safety wording
  needs owner approval before it is live (see Owner inputs).
- [ ] Add a short `docs-internal/architecture/analytics.md` section (or a
  `docs-internal/gaming/ludo-analytics.md` note) listing the event table, the
  user properties, how to read D1 by install cohort and per-user revenue, and the
  Firebase and Meta owner setup; link it from the paid-ua-test skill's gate 2
  note only if that skill is edited by the owner in a separate change.
- [x] Record the decision (and the double-count outcome) in
  `.agents/games/ludo-vortex/decisions-log.md` in the same commit.
- [x] Tests (listed under Files Touched), `flutter analyze`, `flutter test`.

### Implementation notes (app-code half, 2026-12-18; review fixes 2026-12-19)

Status: the app code, tests and manifest are done; **everything that needs a
device, a Firebase project, a Meta app or a Play license tester is still open**
(the IAP checklist item above is deliberately left unticked; CI, docs and
policy items belong to the other half of this task).

Done and verified without a device: `flutter analyze` clean; `flutter test` in
`apps-native/games/ludo` 1266 passed, 14 skipped; `platform_core` 25 passed;
`bun test scripts/games` 220 passed; the other games and rules packages pass
(merge_relay 480, meme_court 10, pocket_biome 13, sixty_second_heist 13,
snapquest 25, biome_rules 5, heist_rules 10, ludo_rules 65, merge_rules 45);
`flutter build apk --debug` builds with no `google-services.json`, with or
without Meta ids.

Merged manifests (debug APK, and the production release main manifest from
`processReleaseMainManifest`): `AD_ID` (`com.google.android.gms.permission.AD_ID`)
declared once; no `FacebookInitProvider` (removed with `tools:node="remove"`,
so the Meta SDK cannot start at process launch); no
`ACCESS_ADSERVICES_CUSTOM_AUDIENCE` (removed: Ludo is 13+ and builds no custom
audiences); Facebook meta-data present but empty without ids (`fb`, empty
token) with AutoInit / AutoLogAppEvents / AdvertiserIDCollection /
AutoLogMetaData all false; Firebase `firebase_analytics_collection_enabled` and
the three `google_analytics_default_*` consent keys false; no location,
contacts or storage permission. With dummy ids the debug manifest carried
`fb<id>` and the client token. The Meta SDK is pinned: `facebook-core` is
`strictly 19.1.0` in `android/app/build.gradle.kts` (the plugin asks for
`[19.0,20.0)`); bump it deliberately together with a manifest re-check.

Consent (the gate). UMP's `canRequestAds()` is also true after the player
completed the form and REFUSED (status `obtained`), so it is used for ad
requests only. The analytics gate (`LudoAdConsentGate`) is driven by the raw
UMP status (`LudoUmpStatus`, read through `LudoRewardedAdSdk.umpStatus()` after
each consent check) and opens ONLY for `notRequired`. For `obtained`,
`required`, `unknown` or an unreadable status it stays closed, and a later
status that is no longer `notRequired` closes it again (Firebase ad consent
denied, Meta auto-logging and advertiser-ID collection off). No TCF string is
parsed. Consequence: where consent is not required (India) Firebase ad consent,
Meta and the referrer read start about a second after first launch, if ads are
configured. In the EEA/UK, and for anyone who ever sees the form, the ad
signals never start (a player who accepted personalised ads is treated the same
as one who refused, until TCF parsing exists). Firebase analytics events
themselves (`analytics_storage`) are unaffected.

Deviations and decisions (recorded in `decisions-log.md`):

- **Sink wiring.** Production `main` sets `LudoTelemetry.defaultSinkFactory`
  instead of editing `app.dart`, `ludo_online_client.dart` and
  `ludo_preview_online.dart`; tests still default to `MemoryTelemetrySink`.
- **Allow-list.** `platform_core` gained `currency`, `is_first_session`,
  `placement`, `product_id`, `result`, `step`, `value` only. The legacy
  `action` / `rule_version` / `score` / `ticks` fields are renamed to
  `mode` / `setting` / `ruleset` / `seat_count` / `seat_target` /
  `duration_seconds` / `search_seconds` inside the Ludo sink, with its own
  registry that drops any unregistered event or key.
- **`ludo_bot_fill_triggered`** has no client emitter (the server records
  `bot_filled`), so it is not in the client registry.
- **`ludo_match_finished` result `abandoned`** is emitted once when the player
  confirms Quit on a live online match (`_quitOnlineMatch`, server-side
  forfeit); the later server-side `finished` view does not count again. A
  local match (vs Computer / Pass N Play) is saved after every move and offered
  as "Resume match", so its Quit is NOT an abandonment and records nothing.
- **Ad revenue event** is the custom `ludo_ad_revenue` (never `ad_impression`,
  which Firebase logs by itself once AdMob is linked, so a manual one would
  double count). `google_mobile_ads` 9.1.0 documents `onPaidEvent` as available
  to allowlisted accounts only, so it may never fire until AdMob enables it.
- **`ludo_rewarded_ad_shown`** fires from the SDK's
  `onAdShowedFullScreenContent`, not before `show()`.
- **Ordering.** Startup awaits `setCollectionEnabled` and the initial
  `setConsent` (each capped at 5 s, fire-and-forget from `main`, so startup is
  never delayed) before replaying the buffered events; later consent changes
  run strictly in order per consumer (Firebase, Meta).
- **Quit is not a finish.** An `abandoned` match is neither mirrored to Meta as
  `match_completed` nor counted as the first-session `match_finished` step, so
  a later real finish still counts.
- **A stuck native consent call** (Firebase `setConsent`, Meta start) times out
  after 10 s for the purposes of later changes: a later denial is sent at once,
  and when the late call completes the newest wish is sent again, so a late
  allow can never win over a newer deny. Meta's start re-checks the newest wish
  before every enabling step. The analytics-only UMP status read is never awaited
  by the ad flow.
- **Referrer.** Only `utm_source`, `utm_campaign` and `utm_content` are stored
  (values cut to 36 characters). A value that is Meta's encrypted JSON payload,
  a click identifier (gclid, fbclid, gbraid, wbraid, ...) or a long random token
  is stored as the literal `opaque` (the JSON rule needs `{` or `[{` / `["`, so
  `[IN] Ludo App Installs Dec` stays readable; the random-token rule exempts
  names made of three or more `_`/`-`/space separated words, and hex strings,
  UUIDs and double-encoded payloads are caught); with no utm key nothing is
  stored; there is no raw-referrer fallback. The read happens only after the gate opens.
- **Consent signals.** `ad_storage` and `ad_user_data` are granted only while
  the gate is open; `ad_personalization` is never granted; `analytics_storage`
  stays on. UMP `notRequired` is the proxy for Meta consent although Meta is not
  a UMP vendor.
- **Packages.** `firebase_analytics ^11.6.0` (same Firebase BoM as the other
  firebase plugins, no major bump), `play_install_referrer ^0.6.0` (compileSdk
  36, minSdk 16; preferred over `android_play_install_referrer` 0.4.0, last
  released 2024), `facebook_app_events ^0.35.0` (native `facebook-core`
  19.1.0). The shared `apps-native/games/pubspec.lock` changed additively.
- **Permissions.** `BIND_GET_INSTALL_REFERRER_SERVICE` comes from the
  measurement and install-referrer libraries; the other ad-services permissions
  and `AD_ID` were already merged from Google Mobile Ads.
- **First session.** The first-session flag reads true once for an install
  updated from a pre-task-30 build, because no state file exists yet.
- **iOS.** `Info.plist` gained Firebase-collection-off, default-consent-denied
  and `FacebookAutoInit/AutoLogAppEvents/AdvertiserIDCollection/AutoLogMetaData`
  false keys, because the `facebook_app_events` iOS plugin initializes the SDK
  at plugin registration and throws in debug without an app id. They must stay:
  `test/telemetry/ludo_platform_config_test.dart` fails if they change. Dart
  never starts Firebase Analytics or Meta on iOS. `ios/Podfile.lock` was
  refreshed with `pod install --no-repo-update` (85 added lines: Facebook SDK
  19.0.0 pods, Firebase Analytics 11.15.0 pods and their dependencies; no
  existing pod changed); the Xcode project edits that CocoaPods integration
  made were reverted. The iOS app was not built or run.
- **CLI.** `games:build` and `games:run` forward `LUDO_ANALYTICS_DEBUG`,
  `LUDO_FIREBASE_LOG_PURCHASE` and `LUDO_META_LOG_PURCHASE` (Ludo only, only
  when set, only `true` / `false`), and both redact secret dart-defines from a
  failure.

Follow-up (out of scope): Meta's install referrer carries encrypted campaign
data that needs server-side decryption (Meta's Install Referrer decryption
key), so Firebase can only separate Meta installs from other installs, not
campaigns or creatives. Creative-level cohorts need a server-side step or the
Meta Ads reporting export.

### Revenue double counting (design decision 4): UNVERIFIED

Not verified on a device. Chosen default, the one least likely to double count:

- Firebase: the code logs only the custom `ludo_purchase_completed` (with
  `value` and `currency`) and does **not** log the standard `purchase` event.
  If the license-tester DebugView check shows that Firebase's automatic
  `in_app_purchase` does not fire, build with
  `--dart-define=LUDO_FIREBASE_LOG_PURCHASE=true` to log exactly one `purchase`.
- Meta: the Android SDK logs purchases implicitly and has no client switch
  (only the server-side "log in-app events automatically" setting in the Meta
  dashboard, and `AutoLogAppEventsEnabled`, which would also disable
  activation). The explicit mirror is therefore **off** by default
  (`--dart-define=LUDO_META_LOG_PURCHASE=true` turns it on). Check Events
  Manager test events with one purchase, then enable the mirror only if no
  `fb_mobile_purchase` arrived.
- Exactly one purchase code path exists (`LudoIapState.buy` on success); cancel,
  restore and the sync retry log nothing extra. This is covered by tests.
- Ad revenue is the separate custom `ludo_ad_revenue`, so it never collides with
  Firebase's automatic `ad_impression`.

Still needs a device or an owner (not done here): DebugView check of
`first_open`, `ludo_session_started`, match events and `ludo_ad_revenue`;
referrer user properties after a referrer install (what a real Meta install
produces); `first_open` behaviour when collection is enabled late; one
license-tester purchase in Firebase and Meta; Meta test events for install
and `match_completed`; a release build with Meta ids unset on a device.

## Files Touched (expected)

- `apps-native/games/ludo/pubspec.yaml` and `pubspec.lock`
- `apps-native/games/ludo/lib/src/telemetry/ludo_analytics.dart` (new)
- `apps-native/games/ludo/lib/src/telemetry/ludo_install_referrer.dart` (new)
- `apps-native/games/ludo/lib/src/telemetry/ludo_meta_events.dart` (new)
- `apps-native/games/ludo/lib/src/telemetry/ludo_telemetry.dart` (new methods)
- `apps-native/games/ludo/lib/src/app.dart`, `lib/src/net/ludo_online_client.dart`,
  `lib/src/net/ludo_preview_online.dart` (sink wiring)
- `apps-native/games/ludo/lib/src/net/ludo_google_ads_sdk.dart`,
  `ludo_ads_service.dart` (paid and shown / completed events)
- `apps-native/games/ludo/lib/src/net/ludo_purchases_gateway.dart` and its
  callers in `lib/src/state/` (purchase events)
- `apps-native/games/ludo/lib/main.dart` (startup order: Firebase, consent,
  analytics, referrer)
- `apps-native/games/ludo/android/app/src/main/AndroidManifest.xml` and
  `android/app/build.gradle.kts` (Meta ids, default consent, placeholders)
- `apps-native/games/packages/platform_core/lib/src/telemetry.dart` and its test
- `.github/workflows/games-android-release.yml`, `scripts/games/cli-build.ts`
- `apps-native/games/ludo/test/telemetry/ludo_analytics_test.dart`,
  `ludo_install_referrer_test.dart`, `ludo_meta_events_test.dart` (new) and
  affected existing tests
- `docs-internal/gaming/ludo-data-safety.md`,
  `docs-internal/gaming/ludo-privacy-policy.md`,
  `docs-public/legal/ludo-privacy-policy.md`,
  `apps/web/app/ludo/privacy/page.tsx`
- `docs-internal/architecture/analytics.md` or `docs-internal/gaming/ludo-analytics.md`
- `.agents/games/ludo-vortex/store-listing.md`, `decisions-log.md`
- `tasks/epics/15-ludo-launch/STATUS.md` (mark this task when done)

## Acceptance Criteria

- `flutter analyze` and `flutter test` pass in `apps-native/games/ludo`; the
  `platform_core` tests and the other five games' tests still pass; `bun run
  check` passes at the repo root.
- Analytics seam: tests prove that `LudoAnalyticsTelemetrySink` forwards each
  reused and new event with the exact name and params listed in the taxonomy,
  that `NullLudoAnalytics` absorbs every call, and that a throwing Firebase
  implementation never propagates an exception to the caller.
- A debug build on a physical device with the debug switch on shows
  `first_open`, `ludo_session_started`, `ludo_match_started`,
  `ludo_match_finished` and a rewarded-ad `ludo_ad_revenue` event with `value`,
  `currency` and `ad_platform` in Firebase DebugView (AdMob's own
  `ad_impression` may also appear once AdMob is linked; the two are never
  added).
- The install referrer user properties `install_source`, `install_campaign` and
  `install_content` appear in DebugView after a test install that carries a
  referrer, installed from a Play internal-test link with `&referrer=` (an
  `adb` install-referrer broadcast does not reach the Play Install Referrer
  service, so it is not a valid test), and `parseInstallReferrer` has unit
  tests for: normal utm string, URL-encoded values, missing keys, empty string,
  oversized values (truncated to 36), Meta-style encrypted content and click
  ids (stored as `opaque`), readable names with brackets, words and dates
  (kept), and no raw-referrer fallback.
- One license-tester purchase produces exactly one revenue event in Firebase
  and exactly one purchase event in Meta test events; the chosen approach and
  the observed behavior are recorded in this task file.
- Meta Events Manager "Test events" receives the install / app-activate event
  and the mirrored `match_completed` event from a device build with real Meta
  ids.
- A release build with `LUDO_META_APP_ID` and `LUDO_META_CLIENT_TOKEN` unset
  builds, launches and plays a match without crashing and without
  initializing the Meta SDK (covered by a unit test of the null path and one
  device or integration check); CI shows a warning, not a failure.
- Consent: with UMP consent refused (or the form not yet answered), no
  ad-related Firebase consent signal is granted and the Meta SDK stays
  uninitialized; this is covered by a test on the consent controller.
- No event param or user property contains a display name, email, Firebase UID,
  token or free text; a test iterates every event the code can emit and asserts
  the key set against an allow-list.
- The merged release manifest still declares `AD_ID` exactly once and no
  location, contacts or storage permission.
- `ludo-data-safety.md`, the three privacy-policy copies and the store-listing
  answer bank no longer say Firebase Analytics is absent, and they describe
  Firebase Analytics, the install referrer and the Meta SDK consistently; the
  hosted policy text is marked "pending owner approval" until the owner
  approves it.
- Design decision 4's double-count outcome is recorded in
  `.agents/games/ludo-vortex/decisions-log.md`.

## Verification

- `bun run games:format -- --check`
- `bun run games:analyze -- --app ludo`
- `bun run games:test -- --app ludo`
- `bun run games:test -- --app platform_core` (shared package; plus the other
  games' analyze and test, since `sanitizeFields` is shared)
- `bun run games:validate -- --strict`
- `bun run check`
- Manifest check on a release AAB or APK: `aapt2 dump xmltree` (or the
  Gradle merged manifest) shows `AD_ID` once and the Meta placeholders resolved
  or empty.
- Device (owner or haiku device agent, physical device only): build a debug
  build with `bun run games:run -- --app ludo --device-id <physical-id>`, enable
  DebugView with `adb shell setprop debug.firebase.analytics.app
  app.w3dev.ludo.debug`, play one local match, watch one rewarded ad, run one
  license-tester purchase, and capture DebugView and Meta Test events
  screenshots under `.agents/resources/<date>/ludo-vortex-analytics/`.

## Owner inputs (only the owner can provide these)

1. **AdMob and RevenueCat values from task 29.** Set the CI variables and secret
   (`LUDO_ADMOB_APP_ID`, `LUDO_ADMOB_COIN_AD_UNIT_ID`,
   `LUDO_ADMOB_DIAMOND_AD_UNIT_ID`, secret `REVENUECAT_API_KEY`, and
   `LUDO_API_BASE_URL`) in the `games-ludo-release` environment, per task 29
   and `docs-internal/gaming/ludo-revenuecat-admob-runbook.md`. Without them a
   release build has no ads and no store, so ad and IAP revenue cannot be
   measured. Do not duplicate those steps here.
2. **Enable Google Analytics in the Firebase project** (Project settings,
   Integrations) so `google-services.json` carries the analytics app id, then
   re-download `google-services.json`, re-encode it and update the
   `LUDO_GOOGLE_SERVICES_JSON` secret. Enable data collection for the Android
   app, and (optional but recommended) link BigQuery export for per-user
   revenue queries.
3. **Link AdMob to Firebase** (AdMob app settings, Linked services) so ad
   revenue shows in Firebase and on user cohorts.
4. **Create a Meta developer app for `app.w3dev.ludo`** (Android platform, Play
   package name, launcher activity class, and the release and debug key hashes
   from the upload and signing keystores). Provide the Meta app id as the CI
   variable `LUDO_META_APP_ID` and the client token as the secret
   `LUDO_META_CLIENT_TOKEN`. Also add the app to the ad account and mark the
   app-install optimization event settings in Events Manager.
5. **Approve the policy and Data safety changes**: the privacy-policy text
   (Firebase Analytics, install referrer, Meta SDK), the Data safety answers
   (Analytics and Advertising or marketing purposes, shared with Google and
   Meta), and publish them before the build with the new SDKs reaches users.
6. **Decide the consent default and age handling**: whether `analytics_storage`
   (anonymous, non-advertising product analytics) is on by default outside UMP
   regions, and whether to add a neutral age screen for under-18 handling; the
   task implements the owner's choice, defaulting to "ad-related collection only
   after UMP allows it".
7. **Run the device checks**: Firebase DebugView, Meta Events Manager test
   events, the license-tester purchase and the referrer test install on a
   physical Android device (record model, serial and Android version).
8. **Approve ad spend separately**: the paid test itself needs explicit owner
   approval of budget, geo, dates and creatives per `paid-ua-test` gate 1.

## Out of Scope

- Buying ads, creating or editing Meta campaigns, budgets or creatives. That
  needs the owner's explicit approval per `paid-ua-test` gate 1.
- iOS: ATT prompt, SKAdNetwork and the iOS SDK setup (the test is Android-first).
- Server-side analytics, server-to-server (Conversions API) events and a
  backend event emitter.
- Dashboards, funnels in Looker Studio or BigQuery views, and the D1 reading
  worksheet (the playbook's `references/worksheet.md` covers that).
- Other games in the workspace; changing `platform_core` beyond the additive
  allow-list entries.
- Store submission or any change to the Play listing beyond the Data safety
  and policy text above.

## Commit message

`feat(ludo): add analytics, revenue events and install attribution for the paid UA test [15-ludo-launch/30]`
