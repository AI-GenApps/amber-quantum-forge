# S11 coin table (group G7, round 2)

Result: FAIL (S1). The 500-coin table match was played to the end on the phone and CLI A. Entry fees were charged to both wallets, but the winner payout (pot minus 5% rake) did not appear on the phone. The daily reward claim was BLOCKED because today's reward was already claimed.

Accounts: phone subject `0XOgMgPc9Gh7uauvMOZZRRE5f1A2` (seat 0, red, confirmed by `match show --admin`). CLI A `S11A` subject `DRdhMWepTZTAQQTstj8ruGqsG0r2` (seat 1, green).

Matches (both Classic, 2 seats, 500 table):
- `24e657a3-c2c2-42a5-8773-50c509404b8c`: phone stuck on "Finding players...", then "Couldn't reach the server". Still `status=active` at the end of the run, with its entry fees held.
- `fe54a1bc-32c3-4d8c-a3af-0451943f8c10`: the full game. Finished with winner order seat 0 (phone), 142 actions, 77 rolls.

## Wallet readings
- Grants: phone +5000 (server reply `coins=11050`), CLI A +5000 (`coins=7000`).
- CLI A: 7000 to 6000 after two 500 entry fees (`07`/`11` transcripts). Loser payment of 500 on match 2 is consistent.
- Phone (Online sheet, server read): 11050 after the grant, 10600 on the retry sheet before match 2, 10100 after match 2 and still 10100 after a settle wait. Match 2 entry (500) is visible. Winner payout (expected 950 = 1000 pot minus 5%) is NOT visible. The 11050 to 10600 step (450, not 500) is unexplained. The server exposes no ledger, so this needs a ledger check.

## Screenshots (in order)
- 01-lobby.png: launch shows "Couldn't reach the server" (first open, before any action). Back dismissed it.
- 01-home.png: home after dismissing the card, header showing 6000 (stale; server was 11050).
- 02-online-setup.png: Online sheet at default settings (Free table, 4 players).
- 03-online-2p-500-table.png: Online sheet with Low table (500) selected but still 4 players (2-player tap had not registered yet).
- 04-online-2p-500-ready.png: Online sheet set to 2 players and Low table 500, "Entry fee 500 coins. Winner takes 95% of the pot."
- 05-matchmaking-search-500.png: "Finding players..." after Find match at the 500 table.
- 06-match-board-start.png: first match (24e657a3) still on "Finding players..." after CLI A matched it. Board never appeared.
- 07-couldnt-reach-after-reopen.png: plain re-open of the app shows "Couldn't reach the server" again.
- 08-online-2p-500-retry.png: retry setup, 2 players and 500 table.
- 09-match-board-start.png: match fe54a1bc board at start; "Player 2, your move" shown on the phone while the server had seat 0 on turn (display lag).
- 10-results-screen.png: results "You wins!", +100 XP, 1st You, 2nd Player 2. No coin payout line.
- 11-home-after-match.png: home after match, header 10100.
- 12-online-sheet-balance-check.png: Online sheet server balance "You have 10100 coins".
- 13-daily-rewards-before-claim.png: Daily Rewards, Day 1 claimed for today, claim button disabled ("Claimed for today. Come back tomorrow for day 2."). Claim BLOCKED.
- 14-online-sheet-recheck.png: balance still 10100 after the settle wait.

## Recordings (local only, *.mp4 gitignored)
- recording.mp4 (about 12.6 MB): started at the start of the run. The runner restarted during the session and `record stop` failed. No `moov` atom, so it is not playable.
- recording-2.mp4 (about 17.2 MB): started at the match board, cut by a second runner restart. `record stop` returned "no active recording". No `moov` atom, so it is not playable.
Neither recording is usable as video evidence.

## Transcripts and data
- `00-cli-wallet-S11A-start.txt`, `01-grant-phone-transcript.txt`, `02-grant-cliA-transcript.txt`, `03-wallet-cliA-before.txt`: grants and wallets before play.
- `cli-a-queue-500-transcript.txt` / `cli-a-queue-500-retry-transcript.txt`: CLI A queued at 500 and matched (first match 24e657a3 was not played; retry matched fe54a1bc).
- `match-show-500-start.txt`, `match-show-500-retry-start.txt`, `match-show-500-finished.txt`, `match-show-first-500-final.txt`: admin views of both matches. Seat subjects confirmed.
- `admin-dice-scripted-transcript.txt` (refused: 20-value cap), `admin-dice-batch1-transcript.txt`, `admin-dice-topup-log.txt`: scripted dice. The match ended after the top-up loop stopped.
- `cli-a-play-transcript.txt`: CLI A `play --strategy first --until end` log.
- `phone-play-transcript*.txt`: phone helper logs. Attempt 1 failed with an `ENOENT` rename on the CLI's `players.json.tmp` (two admin processes racing). Attempt 2 failed on a runner restart. Attempt 3 completed the game.
- `10-wallet-cliA-after-match-full.txt`, `11-wallet-cliA-final.txt`: CLI A wallet after the match (6000).
- `snapshot-*.txt`, `press-*.txt`, `record-*.txt`, `close-*.txt`: device command transcripts.
