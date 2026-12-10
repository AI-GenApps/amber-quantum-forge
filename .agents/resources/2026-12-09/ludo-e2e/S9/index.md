# S9 transport (group G6, round 1): BLOCKED

Status: BLOCKED. Could not determine on-device whether updates arrived via Firestore listener or HTTP polling, because app log capture never worked on this run.

- logs-clear-restart.txt: `agent-device logs clear --restart` returned cleared=true restarted=true.
- logs-path.txt: `logs path` reported `state=failed backend=ios-device`. No app lines were captured, only the `logs mark` lines written by the agent (see the app.log in ~/.agent-device/sessions/G6, not copied here).
- Marks used for the window: "S9 CLI turn 1 (green) start", "S9 CLI turn 1 done", "S9 phone roll 1", "S9 CLI turn 2", "S9 phone roll 2" (10:16:24 to 10:17:15, match QEQXG3 / a903cc13).

Code reading (not observed on device): apps-native/games/ludo/lib/src/net/ludo_match_state_source.dart uses a `cloud_firestore` snapshot listener as primary (FirestoreMatchStateSource) and falls back to HTTP polling every 3 s (PollingMatchStateSource) when Firestore is unavailable or the listener errors. Which path ran on the device is unknown.
