# Ludo Vortex R9 retest on W3Dev's iPhone 12 (NSURLSession network layer)

Device: UDID 00008101-001829683400801E, bundle app.w3dev.ludo.debug.
Match: c812aac2-6b7a-40d7-be10-59e6e02e8b59 (classic, 2 seats, room LEEZIX).
Seats: phone = seat 1 (green), R9A = seat 0 (red). R9B was created but not used.
Times are UTC unless marked local (IST = UTC+5:30).

## Steps

| Step | Result | Evidence |
| --- | --- | --- |
| 1 Install | PASS (exit 0, app launched) | install/install.txt |
| 2 Latency and board (S2) | PASS with caveats: join to board about 3.5 s; match played but phone turns were slow (see below); not near end, so no board-06 capture | step2/, syslog.txt |
| 3 Background (S8) | BORDERLINE FAIL: foreground to fresh state about 5.0 s (target under 5 s); phone turn timed out while backgrounded | step3/ |
| 4 Kill and resume (S10) | Resume card present in 3 s (PASS); first Resume tap FAILED with "Couldn't reopen the match. Try again."; second tap PASS; live phone turn PASS | step4/ |
| 5 Finish | PASS: match finished 20:09:33, winner phone (seat 1). Red (R9A) forfeited on 3 consecutive misses, not the phone | step5/ |
| 6 Analysis | See ludo-net.txt and the stats below | ludo-net.txt |

## Timings

- Join: tap at 19:54:00.3, POST rooms/LEEZIX/join finished at 19:54:03.8 (total 3138 ms, srv 1864 ms), board state logged in the same ms. Join to board about 3.5 s.
- S8 background: home at 19:55:46.3, lifecycle hide 01:25:47 local, reopen (lifecycle show) at 19:56:16.65 UTC. A state GET that started as the app backgrounded hung 29336 ms and failed as LudoTransportException. After foreground, the pools were reset, and the fresh state GET finished at 19:56:21.65 (4.36 to 4.74 s). Foreground to fresh state about 5.0 s.
- Kill: app terminated 20:06:25.3 (pid 9059). Relaunch 20:06:36.3. Resume card screenshot 20:06:39 (within 15 s of launch). First Resume tap 20:06:50 failed. Second tap 20:07:37 succeeded.

## Latency (syslog, ludo-net lines)

- GET matches/<id>/state with status 200: 187 requests. Total ms median 3411, max 9990. Server srv median 31 ms.
- The failed 29336 ms state GET is excluded from those numbers.
- Lines with `proto=h2 reused` (slow requests, 128 in total across all endpoints). Verbatim examples:
  - `http GET /api/games/ludo/debug/matches/c812aac2-.../state headers@4811ms body@4811ms total=4811ms proto=h2 reused`
  - `http POST /api/games/ludo/debug/rooms/LEEZIX/join headers@3135ms body@3137ms total=3137ms proto=h2 reused`
- LudoTransportException lines: 5. Three are 10 s client deadlines, one is 29336 ms, one is a profile GET at 10003 ms.

## Failures and repro

1. Resume first tap failed. Repro: launch the phone app to Home with a Resume card for an active match (after a kill), then tap the card. The screen shows "Couldn't reopen the match. Try again." The second tap worked. The syslog from the new process was lost (see Gaps), so the cause is not in the logs.
2. Background request hang. Repro: start a match, press Home while a state poll is in flight, then reopen. The in-flight state GET hung about 29 s and failed as LudoTransportException (`failed-in=headers`). Logs show `http backgrounded in-flight=0` then `http foregrounded aborted=0 pools-closed=1`, so the request was not aborted on background.
3. Phone turns slow and unconfirmed. Many `phone turn` calls exited 4 (unconfirmed) with roll or move unconfirmed after 20 s, even though the server state then moved on. The phone's state GET total time was 2 to 10 s with srv about 30 ms, so the delay is on the device side. Several turns needed a manual agent-device press. The server's 30 s turn deadline then lapsed on the phone seat four times (19:56:16 background, 20:04:30, 20:05:25 and 20:06:56 during the kill window). Two of those (20:04:30 and 20:05:25) were consecutive misses, one short of a forfeit.
4. Turn deadline during kill. The phone's turn deadline (20:06:56) passed while the app was dead and before the resume. This was a natural timeout, not an expire by R9A.

## Gaps and deviations

- The S2 "BOARD_SHOWN" loop in my first attempt never matched (snapshot labels, not identifiers), so the join timing comes from the join POST in syslog.
- Syslog stalled from 01:36:25 to 01:37:29 local, after the kill. idevicesyslog was restarted at 01:37:29 (step4 covers this). Logs of the new process (pid 9094) for the first Resume tap are missing.
- Step 5 method: red (R9A) was expired on its turns (admin expire-turn, 2 explicit calls) while the phone played real turns in between. Red had also timed out naturally at 20:07:48 during the resume window, which made 3 consecutive misses. The phone seat was never expired.
- The Join-sheet step used `agent-device open app.w3dev.ludo.debug` (no URL) to bring the app forward before the tap, and the background reopen used plain `open` as instructed.
- No simulators, no settings changes, no purchases, no uninstalls, no screen recording, no `admin bootstrap`.
- Only git command run: the allowed `git checkout --` of the three ios project files after install.
