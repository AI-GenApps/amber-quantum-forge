---
title: Ludo Vortex privacy policy
description: Final privacy policy text for Ludo Vortex, hosted at /ludo/privacy, covering accounts, purchases, advertising ID, crash logs, analytics, install source, the Meta SDK and account deletion.
---

<Warning>
**Pending owner approval (task 30).** The analytics, install source, ad and
purchase event, Meta SDK and consent wording below (and in the two mirror
copies) is new and has not been approved by the owner. `apps/web` deploys from
`main`, so merging `apps/web/app/ludo/privacy/page.tsx` publishes it at
`/ludo/privacy` immediately. The page and the `docs-public` mirror are therefore
held back for a separate PR that waits for owner approval; the three copies in
the worktree must stay identical. The mirrors carry no "pending" marker, by
design. The "Last updated" date was NOT changed (still 25 December 2026): set it
to the approval date when the owner approves, in all three copies. The hosted
policy must be live **before** a build with these SDKs reaches players.
</Warning>

**Hosted 2026-12-14.** The published copy is
`https://mobile-games-backend.vercel.app/ludo/privacy`
(`apps/web/app/ludo/privacy/page.tsx`); the public docs mirror is
[`docs-public/legal/ludo-privacy-policy.md`](../../docs-public/legal/ludo-privacy-policy.md).
All three must stay in step with each other and with
[`ludo-data-safety.md`](ludo-data-safety.md). Operator: Akhilesh, an individual
developer publishing on Google Play as `w3akhilesh`, India; no street address is
published. Contact: proakxira@gmail.com. Not legal advice; counsel has not
reviewed it.

Other URLs: support `https://mobile-games-backend.vercel.app/ludo/support`,
account deletion `https://mobile-games-backend.vercel.app/ludo/delete-account`,
website `https://mobile-games-backend.vercel.app/ludo`.

The policy text follows.

---

# Ludo Vortex Privacy Policy

**Last updated: 25 December 2026**

Ludo Vortex (package name `app.w3dev.ludo`) is a Ludo board game for Android, iPhone and iPad. It is made by Akhilesh, an individual developer, under the developer name w3akhilesh, in India. You can play against the computer, with friends on one device, and online. This policy explains what the app and our servers handle and why. Contact: proakxira@gmail.com.

## Summary

