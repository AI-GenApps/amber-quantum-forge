# S9 transport (Firestore listener vs HTTP polling), group G6 round 1

Status: BLOCKED (tooling). Transport could not be determined.

What was tried:

- `agent-device logs start --session G6` (after the app session was open) returned `state=failed`. The app log file `app-log-capture-failed.txt` contains only `Error: Unknown option '--device'` from `devicectl device` plus the mark line. The device log stream is a devicectl call that rejects the flag agent-device passes. Each `logs stop` / `logs clear --restart` run failed the same way. No app log lines were captured.
- No network dump was attempted because the logs path also depends on the device tooling.

Observations that do not establish transport:

- After the CLI joined room JI0ZWA (match 7468b1cc), the waiting screen still showed "Waiting for a friend..." on the first check, and the board was shown by the next poll (see `S8/10-match-board-start-2.png`, `S8/11-after-join-wait.png`). Exact join time was not recorded, so no latency number is claimed.
- After the CLI played one turn while the app was in background, the reopened board matched server state (see S8).

Evidence: `app-log-capture-failed.txt`, `S8/logs-start.txt`, `S8/logs-stop.txt`, `S8/logs-stop-2.txt`.
