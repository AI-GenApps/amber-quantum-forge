# S7 timeouts (group G7, round 1)

Device: W3Dev's iPhone 12, app.w3dev.ludo.debug, backend mobile-games-backend.vercel.app (debug). Session G7, closed at end.

## Screen recording

No usable recording. `record start` ran at 15:35 and the iOS runner restarted during recording ("iOS runner session restarted during recording"). The file that was written has no moov atom and does not play, so it was deleted. `record stop` then reported "no active recording". The recording did not cover S7 and was not restarted. Gesture telemetry is kept in `recording.gesture-telemetry.json`.

## Screenshots

- `01-lobby.png`: first screen on open, a leftover bot match (Pause menu visible), before quitting it.
- `02-after-quit.png`: captured right after Quit; the snapshot was still the match board.
- `02-lobby.png`: lobby after quitting the leftover match.
- `03-mode-setup.png`: Play with Friends, Create Room, Classic, Players 4 preselected.
- `04-mode-setup-2-seats.png`: Players set to 2, ready to create the room.
- `05-room-code-waiting.png`: room U897DR, "Waiting for a friend...".
- `06-match-board-start.png`: match 2687f94e (vs CLI A, seat 1) started, phone seat 0 red on turn.
- `07-after-expire-1.png`: after expire-turn #1 (turn passed to CLI A, A rolled with no move, back to phone).
- `08-after-expire-2.png`: after expire-turn #2 (same cycle, phone still in the match).
- `09-after-expire-3.png`: after expire-turn #3 on the phone seat: "Player 2 wins!", 1st Player 2, 2nd You, "Adding +40 XP..."
- `10-mode-setup-2-seats-b.png`: second room, Players 2 selected.
- `11-room-code-waiting-b.png`: room 0D3U03 waiting for CLI idle player.
- `12-match-board-b-start.png`: match 929b9000 started, phone seat on turn.
- `13-phone-b-rolled.png`: phone rolled, no legal move, turn passed to CLI idle seat.
- `14-after-expire-b1.png`: after expire-turn on CLI idle seat #1, turn back to phone.
- `15-after-expire-b2.png`: after expire-turn on CLI idle seat #2, turn back to phone.
- `16-phone-b-rolled-6.png`: phone rolled a 6 and moved red token 0 out of yard.
- `17-after-expire-b3.png`: after expire-turn on CLI idle seat #3: "You wins!", "+100 XP", 1st You, 2nd Player 2.

## Transcripts and admin state

- Scenario (a): `room-create` via phone UI (U897DR), `player-new-transcript.txt`, `room-join-transcript.txt`, `match-show-start.txt`, `cli-a-play-first-transcript.txt`, `expire-turn-1/2/3-transcript.txt`, `match-after-expire3-admin.txt`.
- Scenario (b): `player-new-idle-transcript.txt`, `room-join-b-transcript.txt`, `match-b-start-admin.txt`, `cli-a-play-idle-transcript.txt`, `expire-turn-b1/b2/b3-transcript.txt`, `match-b-after-expire3-admin.txt`.
- Other: `open-transcript.txt`, `record-start-transcript.txt`, `record-stop-transcript*.txt`, `close-transcript.txt`.
