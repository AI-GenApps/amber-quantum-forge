# Epic 28 — Owner QA checklist (browser, Android, iOS)

Run after the branch is merged and the live backend has the additive migration `0015_solitaire_online.sql`
(see `docs-internal/gaming/solitaire.md`, "Before the owner tests online"). Tick each line; write what you
saw next to any line that fails. Brand name is still the working name (open question Q1).

## 0. Setup

- [ ] `bun install`, then `cp apps-games/solitaire/.env.example apps-games/solitaire/.env.production.local`
  and fill in the four public `VITE_FIREBASE_*` values (`VITE_API_BASE_URL` may stay empty: a production
  build uses `https://mobile-games-backend.vercel.app`).
- [ ] Firebase console, project `w3dev-games`: Anonymous, Apple and Google sign-in providers on. Register an
  iOS app `app.w3dev.solitaire` and an Android app `app.w3dev.solitaire` (add the debug and release SHA-1
  to the Android app). Download `GoogleService-Info.plist` to `apps-games/solitaire/ios/App/App/` and
  `google-services.json` to `apps-games/solitaire/android/app/` (both are gitignored; never commit them).
- [ ] Put the iOS reversed client id into `ios/App/App/Info.plist` (`CFBundleURLSchemes`, replacing
  `com.googleusercontent.apps.YOUR_IOS_OAUTH_CLIENT_ID`).

## 1. Browser (desktop and phone width)

`bun run --filter @web-games/solitaire dev` (port 4018), then check at 1440 x 900 and 390 x 844.

- [ ] Home shows the three variant tiles, Daily, Stats, Settings, How to play; first run shows onboarding.
- [ ] **Klondike draw 1 and draw 3**: deal, tap-to-move, drag, stock draw and recycle, undo and redo, hint,
  auto-move, auto-complete, win celebration, stars awarded once.
- [ ] **Spider 1, 2 and 4 suits**: build and move runs, deal a row (blocked while a pile is empty), a full
  run leaves the table, win after 8 runs. "Winnable only" is greyed out for 4 suits (not certified).
- [ ] **FreeCell**: cells, multi-card move limit, auto-complete, win.
- [ ] Restart this deal, new deal, a seed code deal, leave and Continue restores the game.
- [ ] **Daily**: one deal per variant, streak and medallions update, archive of 30 days, archive win gives
  stars but does not extend the streak.
- [ ] Stats per variant; Collection unlocks at the star thresholds (10, 15, 30, 40, 60, 80, 100).
- [ ] Settings: sound, music, haptics, left-handed, large indices, four-colour suits, high contrast,
  reduce motion, auto-move, hint level all take effect. Keyboard-only play works; focus is visible.
- [ ] With no `.env` the Settings screen shows no online entry and DevTools shows no foreign requests.

## 2. Online (browser first, against the live backend)

- [ ] Settings, Online account: "Turn on online features" explains what is sent, then creates a guest.
- [ ] Display name change: 2 to 20 characters; bad names are refused before the request.
- [ ] Win a daily deal: the result is sent, Daily leaderboards shows your row (rank, moves, time, score).
- [ ] Cloud save: play on device A, turn on online on device B with the same login, "Sync now": stars and
  stats merge; two different unfinished games ask Keep this device or Keep the cloud copy.
- [ ] Save with Apple and with Google (the other login can be added to the same profile); a login that
  already belongs to another profile ends in "That login belongs to another account".
- [ ] Offline: turn the network off mid-game; play continues, results queue, and send when it returns.
- [ ] **Delete account**: Settings, Online account and cloud save, Delete account (two steps, optional
  "also erase my progress on this device"). Afterwards the leaderboard row is gone, progress stays on the
  device unless erased, and a new guest starts clean.

## 3. Android (device or emulator)

`bun run --filter @web-games/solitaire cap:sync`, open `apps-games/solitaire/android` in Android Studio, run.

- [ ] Launcher icon (adaptive, round) and splash show the parchment card with the brass flame on teal.
- [ ] Phone is locked to portrait; a tablet (smallest width 600 dp or more) rotates to landscape and the
  table re-lays out.
- [ ] Status and navigation bars are teal; no web-view flash of white on start.
- [ ] Haptics on moves and wins; Share works from the win sheet.
- [ ] Google sign-in sheet (with `google-services.json` present), link, sync, delete.
- [ ] Airplane mode: all three variants and Daily are fully playable.

## 4. iOS (device or simulator)

`bun run --filter @web-games/solitaire cap:sync`, open `apps-games/solitaire/ios/App/App.xcodeproj` in Xcode
(regenerate with `xcodegen generate` in `ios/App` after editing `project.yml`), set your team, run.

- [ ] App icon (opaque, no alpha) and splash (light and dark) show the card with the flame on teal.
- [ ] iPhone is portrait only; iPad rotates to all four orientations.
- [ ] Sign in with Apple and with Google sheets work, link to the guest, sync, delete.
- [ ] Haptics, safe areas (notch, home indicator) and Dynamic Island do not overlap the table.
- [ ] Airplane mode: all three variants and Daily are fully playable.

## 5. Store submission prep (human)

- [ ] Close open question Q1 (brand name) and run a store and trademark search; update `brand.ts`.
- [ ] Privacy URL `https://mobile-games-backend.vercel.app/solitaire/privacy` loads (deploy needed).
- [ ] Play Console and App Store Connect forms filled from `.agents/games/solitaire/store-listing.md`.
- [ ] Five phone screenshots captured (Home, Klondike, Spider, FreeCell, Daily); feature graphic given its
  wordmark.
