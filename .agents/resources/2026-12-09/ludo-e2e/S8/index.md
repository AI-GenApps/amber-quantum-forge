# S8 background and resync (group G6, round 1)

Device: "W3Dev's iPhone 12", app `app.w3dev.ludo.debug`, backend debug. Match under test: `7468b1cc-ab28-4d82-adc2-bc9aa8e53d43` (phone seat 0 red vs CLI player G6B seat 1 green, room JI0ZWA).

Recording (local only, mp4 gitignored). The runner restarted during recording several times ("iOS runner session restarted during recording"), which stopped the recording each time, so the coverage has gaps:

- `recording.mp4`: 14:04 to 14:05 (start to first runner restart)
- `recording-2.mp4`: 14:05 to 14:06
- `recording-3.mp4`: 14:09 to 14:11 (covers the S8 background and reopen)
- Gap 14:06 to 14:09 and 14:11 to end of group: not recorded.

Screenshots:

- `01-start-state.png`: app on the results screen from an earlier match (before this run).
- `02-friends-menu.png`: Play with Friends modal.
- `03-mode-setup.png`: Classic, 2 players selected.
- `04-room-code-waiting.png`: room TQXU5E waiting screen (match A, see S8 notes).
- `05-match-board-start.png`: match A, "Couldn't reach the server" card instead of the board.
- `06-after-error-back.png`: home after Back on the error card.
- `07-online-menu.png`: Online menu (no resume entry).
- `08-deeplink-after-match-active.png`: after `phone deeplink TQXU5E`, no visible change.
- `09-room-code-waiting-2.png`: room JI0ZWA waiting screen (match B).
- `10-match-board-start-2.png`: waiting screen still shown right after the CLI join.
- `11-after-join-wait.png`: match B board with red "You" and green "Player 2" (CLI) before backgrounding.
- `12-after-reopen-resync.png`: match B board after 30 s in background and reopen; red turn, Roll dice enabled.
- `13-after-timeout-finished.png`: match B results screen "Player 2 wins!" after the phone seat's turns timed out.
- `14-after-create-attempt.png`: room DQUMN5 waiting screen (match C).
- `15-match-b-board-poll.png`: match C "Couldn't reach the server" card after the CLI joined.
- `16-after-back-from-error-c.png`: home after Back on the match C error card.

Transcripts: `cli-open.txt`, `record-start*.txt`, `record-stop-*.txt`, `admin-*.txt`, `match-show-*.txt`, `home-background.txt`, `cli-a-play-while-background.txt`, `reopen-after-background.txt`, `snapshot-after-reopen.txt`, `close-session.txt`.

Result for S8 is in the round report (PASS, with the caveat that the match ended by timeouts during the test).
