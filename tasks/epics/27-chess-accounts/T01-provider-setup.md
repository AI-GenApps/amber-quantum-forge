---
epic: 27-chess-accounts
task: T01-provider-setup
status: todo
commit_scope: chess
depends_on: []
estimate: S
owner: human + agent
---

# T01 Provider setup in Apple, Google and Firebase consoles

## Goal

Everything outside the code that Apple and Google sign-in need, for iOS, Android and web.

## Owner steps (need console access the agent may not have)

- [ ] Firebase console, project `w3dev-games`: enable the **Apple** and **Google** sign-in providers.
- [ ] Apple Developer (team 54GU9HH6YU): add the **Sign in with Apple** capability to App ID
      `app.w3dev.chess`; create a Services ID (for web and Firebase) with the Firebase handler
      `https://w3dev-games.firebaseapp.com/__/auth/handler` as return URL; create a Sign in with Apple
      key and enter Services ID, team ID, key ID and the key in Firebase's Apple provider.
- [ ] Firebase: register an **iOS app** for `app.w3dev.chess` and download `GoogleService-Info.plist`
      (gives the iOS Google OAuth client and its reversed client ID URL scheme). Register an Android app
      too if the Android build ships in 1.1.
- [ ] Firebase authorised domains: the production web host(s) of the chess web build.

## Agent steps

- [ ] Write the exact click-by-click checklist with screenshots via ego-browser where the owner's
      logged-in session allows it, and do the steps the owner approves.
- [ ] Add the Sign in with Apple entitlement to the Xcode project; add the Google reversed client ID
      URL scheme to Info.plist; keep `GoogleService-Info.plist` out of git if it is treated as
      config (it is not secret, but follow the repo's existing practice for Ludo).
- [ ] Record the IDs (not keys) in `.agents/games/chess/` and the setup in docs-internal.
