# S6 bot-fill, device W3Dev's iPhone 12, app.w3dev.ludo.debug

Session G5. Phone queued alone for a 4-seat Online match (Players = 4). No CLI players were queued.
Recording: none for this S-id. The screen recording for the group is in ../S5/ and is corrupt (see ../S5/index.md).

## Screenshots

- 01-online-mode-setup-4p.png: Online mode setup with Players = 4 selected.
- 02-matchmaking-search-alone.png: "Finding players..." about 5 seconds after Find match.
- 03-match-board-after-bot-fill.png: match 0dbeb93d board after bots filled seats 1-3 ("Bot 2" label visible).

## Text evidence

- board-snapshot.txt: agent-device snapshot of the board, containing the match id.
- match-show-bot-fill.txt: `match show --admin` output, seats 1-3 have subjects `bot:<uuid>`.
