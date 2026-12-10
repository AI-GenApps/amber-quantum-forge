# S11 coin table (group G7, round 1)

Result: FAIL (S1). The coin-table match was never played. Room join at the 500 table failed on the phone and returned 503 from the CLI, and the CLI wallet of S11A dropped by 2500 coins without a seated match. Daily reward was already claimed for today, so the claim could not be exercised. Video files stay local (gitignored).

Accounts: phone subject `0XOgMgPc9Gh7uauvMOZZRRE5f1A2` (seat 0 red in the free match, see `match-show-free-2p-admin.txt`). CLI A `S11A` subject `DRdhMWepTZTAQQTstj8ruGqsG0r2`. CLI B `S11B` subject `ratIHyC341W3l3PD5hiAwzMIIaD3`. Room `HFJMY4` (classic, 2 seats, coin tier 500, created by S11A).

## Recordings (local only, *.mp4 gitignored)
- recording.mp4: first recording attempt, roughly 15:53 to 15:54. The runner restarted during recording and `record stop` failed.
- recording-2.mp4: second attempt, 16:00 window. Also cut short by a runner restart and never stopped cleanly. `record stop` returned "no active recording".

## Screenshots
- 01-home.png: launch, Online sheet (Classic, 4 players selected by default, Find Match). Header shows Phone with coins 0 and diamonds 0.
- 02-online-setup-pre-queue.png: Online sheet before queuing. No coin-tier selector is shown.
- 03-matchmaking-search.png: "Finding players..." after tapping Find match (queued without coin tier).
- 04-couldnt-reach-server.png: "Couldn't reach the server" card after the CLI 500-tier queue timed out.
- 05-after-back.png: home after dismissing that card.
- 06-room-code-join.png: home after `phone deeplink HFJMY4`. The app opened on home, not on the room.
- 07-play-with-friends.png: Play with Friends sheet (Create Room / Join Room).
- 08-join-room-tab.png: Join Room tab with the empty ENTER CODE field.
- 09-room-code-entered.png: room code field after `fill` (only "H" landed, see TEXT_ENTRY_MISMATCH).
- 09b-room-code-typed.png: room code field after appending the rest with `type`, now HFJMY4.
- 10-room-waiting.png: room code entered, keyboard up, Join Room not yet effective.
- 11-room-after-join.png: "Join failed / Couldn't join that room" alert after pressing Join Room.
- 12-join-failed-alert.png: same alert, shown after a stale snapshot. Dismissed by coordinate tap.
- 13-daily-reward-before-claim.png: Daily Rewards screen. Day 1 is already claimed for today, so the claim button is disabled.
- 14-online-sheet-2p.png: Online sheet with 2 players selected (free table, no coin tier).
- 15-matchmaking-free-2p.png: searching for a free 2-player match.
- 16-match-board-free-2p.png: matched free-play match 3126ed9d shows "Couldn't reach the server" instead of the board (same card as 04).

## Transcripts and data
- cli-a-queue-500-transcript.txt: CLI A queue with --coin-tier 500. Ticket timed out after 150s with no match.
- cli-a-queue-free-2p-transcript.txt: CLI A free queue, matched with the phone's free-play ticket.
- match-show-free-2p-admin.txt: admin view of the free match, which identifies the phone subject.
- cli-room-500-create-transcript.txt: room HFJMY4 created with coin tier 500.
- cli-b-room-join-500-transcript.txt: S11B join attempts to HFJMY4, each 503 ludo_unavailable.
- cli-a-rejoin-own-room-transcript.txt: S11A rejoin of its own room. Wallet debited 500 and the call failed.
- 00 to 07 transcripts (player new, grants, wallet snapshots): grant of 5000 to the phone subject and to S11A, and 5000 to S11B.
- 07-wallet-cliA-full-after-b-join.txt: S11A balance sequence 2500, then 2000.
- press-*, fill-*, type-*, snapshot-*, screenshot-* transcripts: device commands. `fill` on the room code field failed; `type` succeeded.
- network-dump-transcript.txt: no HTTP entries captured from iOS logs, so no request evidence was obtained.
