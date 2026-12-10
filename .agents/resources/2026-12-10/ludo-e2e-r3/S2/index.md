# S2: private room, phone as host (R3 re-run)

Verdict: FAIL, S2 (broken feature). The match reached "finished" with a result screen, but not through normal play: the winner had one token home and the phone seat had three tokens still in the yard. The phone's rolls and moves were often unconfirmed within the 20 s settle window, and its first turn expired at its 30 s deadline. Part of that latency is the agent-device harness (snapshots p95 ~4.5 to 6 s, up to 34 s), so the root cause is not fully isolated.

Key facts
- Session R3a, phone W3Dev's iPhone 12, app.w3dev.ludo.debug from main 0c172384 (installed earlier this session).
- Room WYXORN created on phone (Classic, 2 seats, Free table) 18:20:03 to 18:20:20. Room code identifier read as `ludo-room-code`.
- R3A joined via CLI at 18:21:18: match be717d7b-eee3-465a-bf49-ec33eb6e0a88 active, 2 players.
- Phone still on "Waiting for a friend..." at 18:21:21, on the board at 18:21:35. Expected about 10 s, observed up to about 17 s (snapshot latency included).
- Phone subject 0XOgMgPc9Gh7uauvMOZZRRE5f1A2 (seat 0 red). R3A subject jFgX3jwHJlc6ajBAAiAhi6FAduF2 (seat 1 green). Subjects are distinct, consistent with the auth fix.
- Phone turn 1 expired at 18:21:47 before the phone rolled (my roll came at 18:21:50); the server moved the turn to R3A.
- The phone's move/roll confirmations were "unconfirmed after 20000 ms" several times (18:23:20, 18:24:52, 18:26:21 move, 18:29:00 move, 18:30:49, 18:31:26, 18:32:00). The server state changed in every case, so the settle window is too short for this device.
- Match finished 18:32:31: "Player 2 wins!" (R3A), "+40 XP" shown on the phone results screen, "2nd place: You" (phone).
- Server end state: seat 1 (R3A) token 0 finished, tokens 1 to 3 in yard; seat 0 (phone) token 0 at track cell 9, tokens 1 to 3 in yard. The match ended with only one token home, so this was a timeout or forfeit finish, not a race. The event log was not pulled to confirm which.
- Wallets: R3A coins 0 before, 50 after, level 1, xp 0/100 (the +50 coin win reward is visible; the XP did not move). Phone Home coins 10100 before and after (free table, no coin change expected).
- Phone home screen showed 10100 coins after the match, which matches the free-table result.

Errors and alerts (HH:MM:SS local)
- 18:20:16 to 18:20:29: `wait id="ludo-room-code"` timed out, then snapshot/screenshot failed with "iOS runner session restarted during recording" (repeated until 18:20:38).
- 18:20:38: `record stop` also failed with the same message, but it wrote recording.mp4 (6.9 MB, covers 18:19:49 to 18:20:38 only). The later S2 phone steps are not on video.
- Snapshot latency warnings from the CLI: p95 33978 ms at 18:19:10, 4347 ms to 4574 ms at later checks.
- No "Couldn't reach the server" alert was seen in any screenshot I read.

Repro (short)
1. Phone: Play with Friends > Create Room, 2 players, Classic, Free table > Create room (tap the button, not the tab).
2. `bun run ludo:admin -- room join WYXORN --as R3A`.
3. Phone turn 1: roll/move within 30 s of the match start. In this run it did not happen in time.

Evidence
- Screens: 01-home.png, 02-play-with-friends.png, 03-two-seats-selected.png, 05-create-form-before-retry.png, 06-room-code-waiting.png, board-01-start.png, board-02-midgame.png, 09 to 31 `*-phone-after-turn.png` (board during play), board-04-turn-indicator-check.png, board-03-results.png, 41-phone-home-after-match.png
- CLI: cli-players.txt, cli-room-join.txt, cli-match-show-start.txt, cli-phone-turn-1..3.txt, cli-loop-1..4.txt, cli-match-final.txt, cli-match-end-of-window.txt, phone-results-snapshot.txt, phone-home-after-match.txt, cli-r3a-wallet-full-after.txt, runner-build-failure.log (from the earlier BLOCKED attempt, kept for history), device-close.txt
- Recording: recording.mp4 (partial, see errors above)

## Board screens for redesign
- board-01-start.png: board at match start (red to roll), 18:21:35.
- board-02-midgame.png: mid-game with tokens spread out on both sides, a token highlighted (18:25).
- board-03-results.png: "Player 2 wins!" results screen (18:32). This was captured after the match, so it is not near the end of play.
- board-04-turn-indicator-check.png: "Player 2, your move" with controls disabled (18:29, a turn indicator state). Not a clean board capture; overlay-free.
- No dedicated dice before/after or near-end-of-play captures in S2: the phone turns were driven from the CLI and the board was not captured before each roll.
