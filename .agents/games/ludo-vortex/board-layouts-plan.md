# Board layouts (selectable game-board styles)

Owner decision (2026-12-11): the in-match board screen gets four selectable
layouts. **Corner Pods is the default.** The player picks one in Settings
("Board layout") or from the in-game pause menu (switch mid-match).

| Enum value | Name | Mockup source |
|---|---|---|
| `cornerPods` (default) | Corner Pods | `.agents/resources/2026-12-11/board-layouts/template.html` (JS-rendered, see `phone(four)` / `board()`) |
| `orbitArena` | Orbit Arena | `.agents/resources/2026-12-11/board-layouts/codex.html` (`.cx-orbit` phones) |
| `vortexTabletop` | Vortex Tabletop | `.agents/resources/2026-12-11/board-layouts/agy.html` (first direction) |
| `astralDiamond` | Astral Diamond | `.agents/resources/2026-12-11/board-layouts/agy.html` (second direction) |

`gallery.html` in the same folder is the whole published gallery (all
directions, 4-player and 2-player variants). Vortex Club (Codex) was not
chosen.

## Decisions

- **4-player first.** Every layout shows four corner seats. In a 2-player
  match (Red vs Yellow, opposite corners) the layout does not move: the two
  unused seats render as dashed "Empty seat" pods and their yards are dimmed.
- **Rotation.** In online and vs-computer matches the board rotates in
  quarter turns so the local player's yard is bottom-left. Pass-and-play
  never rotates (several people share the phone). Tokens, dice and text stay
  upright. Astral Diamond additionally turns the board 45 degrees into a
  diamond with the local player at the bottom apex.
- **Full restyle.** Each layout has its own skin (board palette, yard and
  track styling, token style, panel/pod styling, background). Everything is
  drawn with Canvas/Flutter widgets; no new raster assets. Corner Pods'
  board/token skin equals the current look so existing goldens stay valid.
- **Persistence.** Stored in `LudoSettingsStore` under key `board_layout`
  (enum name); unknown/missing value means `cornerPods`.
- **Verification.** Widget tests for all 4 layouts x 2/4 players, then
  iPhone screenshots of each layout in a local vs-bot match, committed under
  `.agents/resources/2026-12-11/board-layouts/device/`.
