# S7 timeouts (round 0, group G5): BLOCKED

Recording: `recording.mp4` (local only, gitignored). It was cut short when the iOS runner restarted during recording; `record stop` then reported no active recording.

## Screenshots
- 01-app-home.png: app on launch shows a stale match board with the Paused overlay (match 30eeaa8b-5732-4e84-a680-963b05320c1c, "Player 1, your move").
- 02-after-resume.png: after Resume, the board stays; roll button disabled ("Roll dice, not your turn").
- 03-pre-existing-match-pause.png: pause overlay before pressing Quit.
- 04-after-quit-stale-match.png: after Quit, the same board is still shown.
- 05-after-quit.png: second Quit attempt, board still shown.
- 06-room-deeplink.png: after `w3dev-ludo://room/VU9F2R` (room created for S7), the app still shows the stale board.
- 07-pause-overlay-retry.png: pause overlay after the deeplink; no lobby or room screen reached.

## Transcripts
- open-transcript.txt, close-transcript*.txt: session open and close.
- record-start-transcript.txt, record-stop-transcript.txt: recording start and stop.
- phone-actions-transcript.txt: all taps and snapshots on the phone.
- deeplink-transcript.txt: the admin CLI deeplink failed (DEVICE_IN_USE on the default session), so the deeplink was opened through session G5.
- cli-setup-transcript.txt: player S7A created, room VU9F2R created (classic, 2 seats).
- pretest-cleanup-expire-turn.txt: `admin expire-turn` on the stale match returned 409 ludo_wrong_phase ("The match is not active").
