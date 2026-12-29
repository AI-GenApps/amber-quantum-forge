---
title: Ludo Vortex Data Safety draft
description: Google Play Data safety answers for Ludo Vortex as saved in Play Console on 2026-12-14, covering purchases, advertising ID, accounts and telemetry.
---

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
| App interactions | `LudoTelemetry` | event names with allow-listed fields only (action, reason, status, counts). In the current build events stay in an in-memory sink and are **not uploaded**; declare them as collected only if an upload pipeline ships (see below) |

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
| Financial info: Purchase history | Yes | **Yes** | Yes (only if the player buys) | App functionality, Fraud prevention | product ids, order ids, times, refund state via RevenueCat / Play Billing. Shared for App functionality |
| App activity: App interactions | Yes | **Yes** | Yes | Analytics, Advertising or marketing, Fraud prevention | AdMob ad events. Shared for the same purposes |
| App activity: Other actions | Yes | No | No | App functionality, Fraud prevention, Analytics | gameplay, wallet, rewards and progression recorded by the server |
| App info and performance: Crash logs | Yes | **Yes** | No | App functionality, Analytics | Firebase Crashlytics. Shared for Analytics and Fraud prevention |
| App info and performance: Diagnostics | Yes | **Yes** | No | App functionality, Analytics | Crashlytics device and session diagnostics. Shared for Analytics and Fraud prevention |
| Device or other IDs | Yes | **Yes** | No | App functionality, Analytics | Firebase installation ID, advertising ID and app set ID. Shared for Advertising or marketing, Analytics and Fraud prevention |

Ephemeral (processed and not stored): **No** for every row.

Not collected (saved answers): precise location, address, phone number,
financial payment info, health, messages, photos or videos, audio, files,
calendar, contacts, in-app search, installed apps, other user-generated
content, web browsing history. Card and billing details are handled entirely
by Google Play and never reach the app or server.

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
  manifest; it merges in from the Google Mobile Ads SDK and was present in the
  2026-10-16 merged-manifest check (see "SDK check"). Where UMP consent is
  required and refused, AdMob serves limited or no ads and the advertising ID is
  not used for personalization.
- Crashlytics is in the dependency tree (task 27), so the Crash logs,
  Diagnostics and Device IDs rows are declared. The Firebase Analytics SDK is
  **not** in the tree: do not declare analytics collection beyond the rows above
  unless it is added.

## SDK check (task 27)

Merged release manifest and resolved dependencies checked on 2026-10-16:

- Permissions: see "Permissions in the merged manifest" in
  [`ludo-store-listing.md`](ludo-store-listing.md). `AD_ID` and the
  `ACCESS_ADSERVICES_*` permissions are present (Google Mobile Ads), so the
  advertising ID declaration is **Yes, used for Advertising**. Nothing in the
  October manifest requests location, contacts, camera, microphone or storage.
- Friends Table adds optional camera access for Scan QR. Frames stay on the
  device and are never saved. Only the invite code enters the normal join
  request. [ML Kit](https://developers.google.com/ml-kit/android-data-disclosure)
  reports device, app, usage and performance data on Android. Include these
  diagnostics in the release review separately from on-device camera frames.
- Firebase components in the manifest: Auth, Firestore, Crashlytics,
  Installations and Sessions (`com.google.firebase.sessions`, pulled in by
  Crashlytics). They all act as service providers for this app.
- No Firebase Analytics, no Google Sign-In-independent social SDK and no
  third-party analytics SDK is present.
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
Advertising or marketing, and Fraud prevention/security/compliance.

## In-app purchases declaration

Contains in-app purchases: Yes (see
[`ludo-store-product-ids.md`](ludo-store-product-ids.md)). No randomized paid
items. Virtual currency has no cash value (see
[`ludo-content-rating.md`](ludo-content-rating.md)).

## Telemetry caveat

Task 12/26 deliberately restricts telemetry to the shared allow-list (`action`,
`details`, `reason`, `status`, counts, ticks) so free text such as a name is not part of an event (a field that is
not on the list is dropped). Because the current build has no upload pipeline,
"App interactions" in the saved form describes AdMob ad events; the economy and
match actions the server already records are declared as "Other actions", not as
client telemetry. If a client telemetry upload is added later, re-check this
table and the policy first.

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
- Re-answer this form if Firebase Analytics, chat, or any new SDK or feature
  that collects new data is added.
