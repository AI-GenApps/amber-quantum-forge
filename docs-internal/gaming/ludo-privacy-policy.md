---
title: Ludo Vortex privacy policy draft
description: Draft privacy policy text for Ludo Vortex covering accounts, purchases, advertising ID and app interactions, to be hosted publicly in task 29.
---

**Draft, not legal advice, not yet hosted.** Task 29 hosts the final text at a
public URL and Play Console and the in-app link point to it. Counsel should
review before publication. Fields in angle brackets are placeholders to fill
at hosting time. The text must stay consistent with
[`ludo-data-safety.md`](ludo-data-safety.md). Task 26i created this file
because task 27 had not yet; task 27 added the crash reporting paragraph and
the retention periods below. The final contact details and legal entity are
still placeholders for task 29.

The text below is the draft policy to host.

---

# Ludo Vortex Privacy Policy

Effective date: `<date>`. Publisher: `<legal entity name>`, `<address>`.
Contact: `<privacy contact email>`.

Ludo Vortex ("the app") is a board game you can play against the computer, with
friends on one device, and online. This policy explains what information the
app and our servers handle and why.

## Information we collect

**Account and identifiers.** The app signs you in as a guest with Firebase
Authentication, which creates an anonymous user ID. If you choose to save your
progress with Apple (iPhone and iPad) or Google, we also receive your account ID
and email address from that provider. With Apple you can hide your email, in
which case we receive Apple's private relay address. We create a game player ID
from this for our servers. An Apple or Google sign-in is shared with other W3 Dev
games.

**Profile.** The display name and avatar you pick. Other players in an online
match can see them. Do not use your real name if you do not want it shown.

**Game data.** Matches you play online, their moves and results, your level and
XP, your coin and diamond balances and the history of changes to them, the
themes you own, and your daily reward streak. This is stored on our servers so
the game is fair and your progress survives reinstalling.

**Purchase history.** When you buy coins, diamonds, a starter pack or the
Vortex Pass subscription, the purchase is processed by Google Play. We use
RevenueCat to manage purchases and subscriptions. RevenueCat and our servers
receive your player ID, the product bought, the time, an order or transaction
ID, and whether it was refunded or cancelled. **We do not receive or store
your payment card or billing details**; Google Play handles them.

**Advertising ID and ad data.** If you watch an optional rewarded video ad, the
app uses Google AdMob. AdMob and its partners may collect your device's
advertising ID, IP address-derived approximate location, device and app
information, and ad interaction data to serve and measure ads and prevent
fraud. Where the law requires it (for example in the EEA and UK), we ask for
your consent first through a Google consent form before the first ad. You can
reset or delete your advertising ID in your Android settings, and you can
decline ads at any time because ads are optional. Our server also receives a
verification message from AdMob with your player ID so we can grant the reward
and not grant it twice.

**App interactions and diagnostics.** The app records what you do in it, such
as starting or finishing a match or opening the store, using a fixed set of
event fields that never include free text such as your display name.

**Crash reports and diagnostics.** In released builds, if the app crashes or
hits an unexpected error, Google Firebase Crashlytics, acting as our service
provider, receives a crash report: the error and its stack trace, your device
model and operating system version, the app version, how much memory and
storage was free, and a random installation ID that Firebase creates for the
app on your device. We do not attach your player ID, display name, email or
any other identifier of ours to these reports, and we use them only to find
and fix bugs. Crash reporting is switched off in development builds.

We do not collect your precise location, contacts, photos, files, microphone or
messages.

## What coins and diamonds are

Coins and diamonds are virtual items inside the game. They have no cash value,
**cannot be redeemed for real money or anything of real-world value**, and
cannot be transferred between players. You may buy them with real money, and
you may stake coins in online coin tables, but they can never be withdrawn or
cashed out.

## How we use information

To run and secure the game, match you with other players, keep your progress,
grant and restore purchases and rewards, prevent cheating and abuse, show
optional rewarded ads, and understand and improve how the app is used.

## Who we share it with

We use service providers who process data for us: Apple (Sign in with Apple, if
you use it), Google (Firebase
Authentication, Firestore and Crashlytics, Google Play Billing), RevenueCat (purchase
management), and our hosting provider `<provider>`. Google AdMob receives
advertising data as described above. We do not sell your personal information.
We may disclose information if the law requires it or to protect the game and
its players.

## Retention and deletion

We keep account, game and purchase records for as long as your account exists
and as needed for tax, accounting and fraud prevention. Crash reports are kept
by Firebase Crashlytics for 90 days, after which they are deleted
automatically. Purchase and tax records may be kept for up to `<number>`
years as the law of `<jurisdiction>` requires.

You can delete your Ludo account yourself, as a guest or with a saved profile:
open Settings, choose **Delete account** and confirm twice. This deletes your
coins and diamonds (including any you bought), their history, your level and XP,
your themes, your daily reward streak and your player profile right away. A guest
sign-in is also removed from Firebase Authentication. An Apple or Google sign-in
is kept, because it is shared with other W3 Dev games; email
support@games.w3dev.app if you also want that sign-in removed. Opponents who
played you keep a record of that match without your name. Deleting your account
does not cancel a Vortex Pass subscription: cancel it in the app store where you
bought it. RevenueCat, Apple and Google keep their own purchase records as the
law requires. Uninstalling the app does not by itself delete server records, so
delete your account first if you want it gone.

If you cannot open the app, email support@games.w3dev.app and we will delete the
account for you within 30 days, or use `<deletion request URL, required by Google
Play, to be provided in task 29>`.

## Children

The app is not designed for children under 13 and we do not knowingly collect
their personal information. `<Confirm age policy and minimum age by region.>`

## Security

Data is sent over encrypted connections. No system is perfectly secure.

## International transfers

Our providers may process data in countries other than yours.

## Your choices and rights

Depending on where you live, you may have rights to access, correct, delete or
export your data and to withdraw consent. Contact us at the address above. In
the EEA and UK you can change your advertising consent in the app `<once the
privacy options entry exists>` or by clearing the app data.

## Changes

We will post changes here and update the effective date.

---

## Internal notes (not part of the hosted text)

- Sources for each paragraph: wallet and ledger (tasks 26a/26b), RevenueCat
  webhook and sync (26d), AdMob SSV, UMP and daily caps (26h), identity
  (task 23/24).
- In-app deletion is `DELETE /api/games/ludo/account` (2026-12-12).
- Open before hosting: legal entity and contact, the web deletion request URL,
  region age policy, the statutory retention numbers in the Retention
  section, and a Settings entry to reopen the UMP privacy options form (not
  built). Crash reporting wording and the Crashlytics 90 day retention are
  done (task 27); confirm 90 days against Firebase's documentation again at
  hosting time, since Google can change it.
- Crashlytics sends nothing unless the build has a Firebase config and is not
  a debug build; with no config the app uses a no-op reporter. This is why the
  policy can say "released builds".
- Telemetry in the current build is not uploaded; remove or keep the
  "app interactions" sentence depending on whether an upload pipeline ships.
