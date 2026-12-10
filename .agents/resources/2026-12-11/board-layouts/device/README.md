# Ludo Vortex board layouts on iPhone 12 (device capture, 2026-12-11)

Device: W3Dev's iPhone 12 (udid 00008101-001829683400801E), physical device, no simulator.
Build: `bun run ludo:admin -- phone install` (Flutter profile-mode build, bundle app.w3dev.ludo.debug).
All screenshots are PNG, captured with `agent-device screenshot` in session `layouts`.

## Files

- 01-settings-board-layout.png: Settings with the "Board layout" panel visible; Corner Pods selected by default.
- 02-corner-pods-4p.png: Corner Pods, 4-player vs Computer match at start. Player pods in the four corners, dock with "Roll the dice to play" under the board.
- 03-corner-pods-4p-rolled.png: Same match after tapping the die. Bots played; feed shows "Bot 2 had no move".
- 04-pause-menu-board-layout.png: Pause menu in the 4-player match with the compact Board layout picker (Corner Pods selected).
- 05-live-switch-orbit-arena-4p.png: After tapping the Orbit Arena chip and resuming. Picker shows Orbit selected, but the board still draws the Corner Pods design.
- 06-corner-pods-2p.png: Corner Pods, 2-player match. Empty seats shown on the two unused corners.
- 07-orbit-arena-4p.png: Settings set to Orbit Arena, new 4-player match. Board draws the Corner Pods design, not Orbit Arena (no midnight arena, no bottom dice console).
- 08-orbit-arena-4p-rolled.png: Same Orbit-selected match after a roll. Still the Corner Pods design.
- 09-orbit-match-pause-picker.png: Pause menu during the Orbit-selected match. Orbit Arena chip is selected; the board behind it is still Corner Pods.
- 10-orbit-arena-2p.png: Orbit-selected, 2-player match. Still the Corner Pods design.
- 11-vortex-tabletop-4p.png: Vortex Tabletop, 4-player match. Dark tabletop with gold frame, "4P VORTEX" tag, bottom roll/home-run/feed dock. Visibly different from Corner Pods.
- 12-vortex-tabletop-4p-rolled.png: Same match after rolling; Bot 3's turn with a 30s timer.
- 13-vortex-tabletop-2p.png: Vortex Tabletop, 2-player match with empty seats and "2P VORTEX" tag.
- 14-astral-diamond-4p.png: Astral Diamond, 4-player match. Board rotated into a diamond with the human at the bottom point.
- 15-astral-diamond-4p-rolled.png: Same match after rolling; Bot 2 thinking.
- 16-astral-diamond-2p.png: Astral Diamond, 2-player match with empty seats.

## Problems

1. Orbit Arena is not applied to the board. Settings and the pause picker both show Orbit Arena selected, but every Orbit capture (05, 07, 08, 09, 10) draws the Corner Pods design, both for new matches and for the live switch in the pause menu. Corner Pods, Vortex Tabletop and Astral Diamond all render distinctly.
2. Live switch: tapping a chip in the pause menu and resuming did not change the board's design (05).
3. No Quit confirmation dialog appeared; Quit returned straight to the lobby.
4. Stray taps during the run:
   - Once, a tap aimed at the lobby "Store" button (at the top-right, not on any screen I meant to open) happened while the setup sheet was not yet visible. It had no visible effect; the lobby stayed up and no store screen opened. No purchase was made.
   - Once, a tap at the board's centre point (195,422) during a bot turn after rolling. The Pause button had moved, so the tap went to the board. It had no visible effect on my own pieces.
5. The lobby still shows the pre-existing "Resume Pass N Play match: classic - 4 players" button; I did not touch it.

## Steps not completed

- None of the required captures were skipped. All four layouts were captured at 4 and 2 players, plus the pause picker, live switch and final restore to Corner Pods.
- Orbit Arena could not be verified visually (see problem 1).
- The `lobby-settings-button` identifier did not match as a selector, so the lobby Settings gear was pressed by snapshot ref (@e8). The option chips were pressed by label/ref, not by identifier.

## Orchestrator correction (2026-12-11)
The "Orbit Arena not applied" finding above is wrong: 07/08/10 show the Orbit Arena layout (navy arena, "Ludo VORTEX" header, gold bottom dock), distinct from Corner Pods. This first run predates the token/yard restyle (commit 42d943a8); see `../device-v2/` for the current look.
