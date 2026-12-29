---
title: Ludo Vortex Data Safety draft
description: Google Play Data safety answers for Ludo Vortex as saved in Play Console on 2026-12-14, covering purchases, advertising ID, accounts, Firebase Analytics, install referrer and the Meta SDK.
---

<Warning>
**Pending owner approval (task 30).** The analytics, install-referrer and Meta
rows below describe the build that task 30 adds. They are NOT saved in Play
Console. The owner must approve this wording, re-save the Data safety form and
publish the matching privacy policy **before** a build containing these SDKs
reaches players: the hosted policy at `/ludo/privacy` must be live first. The
policy page and its public mirror
(`apps/web/app/ludo/privacy/page.tsx`, `docs-public/legal/ludo-privacy-policy.md`)
are held back for a separate PR that waits for owner approval, because
`apps/web` deploys from `main`. Until then the 2026-12-14 saved answers are what
Play shows.
</Warning>

The Play Console **Data safety** form and the Advertising ID declaration were
saved on 2026-12-14 (see "Submitted 2026-12-14" at the end). Those saved
answers replace the earlier draft wherever they differ. Task 27 added crash
reporting (Firebase Crashlytics) and re-verified the SDK list against the
merged release manifest and the resolved dependency tree (see "SDK check"
below). Task 26i first created this file because task 27 had not yet; task 27
extended it rather than recreating it.

Companion: [`ludo-privacy-policy.md`](ludo-privacy-policy.md) (the hosted
policy text must match these answers) and
[`ludo-content-rating.md`](ludo-content-rating.md).

## Data flows this app actually has

| Flow | Source | Data |
|---|---|---|
| Guest, Apple and Google sign-in | Firebase Auth (`firebase_auth`), `sign_in_with_apple` (iOS), `google_sign_in` | anonymous Firebase UID; email, name, profile picture URL and provider account id only if the player links Apple or Google (stored in the platform `users`/`auth` rows) |
| Game session | `POST /api/games/ludo/...` | a game token whose subject is the player id; match commands and results. The avatar chosen at onboarding stays on the device (`LudoProfileSettings`). The display name is sent only when the player creates or joins a private room (`display_name`), where friends see it; quick-match seats show generated names and avatars (humans and AI opponents alike); the server stores `displayNameCache: null` |
| Wallet and progression | server-authoritative store (task 26b) | coin/diamond balances, ledger entries, XP and level, inventory, daily reward streak |
| Purchases | RevenueCat SDK (`purchases_flutter`) and Google Play Billing; RevenueCat webhook to the API | store receipts handled by Google and RevenueCat; purchase history (product id, time, order id, refund state) keyed to the player id |
| Rewarded ads | Google Mobile Ads SDK (`google_mobile_ads`) with UMP consent | advertising ID (GAID), coarse device and ad-interaction data, ad impressions; SSV callback carries the player id as `user_id` |
| Online realtime | Firestore match views | match state keyed by match id and opaque per-match seat ids; seat names are generated personas, or the players' own names in a private room; no Firebase UID is in the view (access is a per-uid `access/{uid}` document the client cannot read) |
| Crash reports | Firebase Crashlytics (`firebase_crashlytics`), release builds with Firebase config only | uncaught Dart and platform errors with stack traces, device model and OS version, app version and an app installation id; no user id, name or custom keys are set |
| Product analytics (pending owner approval) | Firebase Analytics (`firebase_analytics`) | `LudoTelemetry` events (names and allow-listed params such as mode, ruleset, result, step, placement, counts), plus Firebase's automatic events (`first_open`, `session_start`, app updates, OS updates). Identified by the anonymous Firebase **app instance id** only. `setUserId` is never called. No display name, email, Firebase UID or token is in any event or user property. Once `ad_storage` is granted (see Consent) Firebase Analytics also collects the advertising ID |
| Ad revenue (pending owner approval) | Google Mobile Ads paid event (`onPaidEvent`), logged as the custom Firebase event `ludo_ad_revenue` | ad value and currency, ad platform (AdMob), ad source, ad format (rewarded) and ad unit name; no player id. Recorded on AdMob's paid event even if the ad is closed early. If AdMob is linked to Firebase, Firebase also logs its own `ad_impression`; the two are never summed |
| Purchase events (pending owner approval) | RevenueCat price data, logged to Firebase | `ludo_purchase_completed`: product id, numeric price (value) and currency. `ludo_purchase_failed`: product id and a reason code (not sent when the player cancels). The explicit purchase mirror to Meta is off by default (`LUDO_META_LOG_PURCHASE`); Meta's own automatic purchase logging is controlled in the Meta dashboard |
| Install source (pending owner approval) | Google Play Install Referrer, read once per install, only where the Google consent check says consent is not required | only `utm_source`, `utm_campaign` and `utm_content` from the install link, stored as Firebase user properties `install_source`, `install_campaign`, `install_content` (each cut to 36 characters). Encrypted Meta payloads and click identifiers are replaced by the word `opaque`; there is no raw fallback. Firebase's own SDK also reads the install referrer for its install measurement, and the Meta SDK sends the install referrer to Meta |
| Meta App Events (pending owner approval) | Meta (Facebook) SDK, only when `LUDO_META_APP_ID` and `LUDO_META_CLIENT_TOKEN` are set at build time, ads are configured, and the Google consent check says consent is not required | Meta's automatic app install, app launch and (depending on Meta dashboard settings) in-app purchase events, the install referrer, advertising ID and device identifiers, device and app information, IP address, plus mirrored events: match completed, first tutorial completed, first rewarded ad completed (and purchase only if `LUDO_META_LOG_PURCHASE` is on). Where consent is required it never starts, whether the player accepts or refuses; with either build value missing it never starts |
| Consent (pending owner approval) | Firebase consent settings and Google consent check (UMP) | `ad_storage`, `ad_user_data` and `ad_personalization` are denied by default in the manifest. They stay denied, the Meta SDK stays off and the referrer is not read by the app wherever the consent check says consent is required, whatever the player answers (accept or refuse). Where it says consent is not required, `ad_storage` and `ad_user_data` are granted, the Meta SDK starts and the referrer is read. `ad_personalization` is never granted. Ads must be configured in the build, or the consent check never runs and none of this starts. `analytics_storage` stays on (anonymous product analytics). There is no in-app switch to turn analytics off |

