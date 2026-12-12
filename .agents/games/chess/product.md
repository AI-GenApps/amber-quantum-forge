# Chess — product

Public name "Chess". Portrait-first and desktop-ready. Offline modes (vs AI, pass-and-play, puzzles,
daily) need no account and make no network call. Online play (epic 26) uses a guest account and the
network, and only in the online screens.

> Epic 26 (2026-12-11) supersedes the epic 25 "offline only, no accounts, no network, no clocks"
> scope: Chess gains the "Shatranj Royale" look, clocks with time controls, board-turning
> pass-and-play and server-authoritative online multiplayer. See `decisions-log.md` (E26-1 to E26-15)
> and `tasks/epics/26-chess-release/`. Sections below marked "epic 26" describe the target behaviour
> built by milestones M1 to M6; unmarked text describes the shipped v1 until those land.

## Pitch and tone

Classic chess in the "Shatranj Royale" look (epic 26): deep indigo ground, saffron accents, an ivory
and jade board in a gold lattice frame, Cinzel display type, Inter body text and JetBrains Mono clocks
(the v1 walnut-and-ivory studio look is replaced in M1). Play a calibrated local opponent, hand the
phone to a friend, play a stranger or a friend online, learn tactics with 60 curated puzzles, and keep
a one-minute daily puzzle streak. Clocks are always optional: untimed is a first-class choice and a
game without a clock waits as long as the player wants. There are no ads. The only other pressure is
the optional daily streak, softened by a weekly freeze.

## Rules (exact, FIDE, implemented in `chess-core`)

- Board: 8 x 8, squares `a1` to `h8`, White moves first. Standard start position, or any legal FEN.
- Pieces move as in FIDE chess: pawn (one step, two from the start rank, diagonal captures, en passant,
  promotion to Q, R, B or N on the last rank), knight, bishop, rook, queen, king.
- A move is legal only if it does not leave the mover's king attacked.
- Castling: both sides, short and long, only when king and rook have never moved, the squares between
  are empty, and the king is not in check, does not pass through an attacked square and does not land
  on one. The UI move for castling is the king moving two squares (or tapping the rook).
- En passant: available for exactly one move after a double pawn push.
- Check, checkmate (no legal move while in check) and stalemate (no legal move, not in check, draw).
- Automatic draws (no claim step): threefold repetition (same placement,
  side to move, castling rights and en passant file three times), 50-move rule (100 half-moves
  without a pawn move or capture), insufficient material (K vs K, K+B vs K, K+N vs K, K+B vs K+B with
  bishops on same-colour squares).
- Notation: SAN with disambiguation, `+` and `#`, `O-O` and `O-O-O`, `=Q` promotions. FEN import and
  export (6 fields, validated: one king each, no pawns on ranks 1 and 8, side not to move not in check).
  PGN export (seven tag roster plus `FEN`/`SetUp` when needed, move text, result) and PGN import of a
  single game with optional comments and variations ignored.
- Undo: unlimited takeback inside a game; the engine keeps a full history of positions.

## Modes

| Mode | Clock | Network | Behaviour |
|---|---|---|---|
| Play vs AI | Optional (default none) | No | Choose side (White, Black, Random), one of 5 opponents and a time control. Moves are made by tap-tap or drag. The AI answers after a short cosmetic delay (300 to 900 ms by tier, injected so tests use zero). Autosave after every move |
| Pass-and-Play | Optional (default 10+0) | No | Two humans on one device. The board turns to face the player to move (setting "Turn board to face player", default ON, toggle on the setup screen); a face-to-face option keeps the board fixed and rotates the top player's panel 180 degrees. Clocks per the chosen time control, a pause button (stops clocks, hides the board), no hint button, capitalised turn banner ("White to move"). Never rated |
| Online (epic 26) | Server clocks, any time control | Yes (guest account) | Quick match per time control inside a rating window, private room with a 6-character code and an invite link, rematch. Server-authoritative moves validated with `chess-core` and server-authoritative clocks. Elo rated and casual games. Preset-phrase chat only. Realtime over WebSocket with HTTP polling fallback |
| Puzzles | None | No | 60 curated puzzles in 4 chapters (`content-plan.md`). The player moves the side to play; the opponent's replies are played automatically |
| Daily Puzzle | None | No | One puzzle per local date, selected on device from the date seed, with a streak and a 30-day archive |

### Time controls (epic 26)

