# Build 6 phone check (Ludo Vortex debug, app.w3dev.ludo.debug, W3Dev's iPhone 12)

Screenshots (in this folder)

- 00-onboarding.png: first screen after launch, "Welcome to Ludo Vortex" with Skip / Get Started. Dismissed with Skip.
- 01-lobby.png: lobby after Skip (Computer, Pass N Play, Play with Friends, Online, Store, Settings).
- 02-settings-account.png: Settings scrolled to the Account panel ("Save your progress", Sign in with Apple, Sign in with Google, "Already have a profile? Sign in").
- 03-apple-sheet.png: system "Sign in with Apple" sheet ("Create an account for Ludo Vortex using your Apple Account (w3dev.apple@gmail.com)"). Cancelled with the X, never authenticated.
- 04-after-apple-cancel.png: Settings after cancelling Apple. No error or notice.
- 05-google-sheet.png: system consent alert "“ludo” Wants to Use “accounts.google.com” to Sign In" (Cancel / Continue). Cancelled.
- 06-after-google-cancel.png: Settings after cancelling Google. No error or notice.
- 07-already-profile-sign-in.png: "Sign in" sheet: "Signing in to a saved profile replaces the guest on this device. Guest progress is not carried over." with Apple, Google, Cancel. Backed out with Cancel.
- 08-settings-delete-visible.png: Settings scrolled so Delete account is visible.
- 09-delete-confirm-1.png: first confirmation "Delete account?" with Continue / Keep my account. Continue tapped to reach step 2.
- 10-delete-confirm-2.png: second confirmation "Are you sure?" / "This cannot be undone." with Delete account (red) / Keep my account. Keep my account tapped.
- 11-after-delete-keep.png: Settings after Keep my account. Nothing deleted, panel unchanged.
- 12-daily-rewards-unexpected.png: Daily Rewards screen that appeared after Back from Settings (not expected). Backed out, nothing claimed.
- 13-computer-setup.png: "Play vs Computer" setup (Classic ruleset, 4 players, medium bots, Start).
- 14-game-board.png: board after Start ("You, your move", "Roll dice" button).
- 15-pause-dialog.png: Paused dialog (Sound/Music/Vibration, board layout, dice position, Resume / Quit). Resume tapped.
- 16-after-quit.png: lobby after Quit from the pause dialog. No confirmation prompt.

Errors, crashes and oddities

- `agent-device open ... --relaunch` failed with "COMMAND_FAILED: Failed to terminate iOS app" (hint: device unlocked/trusted). Opening without --relaunch worked, and the install had already launched the app.
- The first screen after launch was onboarding, not the lobby. The status bar shows a "◄ Chess" back link; the Chess test app was not touched.
- The Google consent alert names the app "ludo", not "Ludo Vortex" (likely the bundle/display name for the OAuth prompt).
- The Apple sheet pre-selects "Hide My Email" and shows the Apple account e-mail, as expected for a real Apple account on the device. Nothing was confirmed.
- While the Apple or Google sheet was open, the account buttons read as disabled in the accessibility tree.
- Settings wallet read "0 / 0 / 1" (coins, diamonds, level) on first open. Later, the lobby read 16450 coins, 10 diamonds, level 5 (balance changed between screens; not diagnosed).
- After Back from Settings, a Daily Rewards screen appeared with "Day 2 is ready to claim." It was not claimed.
- A single Back from Settings went to the Daily Rewards screen, not the lobby. A second Back returned to the lobby. Cause not confirmed (the Back target may have been the lobby daily reward button).
- Snapshots were slow during the run (p95 about 6.8 s), a warning from agent-device.
- No layout overflow was seen in the captured screens.

## Orchestrator notes
- 12-daily-rewards: expected behaviour. The daily reward auto-opens once per day only when the lobby is uncovered and the wallet has loaded. It waited while Settings was open and opened as soon as the lobby was showing again.
- 01-lobby 0/0/1: the wallet had not loaded yet right after onboarding; it showed 16450 coins, 10 diamonds and level 5 once loaded.
- 05-google-sheet "“ludo” Wants to Use…": iOS uses CFBundleName here. Fixed for build 6 by setting CFBundleName to "Ludo Vortex".
