# S2 private room, phone hosts (group G2)

Device: W3Dev's iPhone 12, app.w3dev.ludo.debug, agent-device session G2. Room GF03PI, match 9d179955-5e69-430c-a506-b4e6d7b719e3 (Classic, 2 seats). CLI player G2A (seat 1, green) vs phone (seat 0, red). Videos stay local (gitignored).

## Screenshots
- 00-launch.png: phone lobby before the room (coins 0, diamonds 0, level 1).
- 07-mode-setup.png: Play with Friends, Create Room with Classic and 2 players selected.
- 08-room-code-waiting.png: room code GF03PI with "Waiting for a friend...".
- 09-match-board-start.png: match board right after G2A joined (match active, captured after the join).
- 10-capture-of-phone.png: G2A (green) captured the phone's red token 0; the red token is back in the yard.
- 11-capture-by-phone.png: phone (red) captured green token 2 on cell 5 (red's 6 then 5 scripted through admin dice).
- 12-results-screen.png: results screen "Player 2 wins!", 1st Player 2 (CLI), 2nd You (phone).
- 13-lobby-after-match.png: lobby after Home; still shows coins 0, diamonds 0, level 1, empty XP bar.

## Videos (local only, not usable)
- recording.mp4: 15 MB, no moov atom, does not play. record start succeeded, then the first snapshot failed with "iOS runner session restarted during recording" and record stop reported no active recording afterwards. The whole scenario is not on video.

## Text evidence
- 11-get-room-code.txt: ludo-room-code read as GF03PI.
- 17-get-match-id.txt / 20-get-match-id.txt: ludo-match-id read as 9d179955-5e69-430c-a506-b4e6d7b719e3.
- 14-room-join.txt: CLI G2A joined GF03PI, match active.
- 56-match-finished.txt: final board, status=finished, winner order 1 > 0.
- 57-wallet-G2A-after.txt, 62-wallet-G2A-short.txt: G2A coins=50 diamonds=0 level=1 xp=0/100 after the match (no pre-match baseline).
- 61-wallet-G1A-reference.txt: reference player G1A coins=0 xp=0/100.
- 33-cli-play-background.txt, 44-phone-loop5.txt, 43-phone-loop4.txt, 40-phone-loop2.txt, 41-phone-loop3.txt: turn logs for both drivers.
