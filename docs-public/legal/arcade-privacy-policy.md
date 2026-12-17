---
title: Arcade Games Privacy Policy
---

# Arcade Games Privacy Policy

**Last updated: 2026-12-13**

This policy covers six games by W3 Dev Private Limited for Android, iOS and web browsers:

| Game | Package name | Published policy |
|---|---|---|
| Tide Tiles | `app.w3dev.tidetiles` | https://mobile-games-backend.vercel.app/arcade/tide-tiles/privacy |
| Hex Hive | `app.w3dev.hexhive` | https://mobile-games-backend.vercel.app/arcade/hex-hive/privacy |
| Drop & Fuse | `app.w3dev.dropfuse` | https://mobile-games-backend.vercel.app/arcade/drop-fuse/privacy |
| Merge Trails | `app.w3dev.mergetrails` | https://mobile-games-backend.vercel.app/arcade/merge-trails/privacy |
| Element Forge | `app.w3dev.elementforge` | https://mobile-games-backend.vercel.app/arcade/element-forge/privacy |
| Glimmerhorn (Crowd Cannon) | `com.zyberstudio.games.glimmerhorn` | https://mobile-games-backend.vercel.app/arcade/crowd-cannon/privacy |

<Note>
Each game's store listing uses its own published policy URL from the table (the App Store privacy policy URL). The page of a game shows the same text with the game's name. Names are working names until the owner confirms the store names.
</Note>

The whole of each game is playable offline. Optional online features save your progress to the cloud and put your daily result on a leaderboard. This page explains what the games do, and do not, do with your data.

## Summary

- **Offline play collects nothing.** Playing, your best scores and your settings stay on your device and make no network requests.
- **Online features start as an anonymous guest.** The first time you use cloud save or the daily leaderboard the game signs you in as an anonymous guest. You never have to sign in, and there is no email or password.
- **Signing in with Apple or Google is optional.** It only saves your guest profile so you can use it on another device. We keep your account id and which provider you used, never your email address or your real name.
- **Online features send three things:** your account id, an optional display name you choose, and your game data (your saved progress and the moves and score of your daily games).
- **No ads. No in-app purchases. No analytics. No tracking.**

## Information we collect

Only when you use the online features:

| What | Why |
|---|---|
| Account id (a random id created by Firebase Authentication; anonymous until you choose to save your profile) | Tells the server which saves and results are yours |
| Sign-in provider (guest, Apple or Google), only if you save your profile | Lets the game show how your profile is saved |
| Display name (up to 24 letters, digits, spaces or simple punctuation that you type; if you pick none the leaderboard shows "Player" and four digits) | Shown to other players on the daily leaderboard |
| Cloud save: your progress in the game (for example best scores, unlocked levels and settings of the game) | Lets you continue on another device |
| Daily results: the moves of a finished daily game (for a real-time game, your recorded controls), the score the server works out from them, the date and when it was sent | Ranks the daily leaderboard; the server plays the moves again to check them |
| Standard server request data (IP address, time, route) | Kept in ordinary server logs of our host to run and protect the service. We do not use it to identify you |

We do not collect your name, email address, location, contacts, photos, microphone or camera data, advertising id or device identifiers other than the account id above.

When you sign in with Apple or Google, Apple or Google may tell Firebase your email address or name. The game does not ask for them, does not store them in its own database and does not show them to other players.

## Services that process your data

- **Google Firebase Authentication** creates and checks the anonymous guest user and, if you choose, links Sign in with Apple or Sign in with Google to it. Google acts as our service provider for this. Apple and Google process your sign-in under their own privacy policies.
- **Our game server** (Vercel hosting with a PostgreSQL database) stores cloud saves and daily results.

We do not sell your data and we do not share it for advertising.

## Data stored on your device

Your progress, settings and guest sign-in are saved on your device only: in the app's private storage on Android and iOS, and in your browser's local storage on the web. You can remove them by uninstalling the app, clearing the app's storage in your device settings, or clearing the site data in your browser. A new guest id is created if you use online features again after that. If you saved your profile with Apple or Google, you can sign in again on any device and get it back.

If you have turned on your phone's own backup, your system may include the app's save file in that backup. That is done by your device and your operating system provider, not by us.

## Network access

The Android app declares the `INTERNET` permission because the online features need it. They talk to our game server over HTTPS and to Google's sign-in service (and to Apple's or Google's sign-in sheet if you choose to save your profile). All art, sounds and fonts ship inside the app and are not loaded from the internet.

## Other players

Other players see your display name, score, best result (best tile or fastest win) and number of moves on the daily leaderboard. They do not see your account id. Choose a display name you are comfortable showing to strangers.

## Keeping and deleting data

You can delete your online data yourself, as a guest or with a saved profile: open Settings, then Online, choose **Delete my online data** and confirm. This deletes your display name, cloud save and daily results for that game right away. A guest sign-in is also removed from Firebase Authentication. An Apple or Google sign-in is kept, because it is shared with other W3 Dev games; email support@games.w3dev.app if you also want that sign-in removed. Your progress on your device stays there. Uninstalling the app does not by itself delete server records, so delete your online data first if you want it gone.

If you cannot open the app, email support@games.w3dev.app with the game name and we will delete your data for you within 30 days.

## Children's privacy

The games are not designed for children and do not knowingly collect personal information from them. Online features ask for no name or contact details, only a display name you choose; do not use your real name.

## Changes to this policy

If a future version changes what a game collects or shares (for example by adding ads or analytics), we will update this page and the "Last updated" date before that version is released.

## Contact

W3 Dev Private Limited, support@games.w3dev.app
