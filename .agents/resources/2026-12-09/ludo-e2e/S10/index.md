# S10 kill and relaunch (group G6, round 1)

Match: `a903cc13-b7a8-4a2f-8f51-fb5c00bc2882` (room QEQXG3, phone seat 0 red vs CLI player G6A seat 1 green).

Steps:
1. Pre-kill state: match active, board on screen with phone's turn (02-before-kill-board.png). Server: phase awaiting_roll, deadline 10:18:51 (match-show-before-kill.txt).
2. `agent-device close app.w3dev.ludo.debug` failed with "Failed to terminate iOS app" (kill-close-app.txt).
3. Process located via `xcrun devicectl device info processes` (ludo-process.txt): pid 7845, `.../Runner.app/Runner`. Terminated with SIGTERM via `xcrun devicectl device process terminate` at 10:18:22 (terminate-pid.txt).
4. Server while app was dead: match still active, current seat 1 green at 10:18:45 (match-show-while-killed.txt).
5. Plain `agent-device open app.w3dev.ludo.debug` at 10:18:47 (relaunch-open.txt). Screens: 01-after-relaunch.png and 02-home-after-relaunch-settled.png show the home lobby. No resume or rejoin prompt.
6. Lobby wallet after relaunch shows coins 0 and level 1 (02-home-after-relaunch-settled.png), while the lobby before the kill showed 1000 coins and level 3 (S8 screenshots). Not verified whether this is a reset or a load issue.
7. Online menu after relaunch (03-online-menu-after-relaunch.png): Ruleset, Players, Find match only. No resume entry.
8. Server: 10:19:50 deadline for red (phone) passed with no action from the app. At 10:21:07 the match was `finished`, winner order 1 > 0 (match-show-phone-turn-timeout-2.txt). Final board shows all tokens in yard for both seats in the admin view.
9. 04-after-forfeit-home.png: home screen after the match finished.

Behaviour: the app does not offer to resume or rejoin the active match on relaunch, and the phone seat times out and forfeits server side. Room code not shown anywhere after relaunch.
