# S3 deep link (group G3, round 2)

Result: FAIL (S2). The `w3dev-ludo://room/<code>` deep link is reported as opened, but neither cold nor warm start shows the Join flow or joins the room. Turns and surrender were not exercised.

## Screenshots
- 00-app-open.png: Ludo lobby after the initial plain `open app.w3dev.ludo.debug`.
- 01-deeplink-join-screen.png: Cold-start attempt, lobby still shown after `phone deeplink QKDH77` (room created by CLI A, G3A).
- 02-warm-deeplink-screen.png: Warm-start attempt, lobby still shown after `phone deeplink SJEKU9` (room created by CLI B, G3B).
- 04-warm-deeplink-retry.png: Warm-start retry without recording, lobby still shown.

## Recordings (local only, *.mp4 gitignored)
- recording.mp4: first attempt, ended by "iOS runner session exited during recording".
- recording-2.mp4: second attempt, ended when the runner was restarted during recording.
- recording-3.mp4: third attempt, ended by "iOS runner session restarted during recording".

## Transcripts and logs
- 00-open-transcript.txt, 00b-reopen-transcript.txt: session open.
- close-app-transcript.txt: two failed `close app.w3dev.ludo.debug` attempts ("Failed to terminate iOS app").
- cold-check-device-processes.txt: `devicectl device info processes` shows no Ludo process (only Runner.app), so the cold-start precondition holds.
- a-deeplink-transcript.txt, a-snapshot-after-deeplink.txt: cold-start deep link and snapshot.
- room-a-create-transcript.txt: room QKDH77 created by G3A.
- b-room-create-transcript.txt, b-deeplink-transcript.txt, b-deeplink-retry-transcript.txt, b-snapshot-after-deeplink.txt, b-snapshot-after-retry.txt, b-wait-join-text.txt: warm-start deep link and checks.
- record-*-transcript.txt, close-session-transcript.txt: recording and session lifecycle.
