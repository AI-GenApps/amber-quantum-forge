# S4 invalid and full room codes (G1 round 1)

Device: W3Dev's iPhone 12, app.w3dev.ludo.debug, backend debug.
Recordings: the group recording is in `../S1/recording.mp4` and `../S1/recording-2.mp4` (local only). Both were cut short by iOS runner restarts during recording.

## Screenshots

- `01-play-with-friends.png`: Play with Friends sheet, Create Room tab selected.
- `02-join-room-empty.png`: Join Room tab with an empty "ENTER CODE" field.
- `03-code-zzzzzz-entered.png`: ZZZZZZ typed into the room code field (shown as lowercase-looking z in the font).
- `04-join-zzzzzz-error.png`: "Join failed: That room code doesn't exist. Double-check it and try again." after Join room.
- `05-after-ok.png`: lobby after dismissing the alert.
- `06-code-uoie6b-entered.png`: code of a full 2-player room (UOIE6B) entered.
- `07-full-room-error.png`: the "Joining..." state while the join runs.
- `08-after-wait.png`: "Join failed: That room is already full or its match has started. Ask your friend for a new code."
- `09-lobby-after-dismiss.png`: lobby after dismissing the full-room alert.

## CLI transcript

- `cli-room-create.txt`: admin CLI output for the room setup (player creation, room creation, join attempts, coin grants).
