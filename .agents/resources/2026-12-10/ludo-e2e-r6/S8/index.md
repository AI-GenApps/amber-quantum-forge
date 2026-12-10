# S8: background resync (R6 run, 2026-12-10)

Device: W3Dev's iPhone 12 (00008101-001829683400801E), app.w3dev.ludo.debug from main 3b1d1ced (not reinstalled). Session R6b. CLI player R6D (fresh). Syslog for the whole run: `syslog.txt` (ludo-net lines). Protocol note: no snapshots were taken; screenshots and label presses only.

## Verdict: PASS on state correctness, with S2 timing findings

Resync content (board, turn, dice) matched `match show --admin` once the phone had synced. Timing and stall issues are recorded below as S2 findings.

## Attempt A: match c67219e1-be07-46e3-9460-bec7c59895a0 (not as specified)

- My mistake: I backgrounded the app for 30 s (23:33:17 to 23:33:47) without R6D acting. The phone's 30 s turn deadline expired during the background window and the match was forfeited (phone seat, three missed turns in a row; the phone's roll at turn 3 never produced a commands POST). Match finished; winner seat 1 (R6D).
- Resume after plain `open` at 23:34:43. The in-flight state GET from before the background hung for 86.97 s before failing (`ludo-net: GET ... ERR 86966ms LudoTransportException`). The first fresh state GET returned 200 at 23:34:44.97 (about 2 s after open). The result screen ("Player 2 wins!", You 2nd) matched the server.
- Evidence: `07-reopen-plus10s.png`, `07-reopen-plus20s.png`, `07-reopen-plus30s.png`, `s8-state-after-bg30.txt`, `match-final-admin.txt`.

## Attempt B: match 330467cc-0808-4484-a0fd-82c883d8de16 (the valid S8 run)

Background sequence (protocol followed):
- 23:37:29 `agent-device home` (phone was not on turn; R6D on turn with deadline 18:08:00Z).
- R6D `play --until turns:1` ran inside the background window (`cli-r6d-in-bg.txt`). The phone's turn then came up, and `admin expire-turn` was run as the protocol says (`cli-expire-bg.txt`).
- 23:38:04 plain `open`.

Resync timings (local time, IST):
| Event | Time | Note |
|---|---|---|
| Open issued | 23:38:04 | |
| In-flight state GET from before background | ERR after 41,553 ms at 23:38:05 | hung, then `LudoTransportException`; XPC re-init logged |
| Session re-auth (`POST session`) | 200 at 23:38:13.9 (8,590 ms) | |
| First fresh state GET | 200 at 23:38:14.6 (740 ms) | about 10.6 s from open to first sync |
| Screenshot +8 s | `11-reopen-s8b-8s.png` | still showed R6D's pre-background turn (stale; server had moved on) |
| Screenshot +18 s | `12-reopen-s8b-18s.png` | matches server: seat 0 (You) on turn, all tokens in yard, last die value 1 |

Server state at reopen (`s8b-state-at-reopen.txt`): phase awaiting_roll, roll none, seat 1 on turn (deadline 18:08:02Z); at 18:08:30Z seat 0 on turn (deadline 18:08:44Z). The phone's display matched the server by the +18 s screenshot.

## Problems seen during S8 (see also `index.md` in S10 for the rest)

1. Resume after background: the first state request hung 41.5 s (attempt B) and 87 s (attempt A) before failing. It should have failed at the 10 s client timeout. S2.
2. Phone turn timing (my action, not an app bug): the phone turn at 18:08:43Z was issued 1 s before its 18:08:44Z deadline; the POST at 23:38:49 returned 409 (turn had passed). I acted too late.
3. Roll press with no commands POST: at 18:09 the phone's roll was reported unconfirmed after 20 s and no `POST matches/.../commands` appears in syslog for that turn. The phone's turn then timed out and the match forfeited (`cli-cycles-4-5.txt`, winner seat 1). The agent-device request log has no press attempt for that window, so the cause is not established. S2, needs repro.
4. Match start detection lag: the phone stayed on "Waiting for a friend" for 15.3 s, 20.1 s and 52.8 s across three matches (`state matched ... after=` lines). In attempt B the 52.8 s lag let the server time out the phone's first turn (deadline 30 s) before the board appeared. S2.

## Files

- Screenshots: `01-home.png` through `13-after-second-forfeit.png`
- CLI transcripts: `cli-phone-turn-1.txt`, `cli-turns-2-3.txt`, `cli-r6d-in-bg.txt`, `cli-expire-bg.txt`, `cli-cycles-4-5.txt`, `room-join` results in `s8b-state-*.txt`
- Syslog: `syslog.txt` (also contains the S10 lines from 23:40 onward)
