---
title: Solitaire Pack Privacy Policy
---

# Hearthfold - Solitaire Pack Privacy Policy

**Last updated: 2026-12-13**

Hearthfold (package name `app.w3dev.solitaire`), by W3 Dev Private Limited, is a solitaire game with three
variants (Klondike, Spider and FreeCell) for Android, iOS and web browsers. The whole game, including daily deals,
stars, streaks and statistics, works completely offline. Going online is optional and adds a cloud copy of your
progress and a daily leaderboard. This page explains what the game does, and does not, do with your data.

<Note>
The published copy of this policy is https://mobile-games-backend.vercel.app/solitaire/privacy (the App Store and Google Play privacy policy URL).
</Note>

## Summary

- **Playing collects nothing.** Every variant, the daily deals, stars, streaks and statistics run on your device
  and make no network requests.
- **Online features start as an anonymous guest.** The first time you choose an online feature (cloud save or the
  daily leaderboard) the game signs you in as an anonymous guest. You never have to sign in, and there is no email
  or password.
- **Signing in with Apple or Google is optional.** It only saves your guest profile so you can use it on another
  device. We keep your account id and which provider you used, never your email address or your real name.
- **Online features send three things:** your account id, a display name you choose, and your game progress (a
  copy of your save and the winning moves of daily deals you submit).
- **There is no chat and no free text between players.** The leaderboard shows only a display name, a rank, moves,
  time and score.
- **No ads. No in-app purchases. No analytics. No tracking.**

## Information we collect

Only when you use online features:

| What | Why |
|---|---|
| Account id (a random id created by Firebase Authentication; anonymous until you choose to save your profile) | Tells the server which cloud save and daily results are yours |
| Sign-in provider (guest, Apple or Google), only if you save your profile | Lets the game show "Saved with Apple" or "Saved with Google" |
| Display name (2 to 20 letters, digits, underscores, hyphens or spaces that you type; a name like `Player1234` is generated until you change it) | Shown on the daily leaderboard |
| Cloud save: your settings, statistics, stars, daily streak and results, unlocked look choices and any game you have in progress | Lets you continue on another device and restores your progress after a reinstall |
| Daily results: the date, variant, number of moves, time, score and the list of moves of a daily deal you finished | Checks the result on the server and ranks it on the leaderboard |
| Standard server request data (IP address, time, route) | Kept in ordinary server logs of our host to run and protect the service. We do not use it to identify you |

We do not collect your name, email address, location, contacts, photos, microphone or camera data, advertising
id or device identifiers other than the account id above.

When you sign in with Apple or Google, Apple or Google may tell Firebase your email address or name. The game
does not ask for them, does not store them in its own database and does not show them to other players. The app
may show you the email of the account you signed in with; it reads it from your sign-in on your own device, keeps
it there and never sends it to us. If you use Apple's Hide My Email, nothing about your real address reaches the
game.

## Services that process your data

- **Google Firebase Authentication** creates and checks the anonymous guest user and, if you choose, links Sign in
  with Apple or Sign in with Google to it. Google acts as our service provider for this. Apple and Google process
  your sign-in under their own privacy policies.
- **Our game server** (Vercel hosting with a PostgreSQL database) stores your display name, your cloud save and your
  daily results.

We do not sell your data and we do not share it for advertising.

## Data stored on your device

Your progress (stars, streaks, statistics, settings and any game in progress) is saved on your device: in the app's
private storage on Android and iOS, and in your browser's local storage on the web. You can remove it by
uninstalling the app, clearing the app's storage in your device settings, or clearing the site data in your
browser. A new guest id is created if you use an online feature again after that. If you saved your profile with
Apple or Google, you can sign in again on any device and get your cloud save back.

If you have turned on your phone's own backup, your system may include the app's save file in that backup. That is
done by your device and your operating system provider, not by us.

## Network access

The Android app declares the `INTERNET` permission because the optional online features need it. They talk to our
game server over HTTPS and to Google's sign-in service (and to Apple's or Google's sign-in sheet if you choose to
save your profile). All art, sounds and fonts ship inside the app and are not loaded from the internet.

## Other players

Other players see your display name, your rank, your moves, your time and your score on the daily leaderboard. They
never see your account id. Choose a display name you are comfortable showing to strangers.

## Keeping and deleting data

You can delete your online data yourself, as a guest or with a saved profile: open Settings, then Online account and
cloud save, choose **Delete account** and confirm. This deletes your display name, your cloud save and every daily result (and so your
leaderboard entries) right away. A guest sign-in is also removed from Firebase Authentication. An Apple or Google
sign-in is kept, because it is shared with other W3 Dev games; email support@games.w3dev.app if you also want that
sign-in removed. Your progress stays on your device. Uninstalling the app does not by itself delete server
records, so delete your online data first if you want it gone.

If you cannot open the app, email support@games.w3dev.app with your display name and we will delete your data for
you within 30 days.

## Children's privacy

Hearthfold is not designed for children and does not knowingly collect personal information from them. Online
features ask for no name or contact details, only a display name you choose; do not use your real name.

## Changes to this policy

If a future version changes what the game collects or shares (for example by adding ads or analytics), we will
update this page and the "Last updated" date before that version is released.

## Contact

W3 Dev Private Limited, support@games.w3dev.app
