# S2 - private room, phone hosts (2-seat Classic)

Result: FAIL (S1). Room created on the phone (code 6L2BWY), CLI player G2A joined (match ee13a61b-e708-4f7d-85ad-15e3348cc173). The phone lost the match screen to "Couldn't reach the server" and could not rejoin its own active match, so it never took a turn. The match ended only through G2A's timeout claim (seat 1 wins). Phone results screen not reached.

## Recordings (local only, *.mp4 gitignored)
- recording-1.mp4 (11 MB): lobby, mode setup, first Create room attempt ending in "Create failed"; the recording stopped at the runner restart.
- recording-2.mp4 (2.8 MB): Play with Friends setup retry; ended by "iOS runner session restarted during recording" on each tap.
- recording-3.mp4 (9.9 MB): second room setup, Create room success (6L2BWY), CLI join, "Couldn't reach the server" error, deep link and rejoin attempts.
- Telemetry: recording-1.gesture-telemetry.json, recording-3.gesture-telemetry.json (recording-2 telemetry also written).

## Screenshots
- 01-lobby.png - lobby before starting (Phone, 6000 coins, level 3).
- 02-mode-setup.png - lobby still showing after the first Play with Friends tap (the tap did not register; the capture is mislabeled, it is not the setup screen).
- 03-mode-setup-after-retry.png - Play with Friends setup (Create Room, Classic, 4 seats selected by default).
- 04-mode-setup-2-seats.png - setup with 2 seats selected (first attempt).
- 06-error-create-room-failed.png - first "Create failed" state (Couldn't create the room. Check your connection and try again.).
- 07-create-failed-dialog.png - same dialog, full view with OK button.
- 08-setup-2-seats-before-create.png - setup with 2 seats selected before the second create attempt.
- 09-create-failed-second.png - second "Create failed" dialog.
- 10-setup-retry.png - setup with 2 seats selected before the third (successful) create.
- 11-after-create-retry.png - room code screen, code 6L2BWY, "Waiting for a friend...".
- 13-phone-waiting-after-join.png - after CLI player G2A joined (match active on the server), phone still showed the room screen, then "Couldn't reach the server".
- 14-couldnt-reach-server.png - "Couldn't reach the server / Check your connection and try again." with Back button only.
- 15-after-deeplink.png - lobby after `phone deeplink 6L2BWY` (deep link did not reopen the match).
- 16-join-attempt.png - Join Room tab (code 6L2BWY entered), before submit.
- 17-after-join-attempt.png - "Joining the room" spinner after submit.
- 18-join-failed-already-started.png - "Join failed: That room is already full or its match has started."
- 19-lobby-after-match.png - lobby after the match finished by timeout claim (6000 coins, level 3 shown).

## Not captured
- No phone capture OF or BY the phone: the admin dice plan was not run (no turn was ever taken on the phone).
- No match board or results screen on the phone (match never reached the board).
- No ludo-match-id identifier read on the phone (the match screen was never reached).
