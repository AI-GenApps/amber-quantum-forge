# S5 matchmaking (G4 group, 2026-12-10)

Result: FAIL, S2. The phone could not reach the lobby, so the phone's Online button was never tapped. The 2-seat and 4-seat matchmaking checks with the phone were not run.

Recording (local only, not committed): `S5/recording.mp4` covers the whole G4 group run (S5 and S6). The recording was interrupted by agent-device runner restarts ("iOS runner session restarted during recording") and may end early.

## Files
- `open.txt`: `open app.w3dev.ludo.debug` on W3Dev's iPhone 12, exit 0.
- `record-start.txt`: recording start output.
- `01-lobby.png`: first screen on open. It is NOT the lobby. It is an unfinished 2-player match board (match `30eeaa8b-5732-4e84-a680-963b05320c1c`, "Player 1, your move", phone seat is green "You").
- `02-pause-menu.png`: Pause overlay for that match (Sound, Music, Vibration, Settings, Resume, Quit).
- `03-after-quit.png`: after tapping Quit, the same match board is still shown.
- `04-stale-match.png`: after closing and reopening the app session, the phone opens the same match board again.
- `05-settings-from-stale-match.png`: Settings reached from the pause menu (Wallet 0 coins, 0 diamonds, level 1). No route to the lobby found.
- `cli-queue-A.txt`, `cli-queue-B.txt`: CLI-only 2-seat queue for players G4S5A and G4S5B. Both were matched to `c695cebc-8806-45d0-b425-5e2e79d5058c` (server side only, not the phone).

## Finding (S2, app)
- Repro: open the app on the phone with the leftover match. Tap Pause, then Quit. The match board comes back. Close and reopen the app: the same board comes back.
- Admin check: `bun run ludo:admin -- admin expire-turn 30eeaa8b-5732-4e84-a680-963b05320c1c` returns `409 ludo_wrong_phase, The match is not active`. The server says the match is not active, but the phone keeps showing it.
- `match show 30eeaa8b-...` as `cli-admin` returns `403 ludo_forbidden_role`, so the admin CLI cannot inspect it.
- Impact: the phone has no way back to the lobby, so Online matchmaking cannot be started on this device until the local state is cleared.
