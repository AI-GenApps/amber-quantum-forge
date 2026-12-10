# S10: kill and relaunch mid-match (R6 run, 2026-12-10)

Device: W3Dev's iPhone 12, app.w3dev.ludo.debug from main 3b1d1ced. Session R6b. CLI player R6D. Syslog: `../S8/syslog.txt` (S10 lines start at 23:40). Match: eb8b56f8-7018-49d1-a2bc-aff5b9488216 (room 4UZFT3, Classic, 2 seats, Free table).

## Verdict: FAIL (S2): no way back into an active match after a kill

Relaunch lands on Home. Play with Friends (Create/Join) and Online (Find Match) show no resume entry. The match stayed active on the server with the phone seat stranded. The "take one turn to prove it's live" step could not be done because no route back was found.

## Steps and timings

| Step | Time (IST) | Result |
|---|---|---|
| Phone turn 1 (roll, passed) | 23:40:44 POST 200 | seat 0 rolled, turn to R6D |
| R6D turn 1 | 23:40:5x | rolled, turn to phone (seat 0), deadline 18:11:28Z on R6D's turn |
| Screenshot before kill | `01-before-kill.png` | |
| Kill: `agent-device close --session R6b` | 23:41 | returned "Closed: R6b" but **did not terminate** the app (Runner pid 8818 still in `devicectl device info processes`; `processes-after-close.txt`) |
| Kill: `xcrun devicectl device process terminate --pid 8818` | 23:41:25 | "Sent signal to terminate process" (`devicectl-terminate.txt`); process gone |
| Wait | 10 s | |
| Relaunch: plain `open` | 23:41:40 | |
| Screenshot +10 s / +20 s | `02-relaunch-10s.png`, `03-relaunch-20s.png` | Home screen, no match banner |
| Play with Friends | `04-friends-after-relaunch.png` | Create Room form only; no resume |
| Online | `05-online-after-relaunch.png` (press hit the open sheet, no change), `06-online-after-relaunch.png` | Find Match only; no resume |

## Repro

1. Create a 2-seat Classic Free room on the phone, R6D joins (`room join`).
2. Play one phone turn and one R6D turn, then kill the app during a turn.
3. Relaunch. Home shows no match and Play with Friends / Online offer no resume.

## Server state after the kill

- Server kept the match active; the phone seat was never reattached.
- The match was ended by `admin expire-turn` (4 calls, 18:12:45 to 18:12:48Z). Final `match show` (`match-final-confirm.txt`): status finished, winner order seat 0 > seat 1. R6D's seat accumulated missed turns, so the phone seat won.
- Severity note: this was a free table, so no coins were at stake. On a coin table a stranded seat forfeits its stake, which would be S1 (loses money). Not tested with coins.

## Other observations

- Match-start lag: the phone took 15.3 s to leave "Waiting for a friend" for this match (see S8 index for the other two matches: 20.1 s and 52.8 s).
- `agent-device close` reported success but did not terminate the physical app. Use `devicectl ... process terminate` (tooling note).

## Files

- Screenshots: `01-before-kill.png`, `02-relaunch-10s.png`, `03-relaunch-20s.png`, `04-friends-after-relaunch.png`, `05-online-after-relaunch.png`, `06-online-after-relaunch.png`
- Transcripts: `room-join.txt`, `state-before-kill.txt`, `close-attempt.txt`, `devicectl-terminate.txt`, `processes-after-close.txt`, `expire-to-finish.txt`, `match-final-confirm.txt`, `close-final.txt`
