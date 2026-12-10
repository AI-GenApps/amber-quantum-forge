# Ludo Vortex R6 E2E run (physical iPhone 12, 2026-12-10)

Build: commit 3b1d1ced (server speed fixes). Device: W3Dev's iPhone 12 (UDID 00008101-001829683400801E), app app.w3dev.ludo.debug.
Session: `--session R6`, closed at end (`Closed: R6`). No source edits, commits or pushes. Install: `install/install-transcript.txt` (EXIT=0). Signing edits restored with `git checkout -- apps-native/games/ludo/ios`.
Players: R6A (QW5ZEjCkIofwSXJ4egc324BnoWG2), R6B (sQkGVOSAbPezOQC7oG7KV5XTmnI2), R6C (M4Hxf7XrXdPdeHrHu030hJB8div1). Phone subject in S2 seat 0: 0XOgMgPc9Gh7uauvMOZZRRE5f1A2.

## Scenario results

| Scenario | Result | Severity | Summary |
|---|---|---|---|
| S2 private 2-seat room, play to end | PASS with defects | S2 | Room BRG2WD, R6A joined, match 8969b3de-2f9a-461e-b085-2913854347be finished, phone won ("You wins!", +100 XP). Join target <5 s NOT met: ~14.6 s from join start to `ludo-local-seat` (includes wait-tool overhead). First phone move/roll taps often unconfirmed ("phone action unconfirmed ... move token 0"); one red turn was passed on the server (phone-side lag). |
| S11 coin table 500 | PASS | - | Queue matched in 1933 ms. Phone 15500 -> 15950 (+450). R6B 2000 grant -> 1500 (-500). Forfeit via 3x expire-turn. |
| S3(a) cold-start invite deep link | FAIL | S2 | Room 6XTEC2 created by R6C; app killed via devicectl (pid 8718); `phone deeplink 6XTEC2` reported success, but the Home screen was still shown ~5 s and ~20 s later, with no Join flow. No `ludo-deeplink` breadcrumbs in syslog. Evidence: S3/05-deeplink-time.txt, S3/06-after-deeplink-snapshot.txt, S3/07-after-deeplink.png, S3/08-recheck-snapshot.txt. |
| S3(b) warm-start deeplink | NOT RUN | - | Not reached after S3(a) failure. |
| S8 background resync (30 s home) | NOT RUN | - | Not reached. |
| S10 kill/relaunch mid-match | NOT RUN | - | Not reached. |
| S9 transport | PASS (observation) | - | Board state is driven by HTTP polling of `GET matches/{id}/state` (652 calls in syslog). `POST matches/{id}/commands` carries moves (150). A Firestore WatchStream exists but logged one RST_STREAM error at 23:25:36 and is not the primary state path in this run. |

## Board screens for redesign

Captured: S2/board-02-midgame.png, S2/board-05-capture.png, S2/board-07-results.png.
NOT captured: board-01-start, board-03-dice-before-roll, board-04-dice-after-roll (token highlight), board-06-near-end. These were not taken during S2 play, so this list is incomplete.

## TIMING SUMMARY (syslog.txt, `flutter: ludo-net` lines, 837 lines)

Phone ms = client-measured round trip. srv = server-reported time. Times in ms.

| Endpoint | n | phone median | phone p95 | srv median | srv p95 |
|---|---|---|---|---|---|
| GET matches/{id}/state | 652 | 1796 | 8619 | 40 | 79 |
| POST matches/{id}/commands | 150 | 1134 | 8048 | 381 | 433 |
| POST session | 7 | 1386 | 9630 | 1 | 4 |
| GET wallet | 5 | 300 | 6742 | 7 | 54 |
| GET profile | 5 | 286 | 9229 | 4 | 7 |
| GET daily-reward | 2 | 293 | 333 | 8 | 8 |
| POST xp/claim | 2 | 368 | 376 | 43 | 59 |
| POST matchmaking/tickets | 1 | 8495 | 8495 | 124 | 124 |
| GET matchmaking/tickets/{id} | 1 | 328 | 328 | 37 | 37 |
| GET matches/{id} | 1 | 278 | 278 | 27 | 27 |

Observation: server time is small (p95 under 450 ms), so the phone-side gap (p95 up to ~8.6 s) is client or network latency. Syslog capture was restarted at about 22:55 (earlier lines lost to buffering; syslog-part1-buffered.txt holds the early part). Timing lines are in timing-lines.txt. Snapshot latency warnings from agent-device (p95 4530 ms) also appeared. Likely causes are device load or the phone's network path, not the server.

## Other notes

- `agent-device close app.w3dev.ludo.debug` failed with "Failed to terminate iOS app" (known issue). The app was stopped with `xcrun devicectl device process terminate`.
- S2/452-timeout-note.txt contains a corrected note: red's turn passed because the roll had no legal move, not because of a timeout.
- Not done: board screenshots (4 of 7), S3(b), S8, S10. Recommend re-running S3(a) with a manual Join-tab check and examining the deep-link handler on cold start.
