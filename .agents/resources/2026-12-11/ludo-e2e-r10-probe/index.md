# Ludo E2E r10 network probe (physical iPhone)

Device: W3Dev's iPhone 12 (UDID 00008101-001829683400801E), temporary debug build app.w3dev.ludo.debug.
Match: 34f08dd4-8c6f-4e9b-88db-860b8b903a5b (classic, 2 seats, room 4VFO9W). P1A = seat 0 (red), phone = seat 1 (green).

## Run summary

- `phone install`: exit 0 (install.txt).
- Capture (`idevicesyslog | grep ludo-probe|ludo-net`): started before the idle window, grew steadily (13 lines, then 20 within 90 s), stopped after the match at 20:19:51 UTC. Final net.txt: 126 lines.
- Setup: `room create --as P1A` first failed because P1A did not exist. I created players P1A and P1B with `player new`. P1B was not used.
- Idle window: the phone was on Home, then the deeplink arrived at device time 01:46:29 (`deeplink received stream 4VFO9W`). The first match request is the join POST at 01:47:25. Launch traffic (wallet, daily-reward, matches/active, profile) falls before the join, so the idle split includes it. Also reported: the subset after the deeplink.
- Single Join tap: `agent-device open` then `snapshot` (13 nodes) then `press @e12` ("Join room") then `close`. All exit 0. The `open` call was needed because snapshot requires an active session. Snapshot warned that p95 was 18 s.
- Match window: started 20:17:45 UTC, ended 20:19:25 UTC. That is about 1m40s, not the requested 4 minutes. The phone seat never rolled. Its turn expired three times in a row (20:18:16, 20:18:49, 20:19:23), which is a forfeit under the three-miss rule. The match finished at 20:19:23 with status=finished, and `match show --admin` confirmed it (match-final.txt). I did not start a new room, because that would need another agent-device Join tap, which the rules forbid.
- Action log: match-actions.log.

## Caveat: native probe returns 401 throughout

Every `ludo-probe native` line reports `status=401`. The native probe is therefore timing unauthenticated (rejected) requests, not authenticated state fetches. Its numbers are not directly comparable to the Dart state timings. Check the probe's request auth before drawing conclusions from them.

## Clocks

Syslog timestamps are device time (about 01:44 to 01:51 in the capture). Host `date -u` shows 20:16 to 20:19. These differ by about 5.5 h, so the two clocks cannot be lined up. The windows are split by event order (the join POST), not by wall-clock time.

## Numbers

All times are ms. Stats are n, median, max (min where useful).

| Metric | Window | n | median | max |
|---|---|---|---|---|
| native probe total | idle (whole, includes launch) | 25 | 8441 | 10150 |
| native probe total | idle (after deeplink, 01:46:29 to join) | 9 | 5634 | 10150 |
| native probe total | match (from join POST to end) | 35 | 1455 | 9620 |
| Dart `GET matches/.../state 200` | match | 27 | 1617 | 5339 |

- Idle window Dart `state` lines: 0 (none before join, as expected).
- Dart state minimum in match window: 354 ms. Native probe minimum in match window: 270 ms.
- Native probe status codes: 25 of 25 idle lines and 35 of 35 match lines are status=401.

## Match window: first 10 probe and state lines, verbatim (also in match-sample-10.log)

```
Dec 11 01:47:25.691194 Runner[9110] <Notice>: ludo-probe native #26 status=401 total=921ms
Dec 11 01:47:26.295593 Runner(Flutter)[9110] <Notice>: flutter: ludo-net: GET matches/34f08dd4-8c6f-4e9b-88db-860b8b903a5b/state 200 614ms srv=20ms
Dec 11 01:47:27.551724 Runner(Flutter)[9110] <Notice>: flutter: ludo-net: GET matches/34f08dd4-8c6f-4e9b-88db-860b8b903a5b/state 200 354ms srv=19ms
Dec 11 01:47:27.553750 Runner[9110] <Notice>: ludo-probe native #27 status=401 total=354ms
Dec 11 01:47:29.261173 Runner(Flutter)[9110] <Notice>: flutter: ludo-net: GET matches/34f08dd4-8c6f-4e9b-88db-860b8b903a5b/state 200 573ms srv=42ms
Dec 11 01:47:30.413937 Runner[9110] <Notice>: ludo-probe native #28 status=401 total=1290ms
Dec 11 01:47:32.201919 Runner(Flutter)[9110] <Notice>: flutter: ludo-net: GET matches/34f08dd4-8c6f-4e9b-88db-860b8b903a5b/state 200 1795ms srv=19ms
Dec 11 01:47:33.191208 Runner[9110] <Notice>: ludo-probe native #29 status=401 total=1186ms
Dec 11 01:47:34.779622 Runner(Flutter)[9110] <Notice>: flutter: ludo-net: GET matches/34f08dd4-8c6f-4e9b-88db-860b8b903a5b/state 200 1599ms srv=18ms
Dec 11 01:47:36.224367 Runner[9110] <Notice>: ludo-probe native #30 status=401 total=1455ms
```

Observations: the Dart state GET latency is 354 to 1795 ms while the server-side `srv=` value stays at 18 to 42 ms. Most of the Dart time is therefore outside the server, either on the client or in transit.

## Files

- install.txt, room-create.txt, deeplink.txt, snapshot-join.txt, press-join.txt, close-p1.txt, open-p1.txt
- net.txt (full capture), idle-window.log, match-window.log
- match-actions.log, match-window.txt, match-final.txt
- match-sample-10.log
