# Ludo online re-test R5 (commit 0a8ffc01)

Device: W3Dev's iPhone 12, app app.w3dev.ludo.debug. Session R5, closed at end. Syslog: S11/syslog.txt (one capture spanning S11 and S2, stopped at end). Screenshots only, no screen recording.

## Setup
- phone-install.txt: first phone install, build OK, device install failed (no code signature). Cause: my early git checkout ran during pod install and reverted the generated signing settings.
- phone-install-2.txt: rerun, build signed, install and launch OK.

## S11 (coin table 500)
- 01-home-before.png: phone Home, 15450 coins before run.
- 02-online-setup-500.png: Online, 2 players, Low 500 table selected.
- wallet-before.txt: R5B 2000 (after grant), R5A 0.
- t-findmatch.txt, t-r5b-queue.txt, queue-r5b.txt: Find match at 16:12:07.36; R5B queued tier 500 at 16:12:10.38; matched match b6af5733 at 16:12:13.9.
- board-01-start.png: board after phone roll, before forfeit.
- expire-1.txt: one admin expire-turn on R5B (never rolled) finished the match; phone seat 0 red won.
- board-07-results.png: phone results, "You wins!", +100 XP.
- wallet-after-immediate.txt, wallet-after-30s.txt: R5B still 2000 at 0s and 30s.
- phone-home-after.png, phone-home-after.txt: phone Home still 15450 after the win.

## S2 (private room, phone host)
- room-code.txt: room QB6ASZ, phone created 2-seat Classic room.
- join-r5a.txt, t-join.txt: R5A joined match dfe00a8d at 16:14:18.10 (join done 16:14:20.26); board on phone at 21:44:25 syslog (about 7.0 s after join start).
- match-start.txt: match start state.
- phone-play.txt, cli-r5a-play.txt: match played to end; R5A (green) won 1 > 0, 58 actions, 1 capture by R5A.
- 01-room-created.png: phone waiting screen with room code.
- 07-results-phone.png: phone results, "Player 2 wins!" (R5A).
- slow-or-error-ludo-net.txt: ludo-net lines with status >=400, ERR, or ms >2000 during S2.

## Board screens for redesign
- board-01-start.png (S11): board after the phone's first roll, before forfeit. Only board image taken during play.
- board-07-results.png (S11): results overlay, covers the board.
- NOT captured: board-02-midgame, board-03-dice-before-roll, board-04-dice-after-roll, board-05-capture, board-06-near-end. S11 ended by forfeit, and the dice/move window was too short for the screens to be taken.
