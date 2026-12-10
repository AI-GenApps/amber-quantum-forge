# Ludo E2E R8 heartbeat: iPhone network latency (2026-12-11)

Device: W3Dev's iPhone 12 (UDID 00008101-001829683400801E). Build: `phone install` from the working tree (includes uncommitted ludo_http.dart edits).

## Files
- install.txt: `phone install` output, EXIT=0 (installed and launched app.w3dev.ludo.debug).
- syslog.txt: idevicesyslog -p Runner capture (appended after one restart at 00:55 and one at 01:01, and again at 01:03).
- ludo-net.txt: all `ludo-net:` lines from syslog.txt (54 lines).

## Results
- Install: succeeded. After it, `git checkout -- apps-native/games/ludo/ios` was run.
- Deeplink: `phone deeplink` (devicectl) opened the Join sheet with the room code prefilled. Join room tapped via agent-device; session closed right after.
- State GETs (`GET matches/<id>/state`, phone-side, 16 samples, all from match 3d2c4969 and early part of 66d2e8b0):
  - total ms: count 16, median ~6552, max 9962 (min 283)
  - srv ms: median 19, max 380
- Heartbeat late lines: 5 in total (first three quoted below). All five fall between 00:56:20 and 00:57:21, during the first match.
  - `Dec 11 00:56:20 ... http heartbeat late gap=1211ms`
  - `Dec 11 00:56:45 ... http heartbeat late gap=1041ms`
  - `Dec 11 00:56:50 ... http heartbeat late gap=1106ms`
- Target of 25 state GETs NOT reached (16).

## Issues
- Phone app went to background around 00:58:13 (UIKit background task). After that no `ludo-net:` lines were logged, even after foregrounding via deeplink and joining room KJP2QQ, so the phone's polling could not be measured after 00:58.
- idevicesyslog stalled (no growth from 00:58 to 01:01) and disconnected/reconnected; restarted twice. A probe at 01:05 captured only 4 lines in 25 s.
- Another idevicesyslog (PID 46863, no -p filter) was already running and was left untouched.
- A CLI mistake: `room join 9BY42D --as H8B` seated H8B in the room, not the phone (match 5e193b17, finished).
- Rooms left in waiting state: one extra room from a double `room create` (KJP2QQ waiting/joined status unverified).
- Matches: 3d2c4969 finished (phone seat forfeited after 2 expires); 66d2e8b0 finished; 5e193b17 finished.
