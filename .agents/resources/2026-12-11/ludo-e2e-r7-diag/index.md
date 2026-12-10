# Ludo Vortex R7 diagnostic (iPhone 12, iOS 26.6.1, UDID 00008101-001829683400801E)

Bundle app.w3dev.ludo.debug, installed from main, not reinstalled. No source edits, commits or pushes. No admin bootstrap. No simulators.

## Preflight
- `agent-device session list`: no sessions.
- agent-device runner: not installed on the phone (`devicectl device info apps --bundle-id app.w3dev.agentdevice.runner` lists nothing). The only `Runner.app/Runner` process (pid 8965, bundle 3CC46F2B...) is the Ludo app, confirmed by its bundle URL.
- Ludo pid 8956 terminated for Test A (testA-terminate.txt). Later Ludo pid is 8965.
- Syslog: `idevicesyslog` running (pid 46863), unfiltered, `syslog-full.txt`. Writing continuously; last check 00:33:05 local.

## Test A, cold start deep link: PASS (log evidence only)
- Room 7H2PYS created by D7A (testA-room-create.txt). Launch: `Launched application with app.w3dev.ludo.debug bundle identifier.` (testA-launch.txt).
- Screenshot: NOT captured. `xcrun devicectl` has no screenshot subcommand. `idevicescreenshot` fails with `Could not start screenshotr service: Invalid service` on iOS 26.6.1, even though a DDI is mounted and developer mode is true (testA-screenshot-cmd.txt, testA-screenshot-status.txt).
- Deeplink log lines (testA-grep.txt, verbatim):
```
Runner[8965] <Notice>: scene willConnect urlContexts=1 userActivities=0
Runner[8965] <Notice>: scene willConnect urlContext w3dev-ludo://room/7H2PYS
Runner(Flutter)[8965] <Notice>: flutter: ludo-net: deeplink received stream 7H2PYS
Runner(Flutter)[8965] <Notice>: flutter: ludo-net: deeplink held 7H2PYS (lobby not registered yet)
Runner(Flutter)[8965] <Notice>: flutter: ludo-net: deeplink initialLink=w3dev-ludo://room/7H2PYS
Runner(Flutter)[8965] <Notice>: flutter: ludo-net: deeplink delivered 7H2PYS (held until lobby registered)
Runner(Flutter)[8965] <Notice>: flutter: ludo-net: deeplink waiting for online client 7H2PYS
Runner(Flutter)[8965] <Notice>: flutter: ludo-net: deeplink poll (lobby built)
Runner(Flutter)[8965] <Notice>: flutter: ludo-net: deeplink handled 7H2PYS (opening Join sheet)
```
(Timestamps omitted here; full lines in testA-grep.txt.)

## Test B, warm start deep link: PASS (log evidence only)
- D7B created room K8RLJE because D7A's create returned the existing waiting room 7H2PYS (testB-room-create.txt).
- Launch with `--payload-url w3dev-ludo://room/K8RLJE` against the running process 8965 (warm start).
- Screenshot: not captured, same reason as A.
- Deeplink log lines (testB-grep.txt, verbatim):
```
Runner[8965] <Notice>: scene openURLContexts w3dev-ludo://room/K8RLJE
Runner(Flutter)[8965] <Notice>: flutter: ludo-net: deeplink received stream K8RLJE
Runner(Flutter)[8965] <Notice>: flutter: ludo-net: deeplink delivered K8RLJE
Runner(Flutter)[8965] <Notice>: flutter: ludo-net: deeplink handled K8RLJE (opening Join sheet)
Runner(Flutter)[8965] <Notice>: flutter: ludo-net: deeplink received stream K8RLJE
Runner(Flutter)[8965] <Notice>: flutter: ludo-net: deeplink dropped duplicate K8RLJE
```
- The agent-device snapshot (testD-snapshots.txt) confirms the Join sheet with "K8RLJE" prefilled and a "Join room" button.

