# S0-install: phone install and launch (group G0-install)

Result: PASS. The profile build (app.w3dev.ludo.debug) built, installed and launched on "W3Dev's iPhone 12", and the lobby rendered.

## Screenshots
- 01-launch.png: Lobby after launch (Phone profile, wallet 0 coins / 0 diamonds, modes Computer, Pass N Play, Play with Friends, Online).

## Recordings (local only, gitignored)
- recording.mp4: Screen recording of the launch and lobby check, covering the whole G0-install group.

## Transcripts and logs
- phone-install-transcript.txt: Output of `bun run ludo:admin -- phone install` (flutter profile build, install, launch).
- open-transcript.txt: `agent-device open app.w3dev.ludo.debug --session G0-install`.
- record-transcript.txt / record-stop-transcript.txt: recording start and stop.
- screenshot-transcript.txt: screenshot command output.
- snapshot-transcript.txt: accessibility snapshot of the lobby (17 nodes).
- close-transcript.txt: session close.
