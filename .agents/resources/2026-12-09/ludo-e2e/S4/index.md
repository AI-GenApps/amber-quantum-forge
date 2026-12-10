# S4 invalid and full room codes (group G1)

Device: W3Dev's iPhone 12, app.w3dev.ludo.debug, session G1. Room ZQZM9F was created by the admin CLI as G1A (2 seats) and filled by G1B (match 68628fb4-769e-4912-8363-49a33dd37ec9, status active).
Recordings for this group are in ../S1/ (recording.mp4 and recording-2.mp4, both corrupt, see S1/index.md).

## Screenshots
- 01-play-with-friends.png: not produced (the press that opened Play with Friends hit a runner restart; see S4 report).
- 02-join-room-empty.png: Play with Friends, Join Room tab with empty "ENTER CODE" field.
- 03-code-zzzzzz-entered.png: ZZZZZZ typed (field showed "Z" only after the first fill attempt; later re-entered by key taps).
- 03b-code-field.png: field showing a stray "ZV" from a mistimed key tap (tool-side, not app).
- 04-join-zzzzzz-error.png: "Join failed - That room code doesn't exist. Double-check it and try again." for ZZZZZZ.
- 05-code-field-state.png: field showing "ZVVVVV" from mistimed key taps (tool-side, not app).
- 06-code-zqzm9f-entered.png: full room code ZQZM9F in the field.
- 07-full-room-error.png: after submitting ZQZM9F the sheet closed and the lobby showed with no message.
- 08-join-alert-after-retry.png: delayed "Join failed - Couldn't join that room. Check your connection and try again." for the full room.
- 09-full-room-join-retry.png: second submit of ZQZM9F; sheet closes, lobby shown, no immediate message.
- 10-after-wait.png: same delayed "Couldn't join that room. Check your connection and try again." alert after waiting 5 s.

## Admin CLI transcripts
- admin-players-transcript.txt: player new G1A and G1B.
- admin-room-create-transcript.txt: room create ZQZM9F (classic, 2 seats), room join as G1B (active), and a join of ZZZZZZ that returned 404 ludo_room_not_found.
