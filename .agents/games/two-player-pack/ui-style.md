# Thumbfoolery shared UI

Paths are under `apps-games/two-player/src`. Use these instead of per-game copies.

## In-game text (B7, B8)

```tsx
import { GameHint, GameScore, TurnPrompt } from "../../layout";
import { turnText } from "../../shell/seats";

<GameScore label="Goals" value={mine} of={target} data-testid={`score-mine-${seat}`} />
<TurnPrompt data-testid={`status-${seat}`}>{turnText(mode, seat, view.turn)}</TurnPrompt>
<GameHint>Pull back, release to throw</GameHint>
```

| Piece | Where (in the player's own half) | Use for |
|---|---|---|
| `GameHint` | along the player's screen edge | how to act, one short line |
| `TurnPrompt` | top centre, next to the score bar; `role="status"` | whose turn, what just happened |
| `GameScore` | top corner, `corner="left"` (default) or `"right"` | a labelled in-game number |

- Render them inside the seat view. They are pinned to the half's face, clear of safe areas on both
  halves (the top half is rotated, so the same code works there). No parent may be `position:
  relative` between them and the face, or they pin to that parent instead.
- Each is a pill with a dark background and light text, at least 12 px, so it reads on any art. Do
  not recolour the text to something faint. They take no touches.
- A prompt that follows a `GameScore` sibling drops one row below the corner scores.
- A `GameHint` fades after 4 seconds of live play in each round and returns for the round result
  and the next countdown (`data-hints` on the match). `duo-hud--teach` gives a how-to `TurnPrompt` the same
  behaviour. `duo-hud--keep` leaves a hint up, only where it sits in an empty band
  (for example "Red is aiming" for the player waiting on a turn).
- Persistent information never sits on a piece, goal or obstacle: use the margin beside a narrow
  playfield (`duo-hud--side` with `--duo-side`), a band the game keeps clear along the player's edge
  (`duo-hud--foot`), or `duo-hud--inline` in a column layout.
- An empty one is not drawn. Extra props (`data-testid`, `class`, `aria-*`) pass to the `<p>`.
- Keep existing `data-testid` values when you switch a game over. The classes are also usable on
  plain elements: `duo-hud duo-hud--hint|prompt|score` plus `duo-hud--left|right`.
- Never repeat the score bar's match score inside a half. Show a number only when it means something
  else (goals in this round, pins, throws left), and label it.
- Any other in-game text: at least 12 px on screen (mind SVG `viewBox` scaling), with strong
  contrast against what is behind it.

## Seat names (B6)

`shell/seats.ts`. Between friends the names are Red and Blue; against the bot, You and Bot. Never
write "Rival", and never write "You" for a friend match.

| Call | friend | bot |
|---|---|---|
| `sideName(mode, "p2")` | Blue | Bot |
| `opponentName(mode, "p1")` | Blue | Bot |
| `sidePossessive(mode, "p1")` | Red's | Your |
| `sideSays(mode, "p1", "win", "wins")` | Red wins | You win |
| `turnText(mode, viewer, turn)` | "Your turn" or "Blue's turn" | "Your turn" or "Bot's turn" |

`mode` and `seat` are already in `SeatProps`. `seatName(seat)` is always Red or Blue.

## How to play steps (C10)

`GameEntry.steps?: [string, string, string]` in `catalog/entries/batch-*.ts`: goal, control, how to
win, matching `rules/`. The card shows them as a numbered list in place of `rules` (which stays, as
the fallback). Both render under `data-testid="pregame-rules"`, so an e2e test that asserts words
from `rules` needs updating when its game gets steps.

## Home thumbnails (C9)

Put an image at `shell/thumbs/<slug>.webp` (or `.png`, `.jpg`); the card picks it up, cropped to
4:3. Without one it shows the game's initials. Images are bundled into the app, so keep them small
(about 320x240).

## Screens

The page never scrolls; each `.wg-screen` does. On the pre-game card the rules scroll inside their
box when space is short, so Back and Start stay on screen.

## Tab screens and the dock

Games, Favourites, Score and Settings share the floating dock (`shell/Dock.tsx`); the pre-game card
and play do not have it. A tab screen gets its end padding from `.duo-app--docked`. Only `.wg-screen`
scrolling moves the dock. `data-game` marks grid tiles only (rows use `data-row-game`), and a tile
opens through `button.catalog__open` because it also holds a heart.
