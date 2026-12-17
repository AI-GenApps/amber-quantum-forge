---
title: Glimmerhorn Privacy Policy
---

# Glimmerhorn Privacy Policy

**Last updated: 2026-12-16**

Glimmerhorn (package name `com.zyberstudio.games.glimmerhorn`), by W3 Dev Private Limited, is a free lane-defence
game for iPhone, Android and web browsers. The whole game, including all 60 levels, upgrades, the Lantern Isle and
the daily challenge, works completely offline. Going online is optional and adds a cloud copy of your progress and
a daily leaderboard. This page explains what the game does, and does not, do with your data.

<Note>
The published copy of this policy is https://mobile-games-backend.vercel.app/glimmerhorn/privacy (the App Store and Google Play privacy policy URL). Delete account page: https://mobile-games-backend.vercel.app/glimmerhorn/delete-account. Support: https://mobile-games-backend.vercel.app/glimmerhorn/support.
</Note>

## Summary

- **Playing collects nothing.** Every level, upgrade and daily challenge runs on your device and makes no network
  requests.
- **Online features start as an anonymous guest.** The first time you turn on cloud save or the daily leaderboard
  the game signs you in as an anonymous guest. You never have to sign in, and there is no email or password to
  create.
- **Signing in with Apple or Google is optional.** It only saves your guest profile so you can use it on another
  device. Apple or Google then tells our sign-in service your email address (or Apple's private relay address), and
  sometimes your name and profile picture link.
- **Online features send:** your account id, your game progress (a copy of your save) and the recorded controls and
  score of daily challenges you finish.
- **There is no chat and no free text between players.** The leaderboard shows only a rank, a display name (if one
  is set, otherwise "Player") and a score.
- **No ads. No in-app purchases. No analytics. No tracking.**

## Information we collect

Only when you use online features:

- **Account id** (a random id created by Firebase Authentication), so the server knows which cloud save and daily
  results are yours. It is anonymous until you choose to save your profile.
- **Sign-in provider** (guest, Apple or Google), only if you save your profile.
- **Email address, name and profile picture link**, only if you save your profile with Apple or Google and the
  provider shares them. They are held by Firebase Authentication and in our account record, are used only to run
  your sign-in and to find your profile if you ask us to delete it, and are never shown to other players. If you use
  Apple's Hide My Email, we only get Apple's private relay address.
- **Display name** (up to 24 letters, digits, spaces or simple punctuation), shown on the daily leaderboard. This
  version of the game does not ask you for one, so entries show as "Player" unless a name has been set on your
  profile.
- **Cloud save:** your coins, gems, stars and best scores per level, cannon upgrades, buildings, champions and
  skins, your daily streak and your settings.
- **Daily results:** the date, the recorded controls of a finished daily challenge and the score the server works
  out from them. The server plays the controls again to check them.
- **Standard server request data** (IP address, time, route), kept in our host's ordinary server logs to run and
  protect the service. We do not use it to identify you.

We do not collect your location, contacts, photos, microphone or camera data, advertising id or device identifiers
other than the account id above. The game contains no advertising, analytics or crash-reporting code.

## Services that process your data

- **Google Firebase Authentication** creates and checks the anonymous guest user and, if you choose, links Sign in
  with Apple or Sign in with Google to it, as our service provider. Apple and Google process your sign-in under
  their own privacy policies.
- **Our game server** (Vercel hosting with a PostgreSQL database) stores your account record, cloud save and daily
  results.
- **Web version only:** the browser version is served as static files by Cloudflare, which keeps ordinary access
  logs. The iPhone and Android apps carry all art and sounds inside the app and load nothing from Cloudflare.

We do not sell your data and we do not share it for advertising.

## Data stored on your device

Your progress, settings and guest sign-in are saved on your device: in the app's private storage on Android and
iOS, and in your browser's local storage on the web. You can remove them by uninstalling the app, clearing the
app's storage in your device settings, or clearing the site data in your browser. A new guest id is created if you
use an online feature again after that. If your device backup is turned on, your operating system may include the
app's save in that backup; that is done by your device and your operating system provider, not by us.

## Network access

The Android app declares the `INTERNET` permission because the optional online features need it. They talk to our
game server over HTTPS and to Google's sign-in service (and to Apple's or Google's sign-in sheet if you choose to
save your profile). The game asks for no other permission.

## Other players

Other players see your rank, your display name (or "Player") and your score on the daily leaderboard. They never see
your account id, email address or name from your sign-in.

## Keeping and deleting data

You can delete your online data yourself, as a guest or with a saved profile: open Settings, then Account, choose
**Delete account** and confirm twice. This deletes your display name, your cloud save and every daily result (and so
your leaderboard entries) right away. A guest sign-in is also removed from Firebase Authentication. An Apple or
Google sign-in is kept, because it is shared with other W3 Dev games; email support@games.w3dev.app if you also want
that sign-in removed. Your progress stays on your device unless you choose to erase it too. Uninstalling the app
does not by itself delete server records, so delete your account first if you want it gone. Exactly what is deleted
and kept is described at https://mobile-games-backend.vercel.app/glimmerhorn/delete-account.

If you cannot open the app, email support@games.w3dev.app with the subject "Delete my Glimmerhorn account" and we
will delete your data for you within 30 days.

## Children's privacy

The game is not designed for children and does not knowingly collect personal information from them. Online
features ask for no name or contact details; do not use your real name as a display name.

## Changes to this policy

If a future version changes what the game collects or shares (for example by adding ads, purchases or analytics),
we will update this page and the date above before that version is released.

## Contact

W3 Dev Private Limited · support@games.w3dev.app
