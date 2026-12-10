# S11 coin table and daily reward (G7 round 1)

Device: W3Dev's iPhone 12, app.w3dev.ludo.debug, backend debug. Result: FAIL (S2). The 500 coin table could not be reached from the phone; the daily reward claim PASSED.

## Screenshots
- 01-launch.png: Home screen, wallet 750 coins, daily reward red dot.
- 02-profile.png: Tap on avatar, no profile screen opened (no player id shown anywhere in the UI).
- 03-online-lobby.png: Online sheet, Ruleset and Players only; no coin table selector.
- 04-online-2-players.png: Online sheet with Players set to 2.
- 05-matchmaking-search.png: "Finding players..." after Find Match.
- 06-matchmaking-timeout.png: Match board vs "Bot 2" after the search (CLI player G7A was queued at tier 500 and never paired with the phone).
- 07-pause-menu.png: Pause menu during the bot match (Resume, Settings, Quit).
- 08-after-quit.png: Match still shown after the first Quit tap; a second Quit tap returned to the lobby.
- 09-daily-reward-before-claim.png: Daily Rewards screen, Day 1 ready, 200 coins (state was captured before the claim, the file is identical to 10).
- 10-daily-reward-after-claim.png: Same screen before the claim took effect (the first coordinate tap did not claim; file name kept from the first capture).
- 11-daily-reward-claimed.png: "Day 1 reward claimed: +200 coins.", wallet 950.

## Video
- recording.mp4: 14:15 to 14:16 only (launch and Online lobby). The recording stopped when the agent-device runner reported "iOS runner session restarted during recording"; screens after 14:16 have screenshots only.

## Transcripts and logs
- open-transcript.txt, record-transcript.txt, snapshot-transcript.txt, close-transcript.txt: agent-device output.
- cli-admin-transcript.txt: player G7A creation, 5000 coin grant, wallet checks.
- cli-a-queue-transcript.txt, cli-a-queue-500-transcript.txt, cli-a-queue-low-transcript.txt: CLI player A queue attempts (timed out).
- cli-b-transcript.txt, cli-b-queue-transcript.txt, cli-b-queue-low-transcript.txt: CLI player B grant and queue attempts (timed out).
- cli-room-transcript.txt, cli-room-join-transcript.txt: room 9A0B6V created by A, join by B returned 503 ludo_unavailable.