## Data types

Play's categories, with the answers to give. "Collected" means leaves the
device; "Shared" means transferred to a third party other than a service
provider acting on our behalf (Google's definition), so processing by
RevenueCat and Firebase on our behalf is not "sharing", while AdMob's use of
the advertising ID for ads is.

| Category / type | Collected | Shared | Optional | Purpose | Notes |
|---|---|---|---|---|---|
| Location: Approximate location | Yes | Yes | Yes | Advertising or marketing, Analytics, Fraud prevention/security/compliance | IP address sent to AdMob on rewarded-ad requests. Precise location is not collected |
| Personal info: Name | Yes | No | Yes | Account management, App functionality | when the player links Google or Apple: the provider's account name. Since epic 33 the player-chosen display name is now sent to the server when the player creates or joins a private room, so App functionality was added in Play Console on 2026-12-18. Still to do: the App Store privacy details before an iOS release |
| Personal info: Email address | Yes | No | Yes | Account management | only when the player links Apple or Google (the profile picture URL stored with the link has no separate Play category) |
| Personal info: User IDs | Yes | **Yes** | No (required) | App functionality, Account management, Fraud prevention | Firebase UID and game subject; sent to RevenueCat as the app user ID and to AdMob in the SSV callback. Shared for App functionality and Fraud prevention |
| Financial info: Purchase history | Yes | **Yes** | Yes (only if the player buys) | App functionality, Fraud prevention | product ids, order ids, times, refund state via RevenueCat / Play Billing. Shared for App functionality. **Pending owner approval:** completed-purchase product id, value and currency are also sent to Firebase Analytics, and to Meta when Meta's own automatic purchase logging is on or the optional purchase mirror (off by default) is switched on (Analytics and Advertising or marketing) |
| App activity: App interactions | Yes | **Yes** | Yes | Analytics, Advertising or marketing, Fraud prevention | AdMob ad events. Shared for the same purposes. **Pending owner approval:** also Firebase Analytics events (screens, sessions, match, tutorial, ad and purchase events), install source user properties, and the Meta App Events listed above; shared with Google (Firebase) and Meta for Analytics and Advertising or marketing. Because analytics has no in-app off switch, re-save this row as **Optional: No** |
| App activity: Other actions | Yes | No | No | App functionality, Fraud prevention, Analytics | gameplay, wallet, rewards and progression recorded by the server |
| App info and performance: Crash logs | Yes | **Yes** | No | App functionality, Analytics | Firebase Crashlytics. Shared for Analytics and Fraud prevention |
| App info and performance: Diagnostics | Yes | **Yes** | No | App functionality, Analytics | Crashlytics device and session diagnostics. Shared for Analytics and Fraud prevention. **Pending owner approval:** also Firebase Analytics device and app information (model, OS and app version, language, session statistics) and the same kinds of device and app information the Meta SDK sends. Shared with Google and Meta for Analytics |
| Device or other IDs | Yes | **Yes** | No | App functionality, Analytics | Firebase installation ID, advertising ID and app set ID. Shared for Advertising or marketing, Analytics and Fraud prevention. **Pending owner approval:** also the Firebase Analytics app instance id and the Meta SDK's device identifiers and advertising ID (Firebase's advertising ID collection and Meta only where the Google consent check says consent is not required). Shared with Google and Meta for Analytics and Advertising or marketing |

