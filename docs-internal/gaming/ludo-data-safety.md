---
title: Ludo Vortex Data Safety draft
description: Draft Google Play Data Safety form answers for Ludo Vortex covering purchases, advertising ID, accounts and telemetry.
---

Draft for the Play Console **Data safety** form. Task 29 submits it. Task 27
added crash reporting (Firebase Crashlytics) and re-verified the SDK list
against the merged release manifest and the resolved dependency tree (see
"SDK check" below). Entries marked **verify** still need the final production
build re-checked in task 29. Task 26i first created this file because task 27
had not yet; task 27 extended it rather than recreating it.

Companion: [`ludo-privacy-policy.md`](ludo-privacy-policy.md) (the hosted
policy text must match these answers) and
[`ludo-content-rating.md`](ludo-content-rating.md).

## Data flows this app actually has

| Flow | Source | Data |
|---|---|---|
| Guest, Apple and Google sign-in | Firebase Auth (`firebase_auth`), `sign_in_with_apple` (iOS), `google_sign_in` | anonymous Firebase UID; email, name, profile picture URL and provider account id only if the player links Apple or Google (stored in the platform `users`/`auth` rows) |
| Game session | `POST /api/games/ludo/...` | a game token whose subject is the player id; match commands and results. The display name and avatar chosen at onboarding stay on the device (`LudoProfileSettings`) and are never sent; the server stores `displayNameCache: null` and online seats show as "Player N" with a colour avatar |
| Wallet and progression | server-authoritative store (task 26b) | coin/diamond balances, ledger entries, XP and level, inventory, daily reward streak |
| Purchases | RevenueCat SDK (`purchases_flutter`) and Google Play Billing; RevenueCat webhook to the API | store receipts handled by Google and RevenueCat; purchase history (product id, time, order id, refund state) keyed to the player id |
| Rewarded ads | Google Mobile Ads SDK (`google_mobile_ads`) with UMP consent | advertising ID (GAID), coarse device and ad-interaction data, ad impressions; SSV callback carries the player id as `user_id` |
| Online realtime | Firestore match views | match state keyed by match id and seat; no names at all (seats are "Player N"), but each seat's Firebase UID is in the view |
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
| Personal info: Name | Yes | No | Yes | Account management | only when the player links Google or Apple: the provider's account name. The player-chosen nickname stays on the device and is not collected |
| Personal info: Email address | Yes | No | Yes | Account management | only when the player links Apple or Google (the same link also stores the provider's profile picture URL, which has no separate Play category: covered under Name/User IDs) |
| Personal info: User IDs | Yes | No | No | App functionality, account management | Firebase UID and game subject |
| **Financial info: Purchase history** | **Yes** | No | Yes (only if the player buys) | App functionality | product ids, order ids, times, refund state via RevenueCat / Play Billing |
| Financial info: Payment info | **No** | No | n/a | n/a | card and billing details are handled entirely by Google Play; the app and server never receive them |
| Financial info: User payment info (virtual currency) | Not a Play category | n/a | n/a | n/a | coins and diamonds are virtual, no real-world value; balances are stored as game data, not as financial account data |
| App activity: App interactions | Yes | No | No | Analytics, app functionality | match results, store and reward actions; telemetry fields are allow-listed |
| App info and performance: Crash logs | Yes | No | No | Analytics (crash analysis), app functionality | Firebase Crashlytics; processed on our behalf by Google, so not "shared". Collection is off in debug builds and does nothing at all when Firebase config is absent |
| App info and performance: Diagnostics | Yes | No | No | Analytics, app functionality | Crashlytics device and session diagnostics (OS version, device model, free memory/disk at crash) |
| Device or other IDs: Firebase installation id (app instance id) | Yes | No | No | Analytics, app functionality | created by the Firebase Installations SDK that Crashlytics and Firebase Auth depend on; this is not the advertising ID |
| **Device or other IDs: Advertising ID** | **Yes** | **Yes** | Yes (consent-gated, resettable) | **Advertising** | AdMob rewarded ads; shared with Google (AdMob) and its ad partners |
| Location (approximate or precise) | No | n/a | n/a | n/a | |
| Contacts, photos, files, calendar, messages, audio | No | n/a | n/a | n/a | |
| Health and fitness, web browsing | No | n/a | n/a | n/a | |

Notes behind the bold rows:

- **Purchase history** is declared because RevenueCat stores the player's
  transactions and the server's ledger and webhook events record the product
  id and RevenueCat event id for every grant and refund.
- **Advertising ID** is declared as collected and shared for **Advertising**
  because AdMob reads the GAID. The AD_ID permission
  (`com.google.android.gms.permission.AD_ID`) is not declared in the app's own
  manifest; it is expected to merge in from the Google Mobile Ads SDK, so
  **verify** it in the final merged manifest and in Play Console's
  advertising ID declaration. Where UMP consent is required and refused, AdMob serves limited
  or no ads and the advertising ID is not used for personalization.
- Crashlytics is now in the dependency tree (task 27), so the Crash logs,
  Diagnostics and Firebase installation id rows above are declared. The
  Firebase Analytics SDK is **not** in the tree: do not declare analytics
  collection beyond the rows above unless it is added.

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

## In-app purchases declaration

Contains in-app purchases: Yes (see
[`ludo-store-product-ids.md`](ludo-store-product-ids.md)). No randomized paid
items. Virtual currency has no cash value (see
[`ludo-content-rating.md`](ludo-content-rating.md)).

## Telemetry caveat

Task 12/26 deliberately restricts telemetry to the shared allow-list (`action`,
`details`, `reason`, `status`, counts, ticks) so free text such as a name is not part of an event (a field that is
not on the list is dropped). Because the current build has no upload pipeline,
"App interactions" is declared for the economy and match actions the server
already records (which are collected), not for client telemetry. If a client
telemetry upload is added later, re-check this table and the policy first.
