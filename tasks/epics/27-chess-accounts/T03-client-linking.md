---
epic: 27-chess-accounts
task: T03-client-linking
status: todo
commit_scope: chess
depends_on: [T01, T02]
estimate: L
owner: agent
---

# T03 Client: save, restore and switch profile

## Goal

A guest can save the profile with Apple or Google, a returning player can restore it on a new device,
and the app shows which account is in use. Guest play is never blocked.

## Checklist

- [ ] Add `@capacitor-firebase/authentication` (Capawesome) for native Apple and Google sign-in with
      `skipNativeAuth: true`; turn the returned credential into a Firebase credential
      (`OAuthProvider("apple.com")` with the raw nonce, `GoogleAuthProvider.credential(idToken)`) and call
      `linkWithCredential` on the current anonymous user. Web: `linkWithPopup`. Keep the SDK loaded
      lazily inside `src/online/**` (offline modes stay network-free).
- [ ] After linking, force a fresh Firebase ID token and re-exchange so the API session carries the new
      provider.
- [ ] `auth/credential-already-in-use`: show "This Apple ID already has a saved profile" with "Switch to it"
      (sign in with that credential, re-exchange, reload profile) or "Keep playing as guest".
- [ ] Lobby card and Settings: "Save your profile" (two buttons: Sign in with Apple, Sign in with Google,
      following Apple's and Google's button guidelines) for guests; "Saved with Apple/Google" plus "Sign
      out" for linked players. Sign out returns to a fresh guest.
- [ ] Onboarding of a fresh install: a small "Already have a profile? Sign in" link in the lobby.
- [ ] Copy in `src/copy/online.ts`; Shatranj styling; tests for the state machine (guest, linking,
      linked, conflict, switch, sign out) with a fake Firebase.
- [ ] The 15 s sign-in timeout and error-code line from the 1.0 fix apply to linking too.
