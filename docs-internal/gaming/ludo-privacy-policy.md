---
title: Ludo Vortex privacy policy
description: Final privacy policy text for Ludo Vortex, hosted at /ludo/privacy, covering accounts, purchases, advertising ID, crash logs and account deletion.
---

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

**Last updated: 17 December 2026**

Ludo Vortex (package name `app.w3dev.ludo`) is a Ludo board game for Android. It is published on Google Play by Akhilesh, an individual developer, under the developer name w3akhilesh, in India. You can play against the computer, with friends on one device, and online. This policy explains what the app and our servers handle and why. Contact: proakxira@gmail.com.

## Summary

- The app signs you in as an anonymous guest. Saving your progress with a Google account is optional.
- We keep your game progress and purchases on our servers so the game is fair and your progress survives reinstalling.
- Optional rewarded video ads are served by Google AdMob, which uses your advertising ID.
- There is no chat or messaging between players. Online play exchanges moves only; other players see a name and avatar for each seat. Online matches may include AI opponents when no other player is available.
- You can delete your account in the app or by email. We do not sell your data.

## Information we collect

**Account and identifiers.** The app signs you in as a guest with Firebase Authentication, which creates an anonymous user ID. If you choose to save your progress with Google (or Apple on iPhone and iPad), we also receive your account ID, your email address, your name and your profile picture URL from that provider, and keep them with your account. With Apple you can hide your email, in which case we receive Apple's private relay address. We create a game player ID from this for our servers. A Google or Apple sign-in is shared with other games by the same developer that use the same Firebase project.

**Player profile.** The display name and avatar you pick during setup are stored on your device and are removed when you uninstall the app or clear its data. Your avatar is never sent to our servers. Your display name is sent only when you create or join a private room with friends, so your friends see it at that table; our servers keep it with that room and match.

**Game data.** Matches you play online, their moves and results, your level and XP, your coin and diamond balances and the history of changes to them, the themes you own and your daily reward streak. In-app actions that change your game, such as starting or finishing a match, claiming a reward or using the store, are recorded by our server. This is stored so the game is fair and your progress survives reinstalling.

**Purchase history.** When you buy coins, diamonds, a starter pack or the Vortex Pass subscription, the purchase is processed by Google Play Billing. We use RevenueCat to manage purchases and subscriptions. RevenueCat and our servers receive your player ID, the product bought, the time, an order or transaction ID, and whether it was refunded or cancelled. **We do not receive or store your payment card or billing details**; Google Play handles them.

**Advertising ID and ad data.** If you choose to watch an optional rewarded video ad, the app uses Google AdMob. AdMob and its partners may collect your device's advertising ID, an approximate location derived from your IP address, device and app information, and ad interaction data, to serve and measure ads and to prevent fraud. Our server also receives a verification message from AdMob that carries your player ID, so we can grant the reward once and not twice.

**Crash logs and diagnostics.** In released builds, if the app crashes or hits an unexpected error, Google Firebase Crashlytics, acting as our service provider, receives a crash report: the error and its stack trace, your device model and operating system version, the app version, how much memory and storage was free, and a random installation ID that Firebase creates for the app on your device. We do not attach your player ID, email or any other identifier of ours to these reports, and we use them only to find and fix bugs.

**Standard server data.** Like any web service, our hosting provider keeps ordinary request logs (such as IP address, time and route) to run and protect the service. We do not use them to identify you.

We do not collect your precise location, contacts, photos, files, microphone recordings, camera images or messages.

If you tap Scan QR in Friends Table, we ask to use your camera. The scanner
reads the invite on your phone without saving or sending images. We send the
code to request a seat, just as when you type it. You can always type it instead.
On Android, Google ML Kit receives technical information about the app,
device and scanner performance for diagnostics and usage analytics.

## Coins and diamonds

Coins and diamonds are virtual items inside the game. You can buy them with real money, but they have no cash value and cannot be withdrawn, cashed out, redeemed for money or anything of real-world value, or transferred between players.

## Other players

There is no chat, voice or free-text messaging between players. In a private room with friends, the other players see the display name you picked, and they see your moves. In a quick online match, every seat shows a name and avatar that the game generates, not the display name or avatar you picked. Online matches may include AI opponents when no other player is available. The match data sent to the other players' apps does not contain your account ID or anyone else's: each seat is identified by a random per-match ID.

## How we use information

To run and secure the game, match you with other players, keep your progress, grant and restore purchases and rewards, prevent cheating and abuse, show optional rewarded ads, find and fix crashes, and understand and improve how the app is used.

## Who we share it with

We use service providers that process data for us: Google (Firebase Authentication, Firestore, Crashlytics, and Google Play Billing), RevenueCat (purchase management), our hosting provider, Vercel, and our database provider, Neon (PostgreSQL hosting). Google AdMob receives advertising data as described above. We do not sell your personal information. We may disclose information if the law requires it or to protect the game and its players.

## Consent for ads

Where the law requires it (for example in the European Economic Area and the United Kingdom), the app shows Google's consent form before the first rewarded ad, and ads are only requested if consent allows it. Ads are optional: you can simply not watch them. You can reset or delete your advertising ID in your Android settings. The app has no screen to reopen the consent form yet; to change your choice, email proakxira@gmail.com or clear the app's data in Android settings (this also removes a guest login from the phone, so save your profile with Google first).

## Security

Data is sent over encrypted connections (HTTPS). No system is perfectly secure.

## Keeping and deleting data

We keep your account and game data for as long as your account exists. Deleting your account removes it, and we delete it within 30 days of a request at the latest (in the app it happens straight away). Purchase and transaction records are kept, no longer linked to you, for as long as accounting, tax and fraud-prevention rules require. Crash reports are kept by Firebase Crashlytics for 90 days and are then deleted automatically.

You can delete your account yourself, as a guest or with a saved profile: open Settings, tap **Delete account** and confirm twice. If you cannot open the app, email proakxira@gmail.com with the subject "Delete my Ludo Vortex account". Exactly what is deleted and what is kept is described at https://mobile-games-backend.vercel.app/ludo/delete-account. Deleting your account does not cancel a Vortex Pass subscription: cancel it in Google Play. Uninstalling the app does not by itself delete server records, so delete your account first if you want it gone.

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
- Telemetry in the current build is not uploaded; the policy only describes
  in-app actions recorded by the server.
- Age: 13 and older, not directed to children under 13 (matches the Play target
  audience 13-15, 16-17, 18+).