Presets (base minutes + increment seconds): bullet 1+0 and 2+1; blitz 3+2 and 5+0; rapid 10+0 and
15+10. Custom: minutes 1 to 180, increment 0 to 60. Untimed ("No clock"). The same set is offered in
vs-AI, pass-and-play and online quick match. The increment is added after each move. A player whose
time reaches zero loses on time, unless the opponent has insufficient mating material, which is a
draw (FIDE). Clock state is saved with the game and survives a reload (save schema 2). Offline clocks
use local time; online clocks are decided only by the server and the client interpolates between
server `clock` frames. PGN carries a `[TimeControl]` tag.

### Online play (epic 26)

- **Identity**: Firebase anonymous sign-in plus a nickname (3 to 20 characters, validated on the
  server). Guest play is the default; optional "Save your profile" links Sign in with Apple or Google
  to the same Firebase user (epic 27: same rating and history on any device, in-app deletion). The Firebase ID token is exchanged at `POST /api/auth/exchange` for
  an API JWT used as a Bearer token.
- **Matchmaking**: a ticket per time control; the rating window widens over time; only the same time
  control is paired. Private room: 6-character code, invite link (`?room=CODE`), join by code.
- **Authority**: the server validates every move with `chess-core`, owns the clocks and the result,
  ignores a duplicate `clientMoveId`, rejects a stale `expectedSeq` and credits at most 300 ms of
  client-reported think time per move. Abort is allowed before both sides have moved. A timed-out
  opponent can be claimed; a sweep also applies timeouts.
- **Ratings**: Elo, K 32 while provisional (under 30 games) then 20; rated games only; aborted games
  are unrated; casual games never change the rating. This online rating is separate from the local
  vs-AI rating.
- **Chat**: preset phrases only (enum ids), no free text.
- **Realtime**: WebSocket on a Vercel Function (`upgradeWebSocket()` from `@vercel/functions`), Postgres
  as the source of truth, Redis Streams for cross-instance fan-out and a presence sorted set (heartbeat
  5 s, stale 30 s). The connection closes at the function max duration; the client reconnects with
  backoff 1 s doubling to 30 s and rejoins with its last event seq so the server replays missed events.
  Without `REDIS_URL` the server broadcasts in-process and clients poll over HTTP.
- **Privacy**: online play sends an anonymous id, the nickname, moves and the rating. Offline modes send
  nothing. Network code lives only in `src/online/**`.

### Online client (M5, `apps-games/chess/src/online`)

- **Sign-in**: the Firebase JS SDK is loaded lazily (`import("firebase/app")`) the first time the lobby
  needs a token, so offline play never loads it. Config is `VITE_FIREBASE_*` (public web config) plus
  `VITE_API_BASE_URL`; `.env.example` is committed, `.env.local` is gitignored. Without them the lobby
  says online play is not set up in this build. The session (access token, refresh token) is kept in the
  save adapter under `chess.online.session`, refreshed 5 minutes before expiry, and a failed refresh
  falls back to a fresh anonymous sign-in. A 401 triggers one renew and one retry.
- **Nickname**: asked once while the server still holds the generated `PlayerNNNN`; 3 to 20 characters,
  checked on the client with the same rule as the server, changeable from the lobby.
- **Lobby**: profile card (rating, provisional), games in progress (continue), a rated toggle, six
  quick-match buttons (the time presets) with a searching sheet and cancel, "Create private room" (any
  time control including custom and none, casual by default), join by code or pasted invite link, and the
  `?room=CODE` deep link (opens the lobby with an invite card after boot; the parameter is removed from the
  address).
- **Room**: the host sees the code, Share invite (Capacitor Share, `navigator.share`, else clipboard)
  and Copy code; leaving cancels the room. A guest sees why a join failed (not found, full or closed, own
  room).
- **Game screen**: the same board and panels as offline. Clocks are the server's numbers aged by local
  elapsed time; the client never flags a player, it only asks the server when a clock reads zero. Moves
  are shown at once and rolled back with a message if the server rejects them (illegal, stale, not your
  turn, ended); a move waiting through an outage is re-sent with the same `clientMoveId`. A banner shows
  connecting, reconnecting, polling, or "opponent disconnected" with their remaining time. Resign, offer
  draw (accept or decline an offer), abort (until both have moved), preset chat (10 phrases), rematch
  (offer or accept), share PGN. Leaving a running game asks first; it stays in "games in progress".
- **Result sheet**: result and reason, rating after and change for rated games, "No rating change" for
  casual and aborted ones, rematch, new opponent, share, home.
- **Connection**: WebSocket with the token in the `bearer.<jwt>` sub-protocol (query token if the
  handshake never completes), ping every 15 s, backoff 1 s doubling to 30 s, rejoin with the last seq,
  server recycle (4000) reconnects at once, refusals (4400, 4401, 4403, 4404) stop for good, and after 3
  failed attempts HTTP polling runs while retries continue.