Ephemeral (processed and not stored): **No** for every row.

Not collected (saved answers): precise location, address, phone number,
financial payment info, health, messages, photos or videos, audio, files,
calendar, contacts, in-app search, installed apps, other user-generated
content, web browsing history. Card and billing details are handled entirely
by Google Play and never reach the app or server.

Notes on the pending Analytics, install referrer and Meta rows (task 30):

- **How Google and Meta describe their SDKs, checked 2026-12-18.** Neither
  vendor tells developers how to tick "Shared" in Play's form, so the answers
  above are our reading, in the same over-disclosing direction as the 2026-12-14
  decisions for Crashlytics and RevenueCat. Sources:
  - Firebase, Google Play data disclosure: https://firebase.google.com/docs/android/play-data-disclosure
    (for Analytics it points to the Google Analytics page below).
  - Google Analytics for Firebase, what the SDK collects: https://support.google.com/analytics/answer/11593727
    (and the disclosure page https://support.google.com/analytics/answer/11582702).
    Collected by default: app instance id, Android Advertising ID, coarse
    location from the masked IP address, in-app purchase and subscription events,
    screen views and sessions, device and browser information.
  - Firebase, configure data collection on Android (consent and collection flags):
    https://firebase.google.com/docs/analytics/android/configure-data-collection.md.txt
  - Meta, App Events for Android (automatic install, launch and purchase events;
    `AutoInitEnabled`, `AutoLogAppEventsEnabled`, `AdvertiserIDCollectionEnabled`):
    https://developers.facebook.com/docs/app-events/getting-started-app-events-android
  - Meta, questionnaire resources for the Facebook SDK (device identifiers,
    device attributes, network information such as IP address; purposes are app
    measurement, ad conversion measurement and audience building):
    https://developers.facebook.com/blog/post/2022/07/18/resources-for-completing-app-store-data-practice-questionnaires-apps-facebook-or-audience-network-sdk
  - Meta's dedicated Play Data safety page
    (`developers.facebook.com/docs/android/google-play-data-safety/`) returned
    404 on 2026-12-18, so there is no Meta page that maps its SDK to Play's
    categories; the Meta rows rest on the two Meta pages above.
- **Shared is over-disclosed on purpose.** Neither Google nor Meta states
  Play's "shared" classification. Google's pages say Firebase does not pass this
  data to third parties other than subprocessors and as instructed; Meta uses
  event data for its own ad measurement and optimization, so it is shared with
  Meta. The owner can narrow the Firebase-only rows to "not shared" if
  they decide Google acts purely on our behalf; the existing Crashlytics rows
  were saved as shared, so this file keeps Analytics consistent with them.
- **No opt-out is claimed.** The only controls a player has are Google's UMP
  form where the law requires it, the Android setting to reset or delete the
  advertising ID, and account deletion. There is no in-app analytics switch, no
  Settings "Privacy options" entry yet, and deleting the account does not
  recall events already sent to Google or Meta. Do not tick any "users can
  request data deletion" or "optional" answer that implies otherwise for the
  analytics rows.
- **Meta is off unless configured and unless consent is not required.** With
  `LUDO_META_APP_ID` or `LUDO_META_CLIENT_TOKEN` unset, or where the Google
  consent check says consent is required, the SDK is not started and nothing
  goes to Meta. Answer the form for the build the paid test ships (both values set).
- **Not in any event or property:** display name, email, Firebase UID, tokens,
  free text. Do not describe install source values as "not personal data":
  they are attached to the anonymous Firebase app instance id (and, once
  `ad_storage` is granted, the advertising ID), and the Meta SDK sends the
  install referrer to Meta together with its own identifiers. The app stores
  only `utm_source`, `utm_campaign` and `utm_content` (each cut to 36
  characters), and the word `opaque` where the referrer is an encrypted Meta
  payload or a click identifier. Treat them as identifiers-adjacent, covered by
  the Device or other IDs and App interactions rows.

Notes on the saved answers:

- **Shared is deliberately over-disclosed for User IDs and Purchase history**
  (owner decision, 2026-12-14). RevenueCat's guide says to disclose sharing
  when a custom app user ID is used, and the Firebase UID is that ID.
- **Crash logs, Diagnostics and Device IDs are saved as shared** (Analytics,
  Fraud prevention, Advertising or marketing as listed). This replaces the
  draft's reading that Crashlytics processing on our behalf is not sharing.
- **Approximate location** is saved as collected, shared and optional (owner
  decision): AdMob receives the IP address on rewarded-ad requests. This matches
  the privacy policy and Google's AdMob disclosure. The app requests no location
  permission.
- **Advertising ID** sits in the Device or other IDs row and is shared for
  Advertising or marketing. The AD_ID permission
  (`com.google.android.gms.permission.AD_ID`) is not declared in the app's own
  manifest and must not be added by hand; it merges in from the SDKs that read the
  advertising ID: Google Mobile Ads, Firebase Analytics and `facebook-core` (the
  Meta SDK's core library declares AD_ID). Confirm in the merged manifest that it
  appears exactly once. It was present in the 2026-10-16 merged-manifest check (see "SDK
  check"), before Analytics and Meta were added. Where UMP consent is
  required and refused, AdMob serves limited or no ads and the advertising ID is
  not used for personalization. Where consent is required, Firebase's ad-related
  consent and the Meta SDK stay off whatever the player answers.
- Crashlytics is in the dependency tree (task 27), so the Crash logs,
  Diagnostics and Device IDs rows are declared. Task 30 adds Firebase Analytics,
  the Play Install Referrer library and the Meta SDK; the rows marked "pending
  owner approval" cover them. Declare them in Play Console only when the build
  that contains those SDKs is about to ship.

## SDK check (task 27)

Merged release manifest and resolved dependencies checked on 2026-10-16:

- Permissions: see "Permissions in the merged manifest" in
  [`ludo-store-listing.md`](ludo-store-listing.md). `AD_ID` and the
  `ACCESS_ADSERVICES_*` permissions are present (Google Mobile Ads), so the
  advertising ID declaration is **Yes, used for Advertising**. Nothing in the
  manifest requests location, contacts, camera, microphone or storage.
- Firebase components in the manifest: Auth, Firestore, Crashlytics,
  Installations and Sessions (`com.google.firebase.sessions`, pulled in by
  Crashlytics). They all act as service providers for this app.
- As of that check no Firebase Analytics, no social SDK and no third-party
  analytics SDK was present. **Task 30 changes this** (pending owner approval):
  `firebase_analytics`, a Play Install Referrer library and the Meta (Facebook)
  App Events SDK are added. Re-run this whole check on the production build that
  contains them: merged-manifest permissions (`AD_ID` once, no location,
  contacts or storage), the Firebase components list (now including Analytics),
  the Meta `com.facebook.sdk.*` meta-data (`AutoInitEnabled` and
  `AutoLogAppEventsEnabled` false until consent), and the Firebase default
  consent meta-data.
- **verify in task 29**: re-run the manifest check on the production build
  (`--environment production`), because it needs the production application id
  and signing, which were not available here.

## Security practices

- Data is encrypted in transit (HTTPS for API, Firebase and RevenueCat).
- **Deletion**: Settings, **Delete account** removes the player's Ludo data;
  guest sign-ins are deleted, Apple and Google sign-ins are shared with other W3
  Dev games and removed on request by email (proakxira@gmail.com). The web
  deletion request URL Play requires is https://mobile-games-backend.vercel.app/ludo/delete-account (hosted
  2026-12-14).
- Independent security review: No.
- Committed to the Play Families policy: No (13+, not child-directed).

## Ads declaration

Contains ads: **Yes**. Rewarded video only, opt-in, no interstitials or
banners. Google UMP consent where required. Not directed at children, so no
child-directed treatment is requested (`tagForChildDirectedTreatment` is not
set; underage tagging is not applicable because onboarding collects no age).

Advertising ID declaration (saved 2026-12-14): **Yes**, used for Analytics,
Advertising or marketing, and Fraud prevention/security/compliance. Task 30 does
not change this answer: Firebase Analytics and the Meta SDK use the advertising
ID for Analytics and Advertising or marketing, which are already ticked.

## In-app purchases declaration

Contains in-app purchases: Yes (see
[`ludo-store-product-ids.md`](ludo-store-product-ids.md)). No randomized paid
items. Virtual currency has no cash value (see
[`ludo-content-rating.md`](ludo-content-rating.md)).

## Telemetry

Task 12/26 deliberately restricts telemetry to an allow-list of field keys so
free text such as a name is not part of an event (a field not on the list is
dropped). Until task 30 the events stayed in an in-memory sink and were not
uploaded. **Task 30 (pending owner approval) uploads them to Firebase Analytics**
through a telemetry sink, so "App interactions" now also covers those events
(see the data flows table). Event and property details are in
[`ludo-analytics.md`](ludo-analytics.md). The economy and match actions the
server already records stay declared as "Other actions".

## Submitted 2026-12-14

Saved in Play Console on 2026-12-14 (Data safety and the Advertising ID
declaration). The data types table and notes above were updated to match.

- Collects or shares user data: **Yes**. Data encrypted in transit: **Yes**.
- Account creation: **OAuth only** (Google, Apple). Guests use anonymous
  Firebase auth. "Other" is not ticked.
- Account deletion URL: https://mobile-games-backend.vercel.app/ludo/delete-account
- Partial data deletion without deleting the account: **No**.
- Independent security review: **No**.
- Ephemeral data: **No** for every data type.
- Advertising ID declaration: **Yes**; purposes Analytics, Advertising or
  marketing, and Fraud prevention/security/compliance.
- Data types: as in the table above (Approximate location, Name, Email, User
  IDs, Purchase history, App interactions, Other actions, Crash logs,
  Diagnostics, Device or other IDs). Not collected: as listed above.

Re-verify before each release:

- Merged release manifest permissions and the SDK list and versions (re-run on
  the production build; `--environment production`).
- Re-answer this form if chat, or any new SDK or feature that collects new data
  beyond Firebase Analytics, the install referrer and the Meta SDK (task 30,
  pending owner approval) is added.
