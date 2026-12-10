# S8 background and resync (group G6, round 1)

Device: "W3Dev's iPhone 12", app `app.w3dev.ludo.debug`, backend debug. Session G6.
Match 1 (resync test): `edee8b32-2e2d-4763-8764-4b88dfaabdf0`, room A7JCI0, phone seat 0 red vs CLI player G6A seat 1 green.

Recording: `recording-3.mp4` (local only, gitignored) is a valid 12 s clip of the idle app after the S10 forfeit. Earlier recordings (`recording.mp4`, `recording-2.mp4`) were unplayable (no moov atom, runner restarts) and were deleted. Full S8 background action is not on video.

## Screenshots
- 01-start-state.png: results screen left from an earlier match, before this run.
- 02-mode-setup.png: Play with Friends setup, Classic, 2 players.
- 03-room-code-waiting.png: room A7JCI0 waiting screen.
- 04-match-board-start.png: match 1 board at start, phone's turn.
- 05-board-before-background.png: match 1 board before the 30 s background.
- 06-after-reopen-resync.png: match 1 board after 30 s in background and reopen. Green token now on track, "Player 2, your move". Matches server state (seat 1 green turn).
- 07-board-phone-turn-after-cli.png: match 1 board after CLI turn, phone's turn.
- 08-room-code-waiting-2.png: room QEQXG3 waiting screen (match 2, used in S10).

## Text evidence
- home-background.txt: `agent-device home` at 10:12:44, reopen window 10:12:45 to 10:13:15.
- cli-a-play-while-background.txt: CLI G6A rolled 6 and moved token 0 while the app was backgrounded.
- match-show-while-background.txt, match-show-start.txt, match-show-b-start.txt: admin server state.
- reopen-after-background.txt, snapshot-after-reopen.txt: plain `open` and snapshot after reopen.
- cli-a-play-after-reopen.txt: CLI turn after reopen.
- record-start*.txt, record-stop*.txt: recording start and stop attempts (stop failed with "iOS runner session restarted during recording").
