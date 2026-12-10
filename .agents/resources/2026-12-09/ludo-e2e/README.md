# Ludo E2E iPhone run, 2026-12-09 (M3)

Device: "W3Dev's iPhone 12", app `app.w3dev.ludo.debug` (profile build). Backend: `https://mobile-games-backend.vercel.app`, env `debug`.

**Headline: 1 of 12 device scenarios ran (S0 install, PASS). The other 11 were BLOCKED by the environment, not by app defects.** No Ludo gameplay, matchmaking, deep link, timeout, resume or wallet behaviour was exercised on the phone in this run. The only live-gameplay evidence is the backend-only admin CLI smoke test from M2 (no phone involved).

Two environment blockers, both outside the app:

1. `simlock` is not installed or not on PATH (`simlock whoami` returns "command not found": S1, S4, S5, S7, S11). Per the simlock rules, those agents did not touch the device.
2. The phone was held by an agent-device session `s0` (runner `xcodebuild` PID 51930 under daemon PID 4924, sending idle keepalives) that `agent-device session list` could not see. Every `open` returned `DEVICE_IN_USE` (S2, S3, S5, S8). Reported by the agent for S3: simlock listed the device as enrolled and ready with no lease, so the lock was an orphaned agent-device runner, not a simlock lease. Not confirmed which process created `s0`; S0 used a session also named `s0`, so the S0 session was probably never closed (not sure, unverified).

## Review guide

Watch or open these first, in order:

1. `S0-install/recording.mp4` (video, local only): the only on-device recording of this run. Shows the app after `phone install`, on the onboarding screen. About 3.8 MB. Absolute path: `/Users/ashutosh/Dev/W3DevMobile/amber-quantum-forge/.agents/resources/2026-12-09/ludo-e2e/S0-install/recording.mp4`
2. `S0-install/01-launch.png`: "Welcome to Ludo Vortex" with Skip and Get Started. This is the whole visual result of the run.
3. `S0-install/install-transcript.txt`: build, install and launch output (exit 0).
4. `m2-live-smoke.txt`: the backend smoke test (admin CLI, two players, 260 actions, PASS). Not on a phone.
5. `S3/index.md` and `S2/index.md`: the `DEVICE_IN_USE` blocker evidence, so you can decide how to release `s0` before the re-run.
6. `preflight/recording-check.mp4` (video, local only) and `preflight/app-launch.png`: the earlier 5 s preflight clip and launch screenshot, for comparison only. Absolute path: `/Users/ashutosh/Dev/W3DevMobile/amber-quantum-forge/.agents/resources/2026-12-09/ludo-e2e/preflight/recording-check.mp4`

Everything else is a text transcript of a blocked attempt and is not worth watching.

## Scenario table

Paths are relative to this directory. Videos are local only (`.gitignore:102` ignores `.agents/resources/**/*.mp4`), so they are not in git; absolute paths are listed in the last column. Severity is "none" for every row because no app behaviour was observed to be wrong. For BLOCKED rows it does not mean the area is healthy, only that it is untested.

| Scenario | Status | Severity | Observation | Key screenshots | Videos (local only) |
|---|---|---|---|---|---|
| S0-install | PASS | none | `bun run ludo:admin -- phone install` built (82.5 MB profile build), installed and launched the app; exit 0. Onboarding "Welcome to Ludo Vortex" shown. Tooling quirks, not app bugs: `open --relaunch` fails with "Failed to terminate iOS app" (plain `open` works); `record start` is refused until an app session exists, so the recording starts after `open`. | `S0-install/01-launch.png` | `S0-install/recording.mp4` = `/Users/ashutosh/Dev/W3DevMobile/amber-quantum-forge/.agents/resources/2026-12-09/ludo-e2e/S0-install/recording.mp4` |
| S1 (onboarding) | BLOCKED | none | `simlock` not installed; no device action taken. | none | none |
| S2 | BLOCKED | none | `open` failed with `DEVICE_IN_USE` (session `s0`); retry with `--session s2` the same. No phone room created. | none (transcripts: `S2/00-devices.txt`, `S2/02-open.txt`, `S2/index.md`) | none |
| S3 (deep link join) | BLOCKED | none | `DEVICE_IN_USE` for about 7 min. Admin CLI created players S3A, S3B and room `CMI5SA` (2 seats, waiting), which is still open. | none (`S3/index.md`, `S3/transcript-*.txt`) | none |
| S4 (invalid code, full room) | BLOCKED | none | `simlock` not installed; neither the `ZZZZZZ` check nor the third-join check ran. | none | none |
| S5 (online matchmaking) | BLOCKED | none | `simlock` missing and `DEVICE_IN_USE`; 2-player and 4-player queue not exercised. | none (`S5/index.md`, `S5/open.txt`) | none |
| S6 (bot fill) | BLOCKED | none | Same as S5; bot seats (`bot:` subjects in `match show`) not checked. | none (`S6/index.md`) | none |
| S7 (turn timeouts) | BLOCKED | none | `simlock whoami` exit 127; phone-idle and CLI-idle timeouts not exercised. | none (`S7/simlock-precheck.txt`) | none |
| S8 (background/resume) | BLOCKED | none | `DEVICE_IN_USE`, 5 retries over about 2 min. | none (`S8/index.md`, `S8/cli-open-retries.txt`) | none |
| S9 (transport: Firestore vs polling) | BLOCKED | none | No app session, so no `agent-device logs`; transport undetermined. Filed under `S8/cli-open-retries.txt` (no own directory). | none | none |
| S10 (terminate and relaunch mid-match) | BLOCKED | none | Not exercised; relaunch behaviour undocumented. Filed under `S8/cli-open-retries.txt`. | none | none |
| S11 (coin table, daily reward, wallet) | BLOCKED | none | `simlock` missing; `admin bootstrap` also needs `FIREBASE_CLIENT_EMAIL` and `FIREBASE_PRIVATE_KEY`, not set in that shell (a second blocker for the re-run). No backend state changed. | none (`S11/index.md`) | none |

Additional evidence outside the scenario list:

- `m2-live-smoke.txt`: `bun run scripts/games/ludo-admin/cli.ts smoke --verbose` against the live debug backend: two CLI players, room `WGZIUP`, match `b8c318c9-...` finished after 260 actions, winner seat 1, PASS, exit 0. This proves the server side match flow, not the phone.
- `preflight/`: earlier preflight (launch screenshot `preflight/app-launch.png`, front-of-phone photo `preflight/iphone-front.png`, 5 s recording `preflight/recording-check.mp4`, already committed in 0fc20876 except the mp4).

## What must happen before a re-run

1. Install and configure `simlock` (https://incubator.callstack.com/simlock/docs/getting-started/connect-your-agent) and get a clean `simlock whoami`.
2. Free the orphaned agent-device session `s0` (runner PID 51930 / daemon PID 4924 as seen at 10:11 and 10:18 IST) so `open` stops returning `DEVICE_IN_USE`. Close the S0 session at the end of every group from now on.
3. Export `FIREBASE_CLIENT_EMAIL` and `FIREBASE_PRIVATE_KEY` for the admin CLI before S11, and sign in on the phone so its subject is known.
4. Re-run S1 to S11. Close room `CMI5SA` first (or reuse it for S3).
