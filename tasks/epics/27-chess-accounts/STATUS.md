# Epic 27 — Chess accounts (save your profile with Apple or Google)

Status: in progress (2026-12-12): T01 done; T02 and T03/T04 being built. Target: Chess Studio 1.1, after TestFlight feedback on 1.0.

## Purpose

Today every online player is an anonymous Firebase guest tied to one install: deleting the app or
changing phone loses the nickname, rating and game history, and the same player cannot use iPhone and
web together. This epic lets a guest **save the profile** by linking Sign in with Apple or Google to the
existing guest account, and restore it on another device, without ever blocking guest play.

Slug `chess`, appId `app.w3dev.chess`, App Store Connect app 6846404738, Firebase project
`w3dev-games`, backend Vercel project `mobile-games-backend`. Knowledge base: `.agents/games/chess/`.

## Decisions (owner confirmed 2026-12-12)

| # | Decision |
|---|---|
| 1 | Guest play stays the default; signing in is optional and never required to play online |
| 2 | Providers: Sign in with Apple and Google, both on iOS, Android and web. Apple guideline 4.8 requires Apple whenever Google is offered |
| 3 | Linking, not replacing: Firebase `linkWithCredential` upgrades the guest uid in place, so the server keeps the same `chess_players` row, rating and history. `/api/auth/exchange` already re-reads the provider on the next exchange |
| 4 | Native sign-in through `@capacitor-firebase/authentication` (skipNativeAuth: true) to get the Apple/Google credential, then link with the Firebase JS SDK that the app already uses. Web uses the Firebase popup flow |
| 5 | Credential already linked to another account (player signed in on another device before): offer "Switch to your saved profile". The current guest's games stay with the abandoned guest; no server-side merge in 1.1 |
| 6 | Data minimisation: the chess game does not need email or real name. Nickname stays the only public name; Apple "Hide My Email" is fine. App Privacy adds only what is actually stored |
| 7 | Account deletion in the app (Apple guideline 5.1.1(v)) for every player, guest or linked: deletes the chess player, revokes refresh tokens and deletes the Firebase user; past games keep the opponent's record with "Deleted player" |
| 8 | Game Center and Google Play Games are out of scope for 1.1; they come later for leaderboards and achievements (T06), linked to the main account, not as the identity |
| 9 | Work happens directly on `main` (owner, 2026-12-12): no feature PRs; push only when the owner says |

## Tasks

| ID | Task | Owner | Status |
|---|---|---|---|
| T01 | Provider setup in Apple, Google and Firebase consoles ([T01-provider-setup.md](T01-provider-setup.md)) | human + agent | [x] |
| T02 | Server: account status, deletion and test-player support ([T02-server.md](T02-server.md)) | agent | [ ] |
| T03 | Client: save, restore and switch profile ([T03-client-linking.md](T03-client-linking.md)) | agent | [ ] |
| T04 | Client: delete account, privacy copy and store answers ([T04-deletion-and-privacy.md](T04-deletion-and-privacy.md)) | agent | [ ] |
| T05 | Device verification and TestFlight build ([T05-device-and-testflight.md](T05-device-and-testflight.md)) | agent | [ ] |
| T06 | Later: Game Center and Play Games leaderboards ([T06-game-services-later.md](T06-game-services-later.md)) | agent | parked |

## Execution order

T01 (owner console steps) can run alongside T02. T03 needs T01 and T02. T04 needs T02. T05 needs T03
and T04. T06 is parked.

## Rules for every task

- Chess tests, `bun run check`, `bun run typecheck` and the chess API tests pass before each commit;
  lowercase conventional commits with scope `chess`; never `--no-verify`.
- Never change Vercel env vars, never run `db:push`, never touch the production database without the
  owner's explicit approval for that specific change. Prefer no schema migration.
- Device control (installs, taps, screenshots) goes through haiku agents only. Evidence goes in
  `.agents/resources/<date>/<topic>/`.
- Record decisions in `.agents/games/chess/decisions-log.md`.

## Verification gate

1. A guest on the iPhone saves the profile with Apple, deletes the app, reinstalls, signs in with Apple
   and gets the same nickname, rating and game history.
2. The same with Google, on the web build and on the iPhone.
3. Signing in on a second device with an already-saved profile switches to it (decision 5).
4. Deleting the account removes it: the next launch is a fresh guest; the server returns 404 for the
   old player; the opponent's history shows "Deleted player".
5. Guest play without signing in still works exactly as in 1.0.
6. Online games against `bun run chess-admin` test players still work end to end.