### Play vs AI details

- **Opponents**: Pip Marlowe (Novice), Odette Vance (Club), Ravi Okafor (Tactician), Ingrid Solheim
  (Candidate), Dame Cordelia Hart (Master). Parameters and books are in `content-plan.md`.
- **Hints**: (vs AI only; pass-and-play and online have no hint button) three per game, each shows the AI's best move as an arrow. Using a hint makes the game
  casual (unrated, still counted in win/draw/loss).
- **Takebacks**: unlimited undo of the player's last move and the reply together. Any takeback makes the
  game casual.
- **Resign**: ends the game as a loss (two-step confirm). **Offer draw**: the AI accepts when its search
  score (from its side) is at most 40 centipawns at move 30 or later, else declines with a short line.
- **Game end** (flag results in epic 26: "Time" reason, and a draw by timeout against insufficient material): result sheet with result reason, rating change (rated games), move count, Rematch /
  New game / Share PGN / Home. The finished game is stored in History (last 30 games).
- **Rated** means: against the AI, no hint used, no takeback used. Only rated games change the rating.

### Puzzles

- **Objective types** (the checker is objective-based, so any move that keeps the forced objective is
  accepted, not only the authored line): `mate-in-n`, `win-material-in-n` (net gain of at least the
  stated centipawn value after the forced line), `promote-in-n`, `stalemate-in-n`, `hold-draw-in-n`.
- **Wrong move**: the piece slides back, a soft message names nothing, the move is counted in
  statistics but costs no stars. Attempts are unlimited.
- **Hint**: first hint highlights the piece to move, second hint draws the arrow. Each hint counted.
- **Stars**: 0 hints = 3, 1 hint = 2, 2 or more hints = 1. Best result per puzzle counts. Replaying is
  allowed and never lowers stars. Solutions reveal ("Show solution") counts as 2 or more hints.
- **Chapters** unlock by total stars (see `economy.md`). Inside an unlocked chapter every puzzle is open.

### Daily and archive

The daily puzzle is deterministic for a date and the same for everyone on that date (generator version
`ch-daily-1`, rules in `content-plan.md`). The 30 previous dates are playable from the Archive; archive
solves count in the daily statistics and keep their own best stars and time, but never change the streak. Daily and archive
solves never add to the total stars used for unlocks (they replay the 60 puzzles), only to the daily
statistics and medallions. The in-progress daily position is saved.

### Sharing

"Share result" after a daily or archive solve and "Share PGN" after a game use the kit share helper
(Capacitor Share, then `navigator.share`, then clipboard). Daily text format (sample):

```
Chess Daily 2026-12-10
3 stars  0:42
Mate in two
Streak 7
```

One star reads `1 star`. The streak line appears only when the streak is above 0. No URL, no spoilers (the solution is never in the text). PGN share sends the PGN text.

## Screens (16)

Epic 26 adds an **Online lobby** (quick match, create room, join by code), an **Online game** (server clocks, connection banner, draw, abort, rematch, preset chat), a nickname setup step, and a time-control picker on the vs-AI and pass-and-play setup screens. Screens are restyled in Shatranj Royale with a two-column desktop layout (board left; players, clocks, move list and actions right) from 900 px wide.

1. **Boot**: fonts and images preload with progress, save load, then Home or Onboarding. Never blocks on missing art.
2. **Home**: title, Play (vs AI), Play online (epic 26), Pass-and-Play, Puzzles, Daily card (streak flame, solved tick), Statistics, History, Settings, How to play.
3. **Play setup**: opponent carousel (5 portraits with strength label and bio), side, start.
4. **Game**: board, captured-piece trays, move list (SAN), turn and check banner, Undo, Hint, Flip, Resign, Draw, menu.
5. **Result sheet** (overlay on the game screen): result, reason, rating change, actions.
6. **Chapters**: four cards with stars, solved count, lock state.
7. **Puzzle list**: 15 puzzles of a chapter as numbered buttons with stars.
8. **Puzzle**: board, goal line ("White to play, mate in 2"), Hint, Restart, Show solution, Next.
9. **Daily**: today's puzzle summary, streak, freeze status, medallion, Play or Continue.
10. **Archive**: 30-day list with tabs "To play" and "Completed".
11. **Statistics**: rating, win/draw/loss per difficulty, puzzles solved and stars per chapter, dailies solved, streaks, best times.
12. **History**: last 30 finished games; open one to replay it move by move, export PGN.
13. **Settings**: sound, music, haptics, reduced motion, high contrast (kit settings) plus board theme, piece set, show legal moves, show coordinates, turn board to face player in pass-and-play (default ON; also on the pass setup screen), confirm moves (off by default), auto-queen (off by default), reset progress (two-step confirm).
14. **How to play**: pages The board and pieces, Special moves, Check and ending, Notation, Puzzles and stars, Daily and streak.
15. **Onboarding**: welcome card plus two guided boards (see below).
16. **About and licences**: version, fonts (OFL), audio (CC0, with sources), and the data statement: offline modes collect nothing; online play sends an anonymous id, nickname, moves and rating (epic 26).

