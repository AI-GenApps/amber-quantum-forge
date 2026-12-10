# S11 diagnostic timeline (2026-12-10, device W3Dev's iPhone 12, app.w3dev.ludo.debug, session R4L)

Stall was NOT reproduced in this run: phone left "Finding players..." about 30 s after Find match.

| Time (local, HH:MM:SS) | Event |
|---|---|
| 20:46:38 | agent-device open app.w3dev.ludo.debug (session R4L). Logs start failed (devicectl "Unknown option --device"), so capture switched to idevicesyslog |
| 20:47:12 | idevicesyslog started (filter -p Runner, pid 8394 = Runner.app/Runner) |
| 20:47:27 | Network path check burst in app process (before Find; likely Online screen loads) |
| 20:47:38.136 | Find match tapped (Free table, 2 players, Classic). Phone shows "Finding players..." |
| 20:47:38.52 | Network path check burst in app process (likely matchmaking request) |
| 20:47:40 | Snapshot check, still "Finding players..." |
| 20:47:48.250 | CLI: player new R4L, then queue --as R4L --seats 2 started (about 10 s after Find, later than the planned 3 s) |
| 20:47:56 | Phone snapshot: "Finding players..." (CLI output at this point already showed matched) |
| 20:48:05 | Phone snapshot: "Finding players..." |
| 20:48:09 | Phone snapshot: board visible, "You, your move" (match 362a1c65-4618-48ad-a278-95672075d218) |
| 20:48:13-20:48:18 | Board still visible |
| 20:48:26 | Last syslog line captured |
| 20:48:39 | Last check |
| 20:48:46 | CLI: match show --admin: status=active, phase=awaiting_roll, current seat 1 (green = R4L) |
| 20:48:48 | CLI: admin expire-turn 362a1c65-...: turn moved to seat 0 (phone). Match still active |
| 20:48:53 | Phone snapshot: board, "You, your move" (Pause button visible) |

Server pairing: the queue returned "queued: ticket 0cb7bb8f-66ef-471d-ba8a-c632137a643a (matched)" and "matched: match 362a1c65-4618-48ad-a278-95672075d218". Exact server pairing time is not logged. The queue call was running at 20:47:48 and its output was already complete by the 20:47:56 snapshot.

Stop note: the CLI's expire-turn moved the turn to the phone (seat 0) but did not end the match. One expiry does not end it. Not played out, per instructions.

Session: closed at the end of the run (see final report).
