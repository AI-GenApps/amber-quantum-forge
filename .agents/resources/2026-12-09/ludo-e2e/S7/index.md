# S7 timeouts (G5 round 1)

Device: W3Dev's iPhone 12, app.w3dev.ludo.debug, backend debug. Session G5.

Recordings (local only, *.mp4 is gitignored):
- recording.mp4: first attempt, 13.6 MB, moov atom missing, not playable.
- recording-2.mp4: second attempt (--hide-touches), 12.6 MB, moov atom missing, not playable. The runner restarted during recording and record stop reported "no active recording".

## Screenshots
- 00-start-screen.png: stale 4-seat bot match found on the phone at start.
- 01-pause-menu.png: pause menu opened on the stale match.
- 02-after-quit.png: Quit tapped; the stale match was still shown.
- 04-room-code-waiting.png: deep link w3dev-ludo://room/C3194W did not navigate from the lobby.
- 05-join-code-entered.png: fill entered only the first character ("C").
- 05-join-code-entered-2.png, 05-join-code-entered-3.png, 05-join-code-check.png, 05-join-field-clear.png: join-field editing (caret position) while fixing the code.
- 06-room-code-waiting.png: match A (room C3194W) started; phone seat green, CLI A red moves first.
- 07-phone-seat-turn.png: match A while CLI A was playing first strategy.
- 08-after-expire-1.png: after the first manual expire-turn on the phone seat.
- 09-phone-after-forfeit.png: match A result on the phone ("Player 1 wins!", phone 2nd).
- 10-room-b-waiting-or-match.png: match B (room O6HOEB) started, CLI A idle, phone seat green.
- 11-phone-b-rolled.png: phone seat after its first roll in match B.
- 12-phone-b-result.png: match B result on the phone ("You wins!", phone 1st, +100 XP, Level 3).

## Transcripts and logs
- room-create-transcript.txt, deeplink-transcript.txt: match A room setup.
- cli-a-play-first-transcript.txt: CLI A (first strategy) in match A.
- expire-turn-1-transcript.txt, match-show-start.txt, match-show-finished-admin.txt: match A.
- room-create-b-transcript.txt, deeplink-b-transcript.txt, match-b-start-admin.txt: match B setup.
- cli-a-play-idle-transcript.txt: CLI A (idle) in match B.
- expire-turn-b1/b2/b3-transcript.txt, match-b-after-expire3-admin.txt: match B timeouts.
- record-start-transcript.txt, record-stop-transcript.txt, close-transcript.txt: session and recording.
