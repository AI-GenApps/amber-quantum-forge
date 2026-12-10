# S5 matchmaking (2p, then 4p) - evidence index

Session G5, iPhone 12 (W3Dev's iPhone 12), app.w3dev.ludo.debug, backend debug.

Result: S5 PASS (2p and 4p matchmaking). Caveats: no CLI surrender command exists (substituted with admin expire-turn); screen recordings are not finalized (see below).

## Screenshots
- 00-start-state.png - app start screen after open (phone money 950, Online/Pass N Play/Play with Friends visible).
- 01-lobby-online-mode-setup.png - Online mode setup, default 4 players selected.
- 02-mode-setup-2-players.png - Online mode setup with Players=2 selected.
- 04-match-board-2p-phone-turn.png - 2p match board (match 28bfeac3-521c-490f-8203-a36b1b201687), phone seat green.
- 05-results-2p-phone.png - 2p results screen: "Player 1 wins!", +40 XP, "2nd place: You".
- 06-matchmaking-search-4p.png - 4p Online search screen after Find match (taken about 3 s after tap, CLI players still queueing).
- 07-match-board-4p-start.png - 4p match board at start (match 32366618-c992-4e11-97ea-1478166489fe, phone = blue seat).
- 08-match-board-4p-after-2-rounds.png - 4p match board after CLI seats completed 2 turns each.
- 09-match-4p-after-cli-forfeits.png - 4p match board after the admin expire-turn substitute for the CLI seats.
- 10-pause-menu-4p.png - Pause menu during the 4p match (Resume / Settings / Quit).
- 11-after-quit-to-lobby.png - captured right after tapping Quit; still shows the board (Quit took effect a few seconds later, lobby confirmed by snapshot).

## Missing / not captured
- 03-matchmaking-search-2p.png was not captured: runner error "iOS runner session restarted during recording" on the screenshot right after Find match (2p).

## Recordings (local only, *.mp4 gitignored)
- recording.mp4 - first attempt, started before the 2p match. Not finalized (no moov atom); record stop failed with "iOS runner session restarted during recording".
- recording-1.mp4 - restarted mid-2p-match; not finalized (no moov atom), stop failed with the same runner-restart error.
- recording-2.mp4 - restarted before S6; not finalized (no moov atom).
Usable video evidence for S5 is therefore not available; the screenshots and CLI/admin transcripts are the evidence.

## CLI and admin transcripts
- cli-queue-2p-A.txt - CLI S5A queue --seats 2: matched 28bfeac3-521c-490f-8203-a36b1b201687.
- cli-play-2p-S5A.txt - CLI S5A play driver for the 2p match (finished, seat 0 red won).
- phone-play-2p.txt - first phone play driver attempts (timed out waiting for phone action to land); phone turns were then driven manually via agent-device (phone-loop-2p.log).
- phone-loop-2p.log - manual phone turn loop log for the 2p match.
- cli-queue-4p-A.txt, cli-queue-4p-B.txt, cli-queue-4p-C.txt - CLI S5A/S5B/S5C queue --seats 4: all matched 32366618-c992-4e11-97ea-1478166489fe.
- match-show-4p-start.txt - admin view of the 4p match at start (phone blue seat 3, subject 0XOg...).
- cli-play-4p-S5A/B/C.txt - CLI seats play --until turns:2 (each stopped after 2 rolls).
- phone-loop-4p.log - manual phone turn loop log for the 4p match.
- match-show-4p-after-2-rounds.txt, match-show-4p-after-cli-expiry.txt - admin views of the 4p match.
- expire-turn-4p-1.txt, cli-surrender-substitute-4p.log - admin expire-turn calls used in place of CLI surrender.
- admin-dice-2p.txt - dice queue attempt (rejected: max 20 values per request; re-queued in smaller batches).
- open-transcript.txt, record-start.txt, record-start-1.txt, record-stop-*.txt - agent-device open/record transcripts.
