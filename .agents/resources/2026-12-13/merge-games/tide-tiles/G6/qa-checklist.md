# Tide Tiles — owner QA checklist (before approving TestFlight)

Build status (G6, local only): simulator Debug build and unsigned Release archive succeeded, see `debug-build.log` and `release-archive.log`. Nothing was uploaded; no Apple, Firebase or store resource exists.

## Decisions to confirm
- [ ] Store name: Tide Tiles, Brinebound or Ebbline (`.agents/games/tide-tiles/store-listing.md`; search both stores first).
- [ ] iPhone only, portrait (Q17).
- [ ] Undo is 3 per classic run (Q8); balance feels fair (Q5).
- [ ] Art accepted (Q9), including the icon on the home screen and the splash in light and dark.
- [ ] No leaderboard name editor in v1 (Q11) and the privacy page wording (Q16).

## Offline pass (airplane mode, a real iPhone or the simulator)
- [ ] First launch: splash, then the three-step intro; skipping works.
- [ ] Classic run: swipe in all four directions; merges, score, the tide meter, one new pebble per swipe.
- [ ] Tide rises on swipe 8 and 16 (one row, then two); frozen tiles do not move or merge; merging a scallop or better pushes the tide back and thaws tiles.
- [ ] Game over when no slide is possible; result sheet, share, play again.
- [ ] Undo three times, then it is disabled. No undo on the Daily Tide.
- [ ] Leave mid-run, kill the app, relaunch: the run resumes.
- [ ] Settings: sound, haptics, reduce motion, high contrast, colour-blind tiles, numbers on tiles, reset progress.
- [ ] Portrait lock holds when rotating the phone; status bar and launch screen match the teal background (no white flash).

## Online pass (TestFlight mode only, after the Firebase app and env exist)
- [ ] Sign in with Apple, sign in with Google (URL scheme filled in), sign out, sign in again.
- [ ] Cloud save syncs to a second device; progress merges, nothing is lost.
- [ ] Daily result appears on the leaderboard with the server score; a second attempt is refused.
- [ ] Delete account (Settings > Account) removes the profile; offline play still works.
- [ ] Airplane mode: online chips say offline and retry; play is not blocked.

## Release hygiene
- [ ] App Store Connect record created for `app.w3dev.tidetiles` (Q13); privacy labels and age answers pasted from `store-listing.md`.
- [ ] `GoogleService-Info.plist` and `google-services.json` placed locally, never committed (Q14).
- [ ] Android built with JDK 21 (Q15).