- The app signs you in as an anonymous guest. Saving your progress with a Google account is optional. On iPhone and iPad you can use an Apple account instead.
- We keep your game progress and purchases on our servers so the game is fair and your progress survives reinstalling.
- Optional rewarded video ads are served by Google AdMob, which uses your advertising ID.
- The app uses Google Firebase Analytics to see how the game is used. In regions where Google's consent form is not required, it also uses Google advertising features, the Google Play install referrer and a Meta (Facebook) SDK to measure installs from Meta ads. Neither is given your name, email or account ID.
- There is no chat or messaging between players. Online play exchanges moves only; other players see a name and avatar for each seat. Online matches may include AI opponents when no other player is available.
- You can delete your account in the app or by email. We do not sell your data. For accounts linked to Google or Apple, the shared sign-in record is kept after deletion (see the [delete account page](https://mobile-games-backend.vercel.app/ludo/delete-account)).

## Information we collect

**Account and identifiers.** The app signs you in as a guest with Firebase Authentication, which creates an anonymous user ID. If you choose to save your progress with Google (or Apple on iPhone and iPad), we also receive your account ID, your email address, your name and your profile picture URL from that provider, and keep them with your account. With Apple you can hide your email, in which case we receive Apple's private relay address. We create a game player ID from this for our servers. A Google or Apple sign-in is shared with other games by the same developer that use the same Firebase project.

**Player profile.** The display name and avatar you pick during setup are stored on your device and are removed when you uninstall the app or clear its data. Your avatar is never sent to our servers. Your display name is sent only when you create or join a private room with friends, so your friends see it at that table; our servers keep it with that room and match.

**Game data.** Matches you play online, their moves and results, your level and XP, your coin and diamond balances and the history of changes to them, the themes you own and your daily reward streak. In-app actions that change your game, such as starting or finishing a match, claiming a reward or using the store, are recorded by our server. This is stored so the game is fair and your progress survives reinstalling.

**Purchase history.** When you buy coins, diamonds, a starter pack or the Vortex Pass subscription, the purchase is processed by Google Play Billing on Android, or by Apple on iPhone and iPad. We use RevenueCat to manage purchases and subscriptions. RevenueCat and our servers receive your player ID, the product bought, the time, an order or transaction ID, and whether it was refunded or cancelled. **We do not receive or store your payment card or billing details**; Google Play or Apple handles them.

**Advertising ID and ad data.** If you choose to watch an optional rewarded video ad, the app uses Google AdMob. AdMob and its partners may collect your device's advertising ID, an approximate location derived from your IP address, device and app information, and ad interaction data, to serve and measure ads and to prevent fraud. Our server also receives a verification message from AdMob that carries your player ID, so we can grant the reward once and not twice.

**Crash logs and diagnostics.** In released builds, if the app crashes or hits an unexpected error, Google Firebase Crashlytics, acting as our service provider, receives a crash report: the error and its stack trace, your device model and operating system version, the app version, how much memory and storage was free, and a random installation ID that Firebase creates for the app on your device. We do not attach your player ID, email or any other identifier of ours to these reports, and we use them only to find and fix bugs.

**Product analytics.** The app uses Google Firebase Analytics. It records how the game is used: for example that a session started, that you finished onboarding or a tutorial step, that a match or an online room started or finished (with the game mode, the ruleset, the result and how long it lasted), that you opened the store, and which settings you change. Firebase also records its own standard events, such as the first time the app opens, and basic device and app information: device model, operating system and app version, language, and an approximate location derived from your IP address. This data is tied to a random app instance ID that Firebase creates on your device, not to your player ID, name or email. Where the consent step described below has turned on ad storage, Firebase Analytics also collects your device's advertising ID. We do not send your display name, email address, account ID or sign-in tokens to Firebase Analytics.

**Install source.** Where Google's consent form is not required, the app reads the Google Play Install Referrer once, to learn which link or ad campaign led to the install. It stores only the source, campaign and content label of the install link as properties in Firebase Analytics, so we can tell which ads bring players who stay. If the link carries encrypted data or a click identifier, as Meta ads do, the app stores only the word opaque instead. Separately, Firebase Analytics itself also reads the install referrer for its own install measurement, and the Meta SDK sends the install referrer to Meta.

**Ad and purchase events.** When a rewarded ad earns revenue, which AdMob reports even if you close the ad early, the app records the ad's value and currency, and the ad network, format and unit name, in Firebase Analytics. If AdMob is linked to our Firebase project, Firebase also records its own ad impression event. When you complete a purchase, the app records the product, its price and the currency; if a purchase fails (but not if you cancel it), it records the product and a short reason code. Your payment card and billing details are never part of these events. We can also pass a completed purchase to Meta, which is off unless we switch it on, and Meta may log purchases itself depending on settings in our Meta account.

**Meta SDK.** The app contains the Meta (Facebook) SDK, which Meta provides so that we can measure app installs and events that come from Meta ads. The app starts it only where Google's consent form is not required in your region, and only in builds where ads are set up. Where the form is required, the SDK stays off whether you accept or refuse. Once started, Meta receives the app install and app launch events it logs automatically, purchase events if Meta's own automatic logging is on, the install referrer, and the events we choose to send: a match completed, the first tutorial completed and the first rewarded ad completed. Meta may also receive your device's advertising ID and other device identifiers, device and app information (model, operating system and app version) and your IP address. We do not send Meta your name, email address or account ID. Meta handles that data under its own privacy policy: https://www.facebook.com/privacy/policy/.

**Standard server data.** Like any web service, our hosting provider keeps ordinary request logs (such as IP address, time and route) to run and protect the service. We do not use them to identify you.

We do not collect your precise location, contacts, photos, files, microphone, camera or messages.

## Coins and diamonds

Coins and diamonds are virtual items inside the game. You can buy them with real money, but they have no cash value and cannot be withdrawn, cashed out, redeemed for money or anything of real-world value, or transferred between players.

## Other players

There is no chat, voice or free-text messaging between players. In a private room with friends, the other players see the display name you picked, and they see your moves. In a quick online match, every seat shows a name and avatar that the game generates, not the display name or avatar you picked. Online matches may include AI opponents when no other player is available. The match data sent to the other players' apps does not contain your account ID or anyone else's: each seat is identified by a random per-match ID.

## How we use information

To run and secure the game, match you with other players, keep your progress, grant and restore purchases and rewards, prevent cheating and abuse, show optional rewarded ads, find and fix crashes, measure how our ads perform, and understand and improve how the app is used.

## Who we share it with

We use service providers that process data for us: Google (Firebase Authentication, Firestore, Crashlytics, Firebase Analytics, and Google Play Billing), Apple (sign-in and purchases on iPhone and iPad), RevenueCat (purchase management), our hosting provider, Vercel, and our database provider, Neon (PostgreSQL hosting). Google AdMob receives advertising data as described above. Meta receives the app event and device data described above for its own measurement and advertising purposes. Google handles Firebase Analytics and AdMob data under https://policies.google.com/privacy. We do not sell your personal information. We may disclose information if the law requires it or to protect the game and its players.

## Consent for ads

Where the law requires it (for example in the European Economic Area and the United Kingdom), the app shows Google's consent form before the first rewarded ad, and ads are only requested if consent allows it. Ads are optional: you can simply not watch them. In those regions the app does not turn on Firebase's ad-related consent settings (ad storage and ad user data), does not start the Meta SDK and does not read the install referrer itself, whatever you answer: accepting or refusing the form makes no difference to these. In other regions, where the form is not required and the build has ads set up, the app turns on ad storage and ad user data in Firebase Analytics, starts the Meta SDK and reads the install referrer. The app never turns on ad personalization signals in Firebase Analytics. Anonymous product analytics in Firebase Analytics, described above, is not ad-related and does not depend on this step; the app has no switch to turn it off yet. You can reset or delete your advertising ID in your phone's settings. The app has no screen to reopen the consent form yet; to change your choice, email proakxira@gmail.com or clear the app's data in Android settings or delete and reinstall the app (this can also remove a guest login from the phone, so save your profile with Google or Apple first).

## Security

Data is sent over encrypted connections (HTTPS). No system is perfectly secure.

## Keeping and deleting data

We keep your account and game data for as long as your account exists. Deleting your account removes it, except, for accounts linked to Google or Apple, the shared sign-in record (see the [delete account page](https://mobile-games-backend.vercel.app/ludo/delete-account)). We delete it within 30 days of a request at the latest (in the app it happens straight away). Purchase and transaction records are kept, no longer linked to you, for as long as accounting, tax and fraud-prevention rules require. Crash reports are kept by Firebase Crashlytics for 90 days and are then deleted automatically.

You can delete your account yourself, as a guest or with a saved profile: open Settings, tap **Delete account** and confirm twice. If you cannot open the app, email proakxira@gmail.com with the subject "Delete my Ludo Vortex account". Exactly what is deleted and what is kept is described at https://mobile-games-backend.vercel.app/ludo/delete-account. Deleting your account does not cancel a Vortex Pass subscription: cancel it in Google Play, or in your Apple account's subscriptions on iPhone and iPad. Uninstalling the app does not by itself delete server records, so delete your account first if you want it gone.

## Children

Ludo Vortex is intended for people aged 13 and older. It is not directed to children under 13 and we do not knowingly collect personal information from them. If you believe a child under 13 has an account, email proakxira@gmail.com and we will delete it.

## International transfers

Our providers may process data in countries other than yours, including outside India.

## Your rights

Depending on where you live, you may have rights to access, correct, delete or export your data and to withdraw consent. Email proakxira@gmail.com and we will respond within 30 days.

## Changes to this policy

If a future version changes what the app collects or shares, we will update this page and the date above before that version is released.

## Contact

Akhilesh (developer name w3akhilesh), India · proakxira@gmail.com

---

## Internal notes (not part of the hosted text)

- Sources for each paragraph: wallet and ledger (tasks 26a/26b), RevenueCat
  webhook and sync (26d), AdMob SSV, UMP and daily caps (26h), identity
  (task 23/24).
- In-app deletion is `DELETE /api/games/ludo/account`
  (`packages/api/src/games/ludo/account-routes.ts`, 2026-12-12). It deletes the
  owned wallet, ledger, inventory, progression, daily reward, ad, XP and
  free-play claim rows and the subscription record; anonymises match seats,
  matchmaking tickets, started rooms and RevenueCat events to a random
  deleted-subject id; removes a guest Firebase user and platform rows and keeps
  an Apple or Google login. The policy and the delete-account page say exactly
  this; update all three together if the route changes.
- Choices made at hosting time (2026-12-14), no statutory number was supplied:
  account data kept while the account exists and deleted within 30 days of a
  request; purchase and transaction records kept, unlinked, "as long as
  accounting, tax and fraud-prevention rules require" (no year count stated);
  crash logs 90 days (Firebase default, re-confirm against Firebase
  documentation, since Google can change it).
- Consent: the client shows the Google UMP consent form before the first
  rewarded ad where required (`gatherConsent(showFormIfRequired: true)` in
  `ludo_google_ads_sdk.dart`). There is no Settings "Privacy options" entry, so
  the policy says so and offers email or clearing app data instead. Update the
  "Consent for ads" section if that entry is built.
- The avatar from onboarding lives only on the device (`LudoProfileSettings`).
  The display name is sent to the server only on private-room create and join
  (`display_name`, epic 33 milestone 3), and the server keeps it as that seat's
  persona; quick-match seats show generated personas (human and AI alike) and the
  server stores `displayNameCache: null`. The match view mirror holds opaque
  `seat_...` ids and no Firebase UID (per-uid `access/{uid}` documents carry the
  Firestore access), so the policy no longer says other players' apps receive
  your account ID. The AI-opponent disclosure sentence is in the policy, the
  store listing and the apps (epic 33 milestone 9).
- A Google or Apple link stores email, name and profile picture URL in the
  platform `users` row; in-app deletion keeps that row and the `auth` row
  (shared login), removed on email request. Guests have name "User" and a
  synthetic email, so they cannot be found from outside the app.
- No chat or user-to-user messaging in v1; coin tables are off in v1 and are
  not mentioned. Re-check both the policy and Data Safety before enabling
  either.
- Crashlytics sends nothing unless the build has a Firebase config and is not
  a debug build; with no config the app uses a no-op reporter. This is why the
  policy says "released builds".
- Task 30 (pending owner approval): `LudoTelemetry` events are now uploaded to
  Firebase Analytics through a sink; the policy says so in "Product analytics".
  Facts it relies on (re-check against the final code, see
  [`ludo-analytics.md`](ludo-analytics.md)):
  - Anonymous Firebase app instance id only, `setUserId` never called, no
    display name, email, Firebase UID or token in events or user properties.
  - Ad-related Firebase consent (`ad_storage`, `ad_user_data`), the Meta SDK
    and the app's referrer read start only where Google's consent check says
    consent is not required, and only when ads are configured (otherwise the
    check never runs). Where consent is required they stay off whether the
    player accepts or refuses. `ad_personalization` is never granted.
  - Firebase Analytics also collects the advertising ID once `ad_storage` is
    granted. Firebase's own SDK reads the install referrer; the Meta SDK sends
    it to Meta.
  - Install source: only `utm_source`, `utm_campaign`, `utm_content`, stored as
    user properties; encrypted Meta payloads and click identifiers become the
    word `opaque`; no raw fallback.
  - Ad revenue is the custom event `ludo_ad_revenue` (AdMob's paid event, also
    when the ad is closed early); AdMob's Firebase link logs its own
    `ad_impression`. Purchase events carry product id, value, currency;
    `ludo_purchase_failed` has product id and reason and does not fire on
    cancel. The explicit purchase mirror to Meta is off by default.
  - The Meta SDK never starts when `LUDO_META_APP_ID` or
    `LUDO_META_CLIENT_TOKEN` is missing.
- No analytics opt-out exists, so the policy does not claim one. If an in-app
  switch or the Settings "Privacy options" entry is built, update "Consent for
  ads" and the Data safety Optional answers together.
- Open owner check: Firebase Analytics event-data retention (a project setting
  in the Firebase console) is not stated in the policy. If the owner wants a
  retention sentence, read the configured value first and add it to all three
  copies.
- Age: 13 and older, not directed to children under 13 (matches the Play target
  audience 13-15, 16-17, 18+).
