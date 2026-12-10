# S5 matchmaking (2-seat and 4-seat), device W3Dev's iPhone 12, app.w3dev.ludo.debug

Session G5. Backend https://mobile-games-backend.vercel.app (debug). CLI players S5A, S5B, S5C.
Recordings: recording.mp4 and recording-2.mp4 are local only (gitignored) and both are corrupt
(no moov atom, not playable). The iOS runner restarted during recording, which killed each recording.

## Screenshots

- 00-start-state.png: stale results screen from an earlier match on app launch.
- 01-lobby-online-mode-setup.png: Online mode setup, default Players = 4.
- 02-mode-setup-2-players.png: Online mode setup with Players = 2 selected.
- 03-matchmaking-search.png was not captured (the tap failed with a runner restart error).
- 04-match-board-start.png was not captured (the screenshot call failed with a runner restart error).
- 05-match-board-before-roll.png: 2-seat match f07a7d8e board before the phone's first roll.
- 06-after-phone-play-timeout.png: 2-seat match, phone holds a rolled 6 and must pick a token.
- 07-phone-state-check.png: 2-seat match, mid-game check during a stalled phone turn.
- 08-phone-stuck-check.png: 2-seat match, phone token controls during a stalled turn.
- 09-results-2p-finished.png: 2-seat match results, "Player 2 wins!" (the CLI seat S5A won), phone 2nd, +40 XP.
- 10-matchmaking-error-couldnt-reach-server.png: 4-seat match b4200691, phone shows "Couldn't reach the server" after being matched.
- 11-after-back-from-error.png: lobby after tapping Back on the error card.
- 12-4p-match-after-2-rounds.png: 4-seat match 2e48e9a6 after each CLI seat played 2 turns and the phone played several turns.
- 13-pause-menu-after-4p.png: pause menu on the 4-seat match (first Quit tap did not leave the match).
- 14-after-quit-to-lobby.png: match board still shown after the first Quit tap (the second Pause then Quit returned to the lobby).

## Text evidence

- cli-queue-A.txt: S5A queue --seats 2, matched to f07a7d8e.
- match-show-2p-start.txt / match-show-2p-final.txt: 2-seat match state at start and at finish.
- cli-play-S5A.txt: CLI seat play log for the 2-seat match ("stopped: finished after 140 actions").
- admin-dice.txt: scripted dice queued (20 sixes per call, two calls on the 2-seat match).
- phone-play-*.txt, phone-manual-loop.txt, phone-4p-loop.txt: phone-seat driving logs.
- cli-queue-4p-S5A/B/C.txt: first 4-seat attempt, matched to b4200691 (3 CLI seats plus the phone).
- cli-queue-4p-retry-S5A/B/C.txt: retry 4-seat attempt, matched to 2e48e9a6 (phone joined).
- cli-play-4p-S5A/B/C.txt: CLI seats each stopped at turn-limit after 2 rolls.
- match-show-4p-after-expire.txt, surrender-substitute-expire-turn.txt: attempt to end CLI seats with expire-turn.
- snap-01.txt: first interactive snapshot of the session.
- record-start.txt: first recording start output.
