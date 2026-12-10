# Ludo Vortex R7 retest (2026-12-11, iPhone 12, build 64a76435)

Device: W3Dev's iPhone 12, UDID 00008101-001829683400801E, app app.w3dev.ludo.debug (profile build via `phone install`, EXIT=0, `install/transcript.txt`).
Session R7 closed. Syslog capture `syslog.txt` (has two stall gaps: 00:09:44-00:11 and 00:17:04-00:18:03, restarted each time).
Players: R7A, R7B, R7C (fresh). Phone is seat 0 (red); R7B is seat 1 (green).

## Summary

| Scenario | Result | Severity | One-line reason |
| --- | --- | --- | --- |
| S3a cold-start invite | FAIL | S3 (per brief rubric; invite feature is non-functional, reclassify to S2 if preferred) | Deep link opened app to Home, no room screen; Join tab empty |
| S3b warm-start invite | FAIL | S3 (same) | Same result with app already open |
| S2 room create/join/board | FAIL | S2 | Works end to end, but join-to-board ~22 s and phone actions unconfirmed for 20 s+ |
| S8 background resync | FAIL | S2 | Foreground poll applied in 0.7 s, but a server-side turn change reached the phone ~20 s later. Background lasted ~16 s, not 30 s |
| S10 kill and relaunch | BLOCKED | n/a | Resume card shown and tap works, but the phone seat was forfeited while the app was killed, so no live turn could be proven |

## S3a, cold-start deep link (`S3a/`)
- R7A `room create` (2-seat Classic): room AAENFX, waiting.
- App terminated (pid 8938), then `phone deeplink AAENFX` at 00:10:22.
- Screenshot at +8 s (`01-cold-5s.png`) and +30 s (`02-cold-20s.png`): both on Home. Not on the room screen.
- Join tab check (`03-play-with-friends.png`, `04-join-tab.png`): Join Room tab is selected but the Room code field is empty ("ENTER CODE"), so the code was not prefilled.
- Syslog: no `ludo-deeplink` breadcrumbs at all. Only `deeplink poll (resumed)` / `deeplink poll found no link` at 00:16:18.
- Repro: terminate app, run `phone deeplink <code>`, observe Home.

## S3b, warm-start deep link (`S3b/`)
- R7A's second `room create` returned the existing waiting room AAENFX (no new room, see `room-create-R7A.txt`). R7C created QQVP7F for this test instead.
- App open on Home (after dismissing the sheet), `phone deeplink QQVP7F` at 00:11:27.
- +2 s (`01-warm-5s.png`) and +20 s (`02-warm-20s.png`): Home. Join tab (`03-join-tab.png`) empty.
- Repro: same as S3a but app already running.

## S2, room create, join and board (`S2/`)
- Phone Play with Friends > Create Room, Classic, 2 seats, Free: POST rooms 201 at 00:12:03.1 (client 535 ms, srv 12 ms). Tap at about 00:12:02.4. Code 3HJEND on screen (`02-after-create-2s.png`). First screenshot at +1.3 s still showed the spinner. Tap-to-code is about 1 to 8 s (exact frame not captured).
- `room join 3HJEND --as R7B` at 00:12:16, match 9fdc4bac-544c-4700-a656-54a4744ea635 active (`room-join-R7B.txt`).
- Phone reached the board at 00:12:41.75 (`state matched`, seat 0). About 22 s after the join. Room polls took 4 to 8.5 s client-side (srv 6-7 ms), one match GET hit a 10 s LudoTransportException at 00:12:31.
- Match played: phone roll 6 and move (`ludo-token-red-0`), R7B roll 6 and move, phone via `phone play` (2 turns), R7B one more turn. Several phone actions were "unconfirmed" by the CLI (20 s settle window missed), `phone-play-turns2.txt`.
- Command POSTs: phone 1 to 9 s client-side vs srv 0.4 to 1.8 s.
- Ended: phone's seat was forfeited through timeouts while the app was killed (S10), R7B wins (winner order 1 > 0, `S10/match-show-final.txt`). Finished via timeouts, not by a natural finish.