Overlays: pause sheet, promotion picker, resign and restart confirms, chapter-unlocked celebration,
theme-unlocked toast, streak-freeze-used toast.

## Board and pieces

The board and the pieces are drawn in SVG by code (no raster board), crisp at every size. The default
is the "Shatranj" board (ivory and jade inside a gold lattice frame, saffron legal-move rings, violet
selection, gold last-move squares) with the "Royale" pieces (Staunton silhouettes with Indo-Persian
touches: ogee domes, lotus plinth, gilded accents). The original walnut-ivory, felt-parchment,
slate-brass and midnight-study boards and the ivory-ebony, boxwood-rosewood, brass-ink and glass sets
stay selectable. Square size is as large as the viewport allows (a 8 x 8 board fits a 320 px wide
viewport at 40 px per square minimum). Four board themes and four piece sets (`economy.md`). Last move
is highlighted on both squares, check puts a soft ring around the king, legal destinations show dots
(rings for captures). Pieces animate along the move (120 to 220 ms), skipped under reduced motion.
Coordinates a to h and 1 to 8 can be shown on the board edge.

Raster art (epic 26 M6, all accepted): the Home key art, four room backdrops (studio for Settings, Statistics,
History and About; parlor for Play setup and Game; library for chapters 1 and 2 and Puzzles; tournament for chapters
3 and 4 and Daily), five opponent portraits (setup carousel, game banner, result sheet) and the daily medallion
are WebP files in the bundle, each with a code-drawn fallback. The app icon, splash and the store feature graphic come
from the accepted icon and feature-graphic masters (`assets-index.md`).

## Controls and navigation

Touch first (pointer events, `touch-action: none` on the board, no scrolling during a drag). Tap a
piece, then a destination; or drag a piece to a destination; a drop on an illegal square returns it.
Keyboard for desktop browsers: arrow keys move the focus ring over squares, Enter or Space selects and
moves, `U` undo, `H` hint, `F` flip, `Escape` pause or deselect. Android back: closes the topmost sheet,
else pops the screen, else asks before exiting from Home.

## Onboarding

First launch only (flag in the save): a welcome card, then two guided boards outside the campaign:
"Move a piece" (a rook to a highlighted square) and "Give checkmate" (a back-rank mate in one). Each
step has a highlighted target and one short sentence; a Skip button is always visible. How to play
stays reachable from Home and the pause sheet. Replaying onboarding is a Settings row (it returns to Settings).
The guided board accepts only the target move; the piece and an arrow to the target are highlighted.

## Progress and save

Versioned save (`chess.save`, schema version 1, 2 from epic 26 M2 for clocks and pass-and-play settings, namespace `games.chess`): settings, rating and
per-difficulty statistics, puzzle stars and best times, daily and archive results, streak and freeze
state, unlocked cosmetics and selected themes, the game in progress (initial FEN, move list, options,
hints and takebacks used, AI seed), the last 30 finished games as PGN, onboarding flag. Written through
the kit save helper (Capacitor Preferences on device, `localStorage` on web) with migrations and a
safe fallback on corrupt data. The offline save never leaves the device; online matches live on the server (Postgres) and only the guest sign-in session is kept locally.

## Accessibility

- **Contrast**: text at least 4.5:1, board squares versus pieces at least 3:1, asserted by a token
  contrast test for every board theme and piece set.
- **Hit areas**: every button, toggle and tab at least 44 x 44 css px; board squares at least 38 css px
  on a 320 px wide viewport (tap-tap input avoids small drag targets).
- **Colour is never the only cue**: last move, check and legal-move marks use shape (dots, rings,
  corner brackets) and the high-contrast setting thickens them; pieces differ by silhouette and fill.
- **Reduced motion**: the kit setting (or the system preference) removes piece tweens, the win flourish
  and parallax; state changes still show instantly.
- **Screen readers**: the board is a grid with per-square labels ("e4, white pawn"), a polite live
  region announces moves ("Knight to f3"), check, the result and puzzle feedback, and every control has
  an accessible name. Focus is trapped in open sheets and restored on close.
- **Text size**: layouts survive 130% font scaling without clipping.
