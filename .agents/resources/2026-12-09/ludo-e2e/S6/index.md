# S6 bot-fill (4p, phone alone) - evidence index

Session G5, iPhone 12, app.w3dev.ludo.debug, backend debug.

Result: S6 PASS. Phone queued alone for 4 players; the match started with three bot seats (subject bot:...).

## Screenshots
- 01-online-mode-setup-4p.png - Online setup with Players=4 selected.
- 02-matchmaking-search-alone.png - "Finding players..." search screen after Find match (phone alone).
- 03-match-board-after-bot-fill.png - match board after bot fill (red = phone seat, Bot 2/3/4 labels visible; match 072cab9b-4e2a-454d-bd18-d756dec4ed6b).

## Text evidence
- board-snapshot.txt - accessibility snapshot of the board with Bot 2, Bot 3, Bot 4 labels.
- match-show-bot-fill.txt - admin match view: seat 0 red = phone account (TURN), seats 1-3 green/yellow/blue = subject bot:<uuid>.

## Recording
- recording-2.mp4 (in ../S5/, local only) - not finalized (no moov atom); stop failed with "iOS runner session restarted during recording" during the bot-fill wait. No usable video.
