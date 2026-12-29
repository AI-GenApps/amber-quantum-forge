# Lobby, settings, scanning and saved rooms

User feedback from testing on two devices, 29 December 2026. Mockup: `mockup.html` (five screens).

## Part 1: clear requests, build now

1. **Statistics:** remove the "Share two-phone statistics" switch. Statistics are on by default on the web, as the user asked. Keep the current limits (web staging and production only, never in the mobile build; no invites, names or moves). Update `public/privacy/index.html` so it no longer says "with your permission" or mentions the switch. Remove dead consent code and its old storage key.
2. **Settings:** a short menu, not a long page. Rows: profile and passkey, Appearance (shows the current theme), Performance (frame rate), then the Sound, Haptics and Reduced motion switches, then privacy and help. Appearance, performance and profile open their own subpages; back returns to the menu. The play-mode panel (`Mode`) keeps a sensible place. No theme picker on the first screen.
3. **Scan QR:** opens a full-screen camera with a clear square, close button, "Paste a link" and a light switch where supported. Handle permission denied, no camera, a wrong code (short message, keeps scanning), back gesture, rotation and stopping the camera on every exit. Joins on its own after a good scan.
4. **Join request:** a pop-up on the host's phone wherever they are in the room, replacing the inline "9736 Approve" row. Shows the joining player's name and icon if known, the 4-digit number, "Let them in" and "Decline". Handles several requests one after another, and requests that arrive during a game (a small non-blocking notice, then the pop-up after the match).

## Part 2: approved by the user on 29 December 2026

**Lobby redesign** (mockup screen 1): title with the players' names, one head-to-head score card (big score, draws, last results, link to history), a clear "Play <last game> again" button, then the game picker with search and filters, and inviting another player as a secondary action. The text list of wins, losses, draws and streaks goes away. Rooms of 3-5 players show a compact ranking instead of head-to-head. History opens as a sheet. Readable in all five themes and at 320x568.

**Saved rooms** (mockup screen 4):
- The server keeps the room, players, scores and history until nobody has played in it for 90 days. Disconnecting never deletes it.
- "Your rooms" on each device reopens a room with no new code, approval or sign-in.
- A passkey is optional and brings the rooms back on a new phone or after clearing the browser.
- Unfinished server-table games (Chess, Poker and similar) continue days later. For fast phone-to-phone games only the scores are promised.
- Leaving and deleting a room are separate, explicit actions.

Ship in small steps, saved scores and longer room life first. Detailed plan: `saved-rooms.md`.
