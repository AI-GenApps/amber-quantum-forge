---
title: Chess Studio Privacy Policy
---

# Chess Studio - Royale Shatranj Privacy Policy

**Last updated: 2026-12-12**

Chess Studio - Royale Shatranj (package name `app.w3dev.chess`), by W3 Dev Private Limited, is a chess game for Android, iOS and web browsers. You can play the
computer, share one phone, solve puzzles and play the daily puzzle completely offline, and you can play other
people online. This page explains what the game does, and does not, do with your data.

<Note>
The published copy of this policy is https://mobile-games-backend.vercel.app/chess/privacy (the App Store privacy policy URL).
</Note>

## Summary

- **Offline modes collect nothing.** Playing the computer, pass and play, puzzles and the daily puzzle make
  no network requests.
- **Online play uses an anonymous guest.** The first time you open online play the game signs you in as an
  anonymous guest. There is no email, password, phone number or social login.
- **Online play sends three things:** your anonymous guest id, the nickname you choose, and your game activity
  (moves, results, time control and online rating).
- **Chat is a fixed list of phrases.** You cannot type free text to other players.
- **No ads. No in-app purchases. No analytics. No tracking.**

## Information we collect

Only when you use online play:

| What | Why |
|---|---|
| Anonymous guest id (a random id created by Firebase Authentication) | Tells the server which games and rating are yours |
| Nickname (3 to 20 characters that you type) | Shown to your opponent and in the lobby |
| Game activity: moves, results, time control, clocks, online rating, the preset chat phrases you send | Runs the game, checks the moves and clocks on the server, settles ratings and lets you rematch |
| Standard server request data (IP address, time, route) | Kept in ordinary server logs of our host to run and protect the service. We do not use it to identify you |

We do not collect your name, email address, location, contacts, photos, microphone or camera data, advertising
id or device identifiers other than the anonymous guest id above.

## Services that process your data

- **Google Firebase Authentication** creates and checks the anonymous guest user. Google acts as our service
  provider for this.
- **Our game server** (Vercel hosting with a PostgreSQL database and Redis) stores matches, ratings and
  nicknames and passes live moves between players.

We do not sell your data and we do not share it for advertising.

## Data stored on your device

Your offline progress (stars, streaks, rating against the computer, settings) and your guest sign-in are saved on
your device only: in the app's private storage on Android and iOS, and in your browser's local storage on the web.
You can remove them by uninstalling the app, clearing the app's storage in your device settings, or clearing the
site data in your browser. A new guest id is created if you sign in again after that.

If you have turned on your phone's own backup, your system may include the app's save file in that backup.
That is done by your device and your operating system provider, not by us.

## Network access

The Android app declares the `INTERNET` permission because online play needs it. Online play talks to our game
server over HTTPS and a secure WebSocket and to Google's sign-in service. All art, sounds and fonts ship inside the
app and are not loaded from the internet.

## Other players

Other players see your nickname, your online rating and your moves. Match data sent to your opponent's app also
contains your random guest id, which the game does not display. Other players cannot send you free text. Choose a nickname you are comfortable showing to strangers.

## Keeping and deleting data

Match records and ratings stay on our server so that finished games, ratings and rematches keep working. To ask
us to delete the data tied to your guest id, email support@games.w3dev.app with your nickname. We delete your player profile, nickname and rating and remove your
guest id from past matches within 30 days.
Uninstalling the app does not by itself delete server records.

## Children's privacy

Chess is not designed for children and does not knowingly collect personal information from them. Online play
asks for no name or contact details, only a nickname you choose; do not use your real name.

## Changes to this policy

If a future version changes what Chess collects or shares (for example by adding Google sign-in, ads or
analytics), we will update this page and the "Last updated" date before that version is released.

## Contact

W3 Dev Private Limited, support@games.w3dev.app