Board shots (all in `S2/`):
- board-01-start.png: captured (phone turn, all tokens in yard, dice not rolled).
- board-02-midgame.png: captured at 00:15:xx after several moves (not inspected closely).
- board-03-dice-before-roll.png: captured (same state as 01).
- board-04-dice-after-roll.png: captured (dice 6, four red yard tokens highlighted). Re-taken after the POST landed.
- board-05-capture.png: SKIPPED. No capture happened (captures=0 for both seats).
- board-06-near-end.png: NOT CAPTURED. Match ended by forfeit before a near-end state.
- board-07-results.png: captured ("Player 2 wins!", +40 XP, Home/Rematch buttons). Copied from S10/05.

## S8, background resync (`S8/`)
- Phone open at seat 0 turn. `agent-device home` at 00:16:02. R7B played one turn during the background window (`play-R7B-during-background.txt`).
- Deviation: the background window was about 16 s, not 30 s (my wait monitor ended early). Needs a re-run.
- Reopen (`open app.w3dev.ludo.debug`) at 00:16:18.6. First state poll 200 at 00:16:19.29 (0.7 s after foreground, srv 24 ms). Board matched the server state at that moment.
- Server-side turn timeout at 00:16:34 (phone seat missed its 30 s deadline while backgrounded). The phone was still showing the phone's turn at 00:16:33. The server state moved to seat 1 (green) at about 00:16:34.
- Phone showed green's turn at 00:17:03 (`03-after-timeout-check.png`). About 20 s after the server change, over the 5 s target.
- Polls during this period: 4 to 10 s client-side each (srv 2 to 48 ms), i.e. the lag is client-side.
- Evidence: `server-state-before-reopen.txt`, `server-state-after-reopen.txt`.

## S10, kill and relaunch (`S10/`)
- Terminated pid 8940 at 00:17:12. R7B took a turn (00:17:12-00:17:39). Then `open app.w3dev.ludo.debug` at 00:17:42.
- The first screenshot after open (`01-relaunch-home.png`) was mid-transition, and `03-relaunch-live-check.png` (00:18:07, about 25 s after open) shows Home with the card "Resume match - Classic - 2 players - Free table - Your turn!" (accessibility id `ludo-resume-match`). Card appearance within 15 s is NOT confirmed: the earliest frame that shows it is 00:18:07.
- Tap on the card (`04-resume-opened.png`): spinner for about 10 s, then the results screen (`05-resume-board.png`). The match had already finished (phone forfeited while killed), so no live turn was possible.
- Syslog: relaunch lines show `state resumed ... status=finished` at 00:18:25 (pid 8956). The `matches/active` request for the relaunch is NOT in the capture: the syslog gap covers 00:17:04-00:18:03. The only `GET matches/active` line captured is from the earlier launch at 00:16:19 (798 ms, srv 145 ms).
- Verdict: BLOCKED for the live-turn requirement. Card and resume path work; the phone was forfeited by timeouts during the kill.

## Final state
- Match 9fdc4bac-544c-4700-a656-54a4744ea635: `status=finished`, winner seat 1 (green, R7B), confirmed with `match show --admin`.
- Rooms AAENFX (R7A, waiting) and QQVP7F (R7C, waiting) were left unfilled and will lapse. No cancel command exists in the admin CLI.
- No source edits, commits, or pushes. `git checkout -- apps-native/games/ludo/ios` run after install (no changes left).

## Other findings
- R7A's second `room create` while already waiting returned the same room AAENFX instead of a new one.
- Client-side latency dominates: GET room/match/profile took 4 to 10 s with server time 5 to 50 ms, and at least one request hit the 10 s transport timeout. Server work is fine.
- idevicesyslog stalled twice (00:09:44, 00:17:04), restarted both times.
- agent-device daemon was restarted from scratch with the env prefix. No signing errors.
