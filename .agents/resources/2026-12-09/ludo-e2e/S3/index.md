# S3 deep link (cold and warm start) - evidence index

Scenario: CLI player S3A creates room QGQ602 (2 seats). Cold start: app terminated, `phone deeplink QGQ602`. Phone plays, CLI forfeits. Warm start: CLI player S3B creates room 19CRK2 with the app in the lobby, `phone deeplink 19CRK2`.

Result: **FAIL (S2)** for the `phone deeplink` path, both cold and warm. The app's own deep-link handling works (see 04 and 15). Details are in the result section of the run report.

## Videos (local only, gitignored)

- recording.mp4: first recording from the cold-start attempt. Ends at the failed close and deeplink (runner died). Partial.
- recording-2.mp4: restart after the failed deeplink; covers the lobby and the first screenshots.
- recording-3.mp4: restart after the first phone turns (phone turns 1-2, CLI turn 1-2).
- recording-4.mp4: restart after CLI turn 3, phone turn 3 timeout.
- recording-5.mp4: restart after phone turn 4 error, CLI turn 4, phone turn 6, surrender, results, warm lobby.
- recording-6.mp4: restart before the warm join tap; covers the warm join sheet, the warm match board, and the warm surrender.

Each restart was needed because the agent-device runner reported "iOS runner session restarted during recording" (or "session exited during recording"). Gaps between the files are the restarts. The overlay step also failed on stop ("failed to overlay recording touches").

## Screenshots

- 00-lobby-before-cold-start.png: lobby (session G3 open) before the cold start.
- 01-cold-deeplink-after-open.png: after the cold `phone deeplink QGQ602` with app terminated first. Lobby shown, no Join flow.
- 02-cold-deeplink-retry.png: second cold attempt (terminated via devicectl, then deeplink). Still lobby.
- 03-probe-after-deeplink.png: lobby after a further deeplink probe on the running app (no Join flow).
- 04-diag-payload-url-launch.png: diagnostic cold launch via `devicectl process launch --payload-url w3dev-ludo://room/QGQ602`. Join Room sheet opens with QGQ602 prefilled.
- 05-joined-after-press.png: after Join Room tapped; match board started (Player 1 red vs You green).
- 07-after-reopen-mid-match.png: match board after the session reset, red to move.
- 08-phone-turn-2-after.png: after phone turn 2 (phone rolled, passed).
- 09-phone-turn-3-after.png: after phone turn 3 (tool timeout, state was checked afterwards).
- 11-phone-turn-6-after.png: after phone turn 6; red to move.
- 12-results-after-surrender.png: results after the CLI forfeit; winner shows "You wins!" (copy reads "wins", reported as S3 wording), phone 1st, Player 1 2nd.
- 13-lobby-before-warm-deeplink.png: lobby before the warm deeplink (after Home from results).
- 14-warm-deeplink-result.png: after warm `phone deeplink 19CRK2`. Lobby shown, no Join flow.
- 15-warm-payload-diag.png: diagnostic warm launch with `devicectl --terminate-existing --payload-url w3dev-ludo://room/19CRK2`. Join Room sheet with 19CRK2 prefilled.
- 16-warm-joined-match-board.png: after Join Room tapped on the warm path; match board started (match a0781149).
- 17-warm-before-join-tap-retry.png: Join sheet prefilled with 19CRK2 before the retry tap.

## Transcripts

- transcript-cli-room-A.txt, transcript-cli-room-B.txt, transcript-cli-room-B-warm.txt: room creation.
- transcript-close-app-cold.txt, transcript-close-app-cold-retry.txt: `agent-device close app.w3dev.ludo.debug` failed with "Failed to terminate iOS app".
- transcript-devicectl-terminate-*.txt, transcript-devicectl-processes-*.txt: fallback termination of pid for the Ludo app via devicectl.
- transcript-phone-deeplink-cold.txt, transcript-phone-deeplink-cold-retry.txt, transcript-deeplink-probe-cold-URL-echo.txt, transcript-phone-deeplink-warm.txt: `phone deeplink` runs ("opened ..." printed; no Join flow shown).
- transcript-devicectl-launch-payload-url-diag.txt, transcript-devicectl-launch-payload-url-warm-diag.txt: payload-URL diagnostics.
- transcript-phone-turn-1..6.txt, transcript-cli-play-S3A-turn-1..4.txt: turn driving. Turn 3 and 4 show tool errors (timeout, runner restart) but the next state read confirmed the phone turn had landed.
- transcript-cli-match-*.txt: match state snapshots, including the finished states.
- transcript-cli-surrender-expire-1.txt, transcript-cli-surrender-expire-loop.txt, transcript-cli-surrender-warm-expire-loop.txt: forfeit by repeated `admin expire-turn` (no `match surrender` exists in the CLI).
- transcript-session-close-*.txt, transcript-record-*.txt, transcript-open-*.txt: session and recording lifecycle.
