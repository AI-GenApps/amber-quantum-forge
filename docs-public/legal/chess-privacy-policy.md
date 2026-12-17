---
title: Chess Studio Privacy Policy
---

# Chess Studio - Royale Shatranj Privacy Policy

**Last updated: 2026-12-17**

Chess Studio - Royale Shatranj (package name `app.w3dev.chess`), by W3 Dev Private Limited, is a chess game for Android, iOS and web browsers. You can play the
computer, share one phone, solve puzzles and play the daily puzzle completely offline, and you can play other
people online. This page explains what the game does, and does not, do with your data.

<Note>
The published copy of this policy is https://mobile-games-backend.vercel.app/chess/privacy (the App Store privacy policy URL).
</Note>

## Summary

- **Offline modes collect nothing.** Playing the computer, pass and play, puzzles and the daily puzzle make
  no network requests.
- **Online play starts as an anonymous guest.** The first time you open online play the game signs you in as an
  anonymous guest. You never have to sign in, and there is no email or password.
- **Signing in with Apple or Google is optional.** It only saves your guest profile so you can use it on another
  device. You can add both Apple and Google to the same profile. We keep your account id and which provider you used, never your email address or your real name.
- **Online play sends three things:** your account id (the anonymous guest id, or the same id once you save your
  profile), the username you choose, and your game activity (moves, results, time control and online rating).
- **The Daily memory challenge has a public leaderboard.** Memory training is offline too, but if you submit
  your score for the day, your username, accuracy and time are shown to everyone on that day's leaderboard.
  It is deleted with your online profile.
- **Chat is a fixed list of phrases.** You cannot type free text to other players.
- **No ads. No in-app purchases. No analytics. No tracking.**

## Information we collect

Only when you use online play:

| What | Why |
|---|---|
| Account id (a random id created by Firebase Authentication; anonymous until you choose to save your profile) | Tells the server which games and rating are yours |
| Sign-in provider (guest, Apple or Google), only if you save your profile; the app lists both on your device if you added both | Lets the game show "Saved with Apple" or "Saved with Google" |
| Username (3 to 20 letters, digits or underscores that you type; guests get a `guest_` prefix) | Shown to your opponent and in the lobby |
| Game activity: moves, results, time control, clocks, online rating, the preset chat phrases you send | Runs the game, checks the moves and clocks on the server, settles ratings and lets you rematch |
| Daily memory challenge score, only if you submit it: the day, the pieces you placed, your accuracy and your time | Ranks you on that day's public leaderboard (one score per player per day, checked by the server) |
| Standard server request data (IP address, time, route) | Kept in ordinary server logs of our host to run and protect the service. We do not use it to identify you |

We do not collect your name, email address, location, contacts, photos, microphone or camera data, advertising
id or device identifiers other than the account id above.

When you sign in with Apple or Google, Apple or Google may tell Firebase your email address or name. The game
does not ask for them, does not store them in its own database and does not show them to other players. The
Online profile page of Settings shows you the email of the account you signed in with; the app reads it from your
sign-in on your own device, keeps it there and never sends it to us. If you use Apple's Hide My Email, nothing about
your real address reaches the game, and the page shows the relay address Apple gave it.

## Services that process your data

- **Google Firebase Authentication** creates and checks the anonymous guest user and, if you choose, links Sign in
  with Apple or Sign in with Google to it. Google acts as our service provider for this. Apple and Google process
  your sign-in under their own privacy policies.
- **Our game server** (Vercel hosting with a PostgreSQL database and Redis) stores matches, ratings and
  usernames and passes live moves between players.

We do not sell your data and we do not share it for advertising.

## Data stored on your device

Your offline progress (stars, streaks, rating against the computer, settings) and your guest sign-in are saved on
your device only: in the app's private storage on Android and iOS, and in your browser's local storage on the web.
You can remove them by uninstalling the app, clearing the app's storage in your device settings, or clearing the
site data in your browser. A new guest id is created if you sign in again after that. If you saved your profile with Apple or Google, you
can sign in again on any device and get it back.

If you have turned on your phone's own backup, your system may include the app's save file in that backup.
That is done by your device and your operating system provider, not by us.

## Network access

The Android app declares the `INTERNET` permission because online play needs it. Online play talks to our game
server over HTTPS and a secure WebSocket and to Google's sign-in service (and to Apple's or Google's sign-in
sheet if you choose to save your profile). All art, sounds and fonts ship inside the
app and are not loaded from the internet.

## Other players

Online matches may include AI opponents when no other player is available. An AI opponent plays only casual (unrated) quick matches and never changes your rating.

Other players see your username, your online rating and your moves. Anyone who opens the Daily memory challenge
leaderboard sees the username, accuracy and time of every player who submitted a score that day, the same
username you use in online games; your account id is not shown there. Match data sent to your opponent's app also
contains your random guest id, which the game does not display. Other players cannot send you free text. Choose a username you are comfortable showing to strangers.

## Keeping and deleting data

You can delete your online profile yourself, as a guest or with a saved profile: open Settings, choose **Delete my
online profile** and confirm twice. This deletes your username, rating, online game history and your Daily memory challenge scores right away. A guest
sign-in is also removed from Firebase Authentication. An Apple or Google sign-in is kept, because it is shared with
other W3 Dev games; email support@games.w3dev.app if you also want that sign-in removed. Opponents who played you keep a record of that game that shows
"Deleted player" instead of your username. Your offline progress stays on your device. Uninstalling the app does not
by itself delete server records, so delete your online profile first if you want it gone.

If you cannot open the app, email support@games.w3dev.app with your username and we will delete the profile for you
within 30 days.

## Children's privacy

Chess is not designed for children and does not knowingly collect personal information from them. Online play
asks for no name or contact details, only a username you choose; do not use your real name.

## Changes to this policy

If a future version changes what Chess collects or shares (for example by adding ads or analytics), we will update this page and the "Last updated" date before that version is released.

## Contact

W3 Dev Private Limited, support@games.w3dev.app
