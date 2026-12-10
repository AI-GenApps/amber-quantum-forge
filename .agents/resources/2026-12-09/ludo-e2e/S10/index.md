# S10 kill and relaunch, group G6 round 1

Match: `bb897dc3-7c0f-40e8-b9c1-b4b0d1cf4129` (room DQUMN5, phone seat 0 red vs CLI player G6C seat 1 green). Note: at kill time the phone was on the "Couldn't reach the server" card, not the board (see S8 match C). This is therefore not a clean kill-on-board test.

Steps and evidence:

1. `S10/kill-close-app.txt`: `agent-device close app.w3dev.ludo.debug` failed with "Failed to terminate iOS app".
2. `S10/processes.json`, `S10/ludo-app-info.json`: `devicectl` lookup. The installed bundle `app.w3dev.ludo.debug` runs at pid 7646.
3. `S10/terminate-pid.txt`: `xcrun devicectl device process terminate --pid 7646` (SIGTERM) exit 0.
4. Server state right after the kill: match still active, phone seat's turn deadline 08:42:41 UTC had passed, and by 08:43:49 UTC the server had moved to seat 1 (CLI) with a new deadline.
5. `S10/relaunch-open.txt`: plain `agent-device open app.w3dev.ludo.debug` exit 0.
6. `S10/01-after-relaunch.png` and `S10/02-home-after-relaunch-settled.png`: app opens on the home screen. No resume or rejoin prompt is shown for the active match. Wallet shows 750 coins, level 3 after settling (the first frame showed 0 while loading, not a reset).

Observed behaviour: the app does not offer to resume or rejoin the match on relaunch. The server keeps the match and times out the phone seat.

Recording: not active during S10 (runner restarts stopped it; see `S8/index.md`).
