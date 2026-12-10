# S2 private room, phone hosts (G2 round 1)

Device: W3Dev's iPhone 12, app.w3dev.ludo.debug, backend debug. CLI player S2A (seat 1, green). Phone = seat 0 (red).

Result: FAIL (S1). Match 1 played to a finish: a phone capture happened and the results screen and wallet changes were verified. A capture of the phone was NOT achieved. Match 2 and match 3 never loaded the board on the phone ("Couldn't reach the server"). See the S2 report for details.

## Screenshots

- `00-launch.png`: app on launch, showing a stale "Join failed" alert from an earlier run.
- `06-after-ok-press.png`: the alert is still shown after the first OK press at the tapped point (the press missed the button).
- `10-mode-setup.png`: Play with Friends, Create Room, Classic, default 4 players.
- `14-mode-setup-2-seats.png`: same screen after selecting 2 players.
- `18-after-create-room.png`: waiting screen, room code UC87KX (match 1), "Waiting for a friend...".
- `100-results-screen.png`: match 1 results: "You wins!", "+100 XP - Level 2!", 1st You (red), 2nd Player 2 (green).
- `105-lobby-after-match1.png`: lobby after Home: coins 300 (was 50 before the match), level 2.
- `112-room-code-m2.png`: match 2 waiting screen, room code 5EDAI2.
- `119-match2-start-screen.png`: match 2 after the CLI joined: "Couldn't reach the server / Check your connection and try again."
- `128-m3-after-create.png`: match 3 waiting screen, room code PHN7GU.
- `133-m3-match-load.png`: match 3 after the CLI joined: the same "Couldn't reach the server" error.
- `135-after-back-m3.png`: lobby after pressing Back on the error.

## Not captured (gap)

- No screenshot of the match board during match 1 (the screenshot attempt after the join did not write a file). The capture moves are recorded only as CLI transcripts.

## Video

- `recording.mp4` (local only, gitignored): corrupt, with no moov atom. The runner restarted during recording at about 12:50 local time, and the stop command then failed with "no active recording", so the file was never finalized. Not usable.
- `recording.gesture-telemetry.json` (local only): telemetry from the same broken recording.

## Transcripts and data (text, committed)

- Room, join and match ids: `21-cli-room-join.txt` (match 1 0bf034d0-...), `113-cli-room-join-m2.txt` (match 2 c61bdb1d-...), `130-cli-room-join-m3.txt` (match 3 820e276a-...).
- Match 1 play: `25-*` to `94-*`. Turn timings and the timeouts that I caused are visible in `28-*`, `34-*`, `59-*`, `69-*`.
- Match 1 finish: `98-match-finished-state.txt` (status finished, winner order 0 > 1, red captures=1), `99-snapshot-after-finish.txt`.
- Wallets: `101-wallet-S2A-after-match1.txt` (S2A coins 0, level 1, xp 0/100). Phone wallet: 50 coins before the match (`08-snapshot-lobby.txt`, Computer/Pass N Play/Online lobby), 300 coins and level 2 after (`105-*`).
- Match 2 and 3 errors: `115-*`, `117-*`, `132-*`, `120-*`, `121-*`, `134-*`.
- Match 2 plan (not executed): `102-match2-capture-plan.txt`; dice queue `114-*`, `131-*`.
- Failed and retried commands: `03-snapshot.txt`, `04-press-ok-stale-alert.txt`, `07-press-ok-coords.txt`, `12-press-2-seats.txt`, `15-press-create-room.txt`.
