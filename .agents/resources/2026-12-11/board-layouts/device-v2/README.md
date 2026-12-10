# Ludo Vortex board layouts on iPhone 12 (device-v2)

Device: W3Dev's iPhone 12, app.w3dev.ludo.debug (profile build installed by `bun run ludo:admin -- phone install`).
Session: layouts2. Screenshots are full-screen device captures (1170x2532).

## Files

| File | Layout | Match | What it shows |
|---|---|---|---|
| 01-corner-pods-4p.png | Corner Pods | vs Computer, 4 players, start | Four corner pods (Bot 1 top-left, Bot 2 top-right, You bottom-left, Bot 3 bottom-right) with the status row above and below the board. Gold roll button in the bottom dock, "Roll the dice to play". All tokens still in their yards. |
| 02-corner-pods-4p-rolled.png | Corner Pods | 4p, after first roll | Bot pods show their last-roll dice. Status "Bot 3 had no move, your roll". Our roll (4) did not bring a token out. |
| 03-corner-pods-4p-track.png | Corner Pods | 4p, after a 6 | One red token is on the track at its start square, sharing that cell with a blue bot token. Status "You brought a token out, your roll". |
| 04-corner-pods-2p.png | Corner Pods | vs Computer, 2 players | Bot 1 top-left and You bottom-left, with dashed "Empty seat" pods on the right. The two empty quadrants are grey. |
| 05-orbit-arena-4p.png | Orbit Arena | 4p, start | Navy/midnight background with a "Ludo VORTEX" header and "FULL TABLE 4 PLAYERS / VS COMPUTER" line. Player cards are top and bottom with "0/4 home" counters. Board uses pentagon-studded jewel tokens. Gold bottom dock "Roll the dice to play, TAP THE DIE TO ROLL" with a 27s timer. This is clearly a different layout from Corner Pods. |
| 06-orbit-arena-4p-rolled.png | Orbit Arena | 4p, after roll | Taken right after my roll. Bot 2 "had no move", Bot 3 is highlighted as thinking (30s timer), and the blue seat is outlined. Our card reads "You, RED" with a last-roll die and "Waiting". Gold dock says "Bot 2 had no move, waiting for Bot 3". |
| 07-orbit-arena-4p-track.png | Orbit Arena | 4p, after a 6 | A red token is on the track at the red start cell (left side), next to the red home. One red yard slot is now an empty ring and the other three tokens are still home. Status "You brought a token out, your roll". |
| 08-orbit-arena-2p.png | Orbit Arena | vs Computer, 2 players | "2 PLAYERS" header, Bot 1 card and "Empty seat" cards for the other seats. Dock says "Roll the dice to play". |
| 09-vortex-tabletop-4p.png | Vortex Tabletop | 4p, start | Dark navy table with a gold rim and "4P VORTEX" pill. Dice and token dock at the bottom: "YOUR TURN", HOME RUN panel (0/4 per colour) and FEED panel, plus a gold TAP TO ROLL button. Tokens are gold-based cones with dashed rings. |
| 10-vortex-tabletop-4p-rolled.png | Vortex Tabletop | 4p, after roll | Bot 1 and Bot 2 cards show last-roll dice. FEED shows "Bot 3 had no move, your roll". |
| 11-vortex-tabletop-4p-track.png | Vortex Tabletop | 4p, after a 6 | A red token is on the track next to its start. Feed says "You brought a token out, your roll". A green bot token sits at the very top edge of the board (see problems). |
| 12-vortex-tabletop-2p.png | Vortex Tabletop | vs Computer, 2 players | "2P VORTEX" pill, Bot 1 and "Empty seat" cards. The two empty home areas are dimmed. Dock is the same as 09. |
| 13-astral-diamond-4p.png | Astral Diamond | 4p, start | The board is rotated 45 degrees into a diamond, with "You" at the bottom point (red home). Bot 2 is at the top, Bot 1 left, Bot 3 right. Bottom has a "Roll the dice to play" bar with 0:27 timer and a "ROLL REACTOR" die card. PULSE and LAST ROLLS panels on the sides. |
| 14-astral-diamond-4p-rolled.png | Astral Diamond | 4p, after roll | Status "Bot 2 had no move". Our card reads "WAITING" with "LAST ROLL 5", and the reactor shows "WAIT". Bot 3 is highlighted as thinking. |
| 15-astral-diamond-4p-track.png | Astral Diamond | 4p, after a 6 | A red token is on the track just outside the red home at the bottom-right diagonal. Feed says "You brought a token out, your roll". |
| 16-astral-diamond-2p.png | Astral Diamond | vs Computer, 2 players | "Empty seat, 2P MODE" cards at top and right, Bot 1 on the left. Only the red and green homes are filled. The 2p label appears in the PULSE panel as 0/8. |

## Layout check summary

- Corner Pods: pods at the four corners, one dock under the board. Renders as expected in 4p and 2p.
- Orbit Arena: navy background with a "Ludo VORTEX" header and a gold bottom dock. Not the same as Corner Pods.
- Vortex Tabletop: sculpted dark table with a gold rim and a curved gold dock with HOME RUN and FEED panels.
- Astral Diamond: rotated diamond board with a roll reactor card at the bottom.

## Problems observed

1. Vortex Tabletop, 11-vortex-tabletop-4p-track.png: a green bot token is drawn at the very top edge of the board frame, on the outer track row above the grid. It may be on or just outside the track, not clearly inside a cell. Worth a visual check.
2. Astral Diamond, 13/14/15/16: the diamond's left and right points reach within about 6 px of the screen edges, with no side gutter. There is also a darker band below the bottom roll card (about the bottom 100 px). These are minor layout issues.
3. Corner Pods, 03: a red token and a blue bot token occupy the same red start cell. This is probably a legal shared safe cell, not a rendering fault.
4. Mid-animation glitch seen once (not saved to this folder): one probe frame during Corner Pods 4p showed the track cells blank while tokens were still drawn. The next frames rendered correctly. Probably a transient transition frame, but it was seen once.
5. No overflow stripes, clipped text, or crashes were seen in the saved screenshots. Status text wraps cleanly in the Orbit and Vortex docks.

## Steps not completed or caveats

- Astral Diamond 2-player match (16): the 2p screen was captured as intended. The Quit I pressed afterwards did not register cleanly, and the next screen was a 4-player Astral match (not one I had started on purpose). I quit that from the pause menu and then set the layout back to Corner Pods. The extra 4p match is not in the saved files.
- During Corner Pods 4p, the saved "Resume Computer match: classic - 4 players" button was on the lobby at start. I started new matches instead of resuming it. The effect on the saved match was not checked.
- One lobby tap intended for the Computer button may have landed on Store (lobby ref @e9). The screen afterwards was the lobby, with no Store screen visible. No purchase was attempted.
- Orbit Arena and Vortex Tabletop: the second roll sequence sometimes ran while the bots were taking turns, so some roll presses were ignored (the roll button was disabled). No state change was caused by those.
- Board layout was set back to Corner Pods at the end (confirmed in Settings with the Corner Pods option selected).
