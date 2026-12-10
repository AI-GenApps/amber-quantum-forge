# S1 onboarding and lobby (G1 round 1)

Device: W3Dev's iPhone 12, app.w3dev.ludo.debug, backend debug.

Result: BLOCKED for the onboarding flow. The app was already past onboarding (profile name "Phone"), and a fresh onboarding needs an app data reset, which means an uninstall that was not authorized. The lobby check was done: Online and Play with Friends are enabled (see below).

## Screenshots and video

- `01-launch.png`: lobby on launch, showing Computer, Pass N Play, Play with Friends and Online, with Online and Play with Friends enabled.
- `lobby-snapshot.json`: accessibility snapshot of the lobby; Online and Play with Friends report enabled=true, hittable=true.
- `recording.mp4` (local only, gitignored): launch through the S4 join-error steps, stopped early at 12:42 when the iOS runner restarted during recording.
- `recording-2.mp4` (local only, gitignored): re-run of the Play with Friends join steps at 12:48, stopped when the runner restarted again.