## Match setup and phone seating
- The Join sheet needs a human or agent tap. The phone was not seated during the no-agent window C, so C recorded zero phone state polls. I joined the phone via agent-device tap in D (match 3417ec76, room K8RLJE, phone seat 1). I did a second no-agent window (C2) and a third (room G4VQ9W, match b27b137c) with the phone seated.
- Matches: 6b47dbc5 (D7A vs D7B, room 7H2PYS, no phone) finished. 3417ec76 (phone, room K8RLJE) finished. b27b137c (phone, room G4VQ9W) finished. Final `match show` for each is in testC-match-show-0.txt, finish-6b47.txt, testC3-play.txt, and testC2-play.txt.
- Phone seats forfeited after repeated `admin expire-turn` on the phone's seat, so the C2 window ended early (match finished at ~00:28:57). The C3 window ended at 34 s for the same reason.

## Latency windows (phone state polls `GET matches/<id>/state`)

Local time (IST). Summary counts come from the `GET ... 200 <total>ms srv=<srv>ms` lines.

| Window | Agent attached | Match polls | total median | total max | srv median | srv max |
|---|---|---|---|---|---|---|
| C (00:23:01-00:25:12) | no | 0 (phone not seated) | n/a | n/a | n/a | n/a |
| C2 (00:28:46-00:30:46) | no | 2 (match finished) | 4315 ms | 7979 ms | 42 ms | 43 ms |
| C3 (00:31:54-00:32:28) | no | 7 | 5841 ms | 9911 ms | 44 ms | 153 ms |
| C2+C3 combined | no | 9 | 5841 ms | 9911 ms | 43 ms | 153 ms |
| D (00:27:24-00:28:33) | yes (agent-device, snapshot every 5 s, 9 snaps) | 10 | 5343 ms | 9816 ms | 38 ms | 1567 ms |

- Files: ludo-net-noagent.txt (C2+C3 lines, 32 lines), ludo-net-agent.txt (D lines, 17 lines). Per-window files: `*-window-ludo-net.txt` and `*-state-summary.txt`.
- Observation: state requests take about 5 s median on the phone (headers wait), while server-side `srv` is about 40 ms. The delay is outside the server. It appears both with and without agent-device, so this run does not show agent-device as the cause. Sample sizes are small.
- Also seen: `GET profile ERR 10004ms LudoTransportException` at 00:22:26, `http GET /api/games/ludo/debug/profile open@0ms total=10003ms failed-in=headers`. The profile request timed out on headers after 10 s while idle.

## Agent-device runner
- Session D7 opened, used for D, closed (`Closed: D7`, testD-close.txt). Session list empty after close.
- Runner check after close (runner-check-after-close.txt): only the Ludo app pid 8965. No agent-device runner process alive during C2 and C3. C was run after a clean check at `testA-terminate.txt`.
- A second agent-device session (for the C3 join tap) was also closed. Its check (testC3-runner-check.txt) shows only pid 8965.

## Deviations from the plan
- Screenshots for A and B were not captured (tooling unavailable, see above).
- The phone was not seated for the planned C window. C is therefore a zero-poll window. The phone was seated with an agent-device tap in D, and C2 and C3 were added as no-agent windows with the phone seated. C2 was cut short by the match finishing. C3 was also short (34 s).
- Test D used match 3417ec76, which the phone joined by tap during D. The original 6b47 match did not include the phone.

## Files in this folder
- syslog-full.txt (running capture, about 3.9M lines)
- testA-terminate.txt, testA-room-create.txt, testA-launch.txt, testA-grep.txt, testA-screenshot-cmd.txt, testA-screenshot-status.txt
- testB-room-create.txt, testB-launch.txt, testB-grep.txt
- testC-start.txt, testC-match-show-0.txt, testC-play.txt, testC-play-probe.txt
- testC2-play.txt
- testC3-room-create.txt, testC3-launch.txt, testC3-deeplink-grep.txt, testC3-agent-join.txt, testC3-snapshot-before-join.txt, testC3-runner-check.txt, testC3-play.txt
- testD-start.txt, testD-snapshots.txt, testD-join-tap.txt, testD-close.txt, testD-window-start.txt
- D-agent-window-ludo-net.txt, D-agent-state-summary.txt, C2-noagent-*.txt, C3-noagent-*.txt
- ludo-net-agent.txt, ludo-net-noagent.txt
- session-list-after-close.txt, runner-check-after-close.txt
- finish-6b47.txt, player-list.txt
- Note: `*.tmp` scratch files from the stats step remain here. I could not delete them because the removal safety check blocked the command. They can be deleted safely.
