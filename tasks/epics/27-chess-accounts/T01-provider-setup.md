---
epic: 27-chess-accounts
task: T01-provider-setup
status: done
commit_scope: chess
depends_on: []
estimate: S
owner: human + agent
---

# T01 Provider setup in Apple, Google and Firebase consoles

## Goal

Everything outside the code that Apple and Google sign-in need, for iOS, Android and web.

## Owner steps (need console access the agent may not have)

- [x] Firebase console, project `w3dev-games`: enable the **Apple** and **Google** sign-in providers.
- [x] Apple Developer (team 54GU9HH6YU): add the **Sign in with Apple** capability to App ID
      `app.w3dev.chess`; create a Services ID (for web and Firebase) with the Firebase handler
      `https://w3dev-games.firebaseapp.com/__/auth/handler` as return URL; create a Sign in with Apple
      key and enter Services ID, team ID, key ID and the key in Firebase's Apple provider.
- [x] Firebase: register an **iOS app** for `app.w3dev.chess` and download `GoogleService-Info.plist`
      (gives the iOS Google OAuth client and its reversed client ID URL scheme). Register an Android app
      too if the Android build ships in 1.1.
- [x] Firebase authorised domains: the production web host(s) of the chess web build.

## Agent steps

- [x] Write the exact click-by-click checklist with screenshots via ego-browser where the owner's
      logged-in session allows it, and do the steps the owner approves.
- [x] Add the Sign in with Apple entitlement to the Xcode project; add the Google reversed client ID
      URL scheme to Info.plist; keep `GoogleService-Info.plist` out of git if it is treated as
      config (it is not secret, but follow the repo's existing practice for Ludo).
- [x] Record the IDs (not keys) in `.agents/games/chess/` and the setup in docs-internal.

## Result (2026-12-12)

- Firebase iOS app "Chess Studio" registered: `1:698799279720:ios:d781d7e9e083f92a98f5dd`
  (iOS OAuth client `698799279720-cehss4jhgsa6i1564ltqgkav7h76p6dj.apps.googleusercontent.com`,
  URL scheme `com.googleusercontent.apps.698799279720-cehss4jhgsa6i1564ltqgkav7h76p6dj`).
- Google provider was already enabled (web client `698799279720-mq1f5d1gpi7o2npct3nmdvpq93s9p73p`).
- Apple: Sign in with Apple capability (primary App ID) on `app.w3dev.chess`; Services ID
  `app.w3dev.chess.signin` with domain `w3dev-games.firebaseapp.com` and return URL
  `https://w3dev-games.firebaseapp.com/__/auth/handler`; key `BMT8Y77P7K` (private key kept outside the
  repo at `~/.asc/keys/AuthKey_BMT8Y77P7K.p8`); Firebase `apple.com` provider enabled with that Services
  ID, team 54GU9HH6YU, key ID and bundle ID `app.w3dev.chess` (set through the Identity Toolkit admin API
  with the project's Firebase service account).
- Authorised domains: `localhost`, `w3dev-games.firebaseapp.com`, `w3dev-games.web.app`. Add the chess
  web host when the web build is published.
