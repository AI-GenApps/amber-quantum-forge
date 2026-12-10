# S8 background/resume (group G6, round 2)

Result: BLOCKED. No online match could be created or joined on the phone, so the background/resume resync was never exercised. Details and severity in the result table below.

## Videos (local only, gitignored)

- `S8/recording-1.mp4`: app launch, Play with Friends, first failed create. Corrupt: the file has no moov atom, because `record stop` failed (runner restarted).
- `S8/recording-2.mp4`: second create attempt, "Create failed" again. Also corrupt (no moov atom).
- `S8/recording-3.mp4`: deep link attempt, Join Room, "Join failed". Also corrupt (no moov atom).

## Screenshots

- `S8/01-start.png`: home lobby (Computer, Pass N Play, Play with Friends, Online), coins 6000.
- `S8/02-mode-setup.png`: Play with Friends, Create Room, Classic, 4 players, Free table.
- `S8/03-room-code-waiting.png`: "Creating room..." progress overlay, first create attempt.
- `S8/03-create-failed.png`: "Create failed: Couldn't create the room. Check your connection and try again." (first attempt).
- `S8/04-after-ok.png`: home lobby after dismissing the error.
- `S8/06-room-code.png`: "Creating room..." progress overlay, second create attempt (the failure followed).
- `S8/07-deeplink-room.png`: after `phone deeplink MYM00V`, the app stayed on the Create Room setup. The deep link did not route into the room.
- `S8/08-join-room-result.png`: Join Room tab with code MYM00V typed; "Joining the room" spinner after tapping Join.
- `S8/09-after-join.png`: "Join failed: Couldn't join that room. Check your connection and try again."
- `S8/10-after-dismiss.png`: home lobby after dismissing the join error.
- `S8/11-join-retry.png`: second join attempt with fresh CLI room Y0T1FY, "Joining the room" spinner.
- `S8/12-join-retry-result.png`: same "Join failed" message on retry.
- `S8/15-online-tile.png`: Online tile tapped, "Finding players..." with Cancel.
- `S8/16-matchmaking-searching.png`: still "Finding players..." after about 15 s.
- `S8/18-after-cancel.png`: after tapping Cancel.

## Text evidence

- `S8/00-open.txt`: app open (session G6).
- `S8/10-cli-room-create.txt`: admin CLI created room Y0T1FY as G6A (backend healthy).
- `S8/13-network-dump.txt`, `S8/14-network-dump-join.txt`: `network dump` found no entries (the log stream was not active; see S9).
- `S8/17-cli-queue-G6B.txt`: admin CLI queue as G6B (2 seats, classic) timed out after 60 s with no match, so the phone's search did not pair with a CLI player either.
