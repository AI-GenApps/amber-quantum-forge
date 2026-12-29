# Room game stage: board always visible, game-first layout

Status: in progress. Approved by the user 2026-12-29. Target: `main`, production `games.w3dev.app`.
Mockup (approved for Chess): `mockup.html` in this folder.

## Problem

- The room screen stacks up to seven rows of lobby UI over the game (43% of the user's screen).
- When a player drops, the board is replaced by a lobby. For server tables, `rosterFor`
  (`apps/duo-worker/src/party-state.ts`) omits `table` unless playing/result, and `Party.tsx` only draws the
  board in those phases. For WebRTC games, `Interrupted` keeps the board during the drop, but the
  reconnect handshake sets `Lobby.status = "lobby"`, which swaps it for `RoomControls`.
- Hiding the tab pauses the match for everyone. A 30 s absence deletes the match or the room.

## A. Match lifecycle

1. From match start to result, the board stays mounted. Only leaving the room or choosing another game
   removes it. Drops, pauses, countdowns, results and errors draw over it. This includes a reload, and a
   seat or room expiring: keep the last board with a clear ended message and next actions.
2. Server tables (the 14 in `tables`): a drop or a hidden tab does NOT pause. Phase stays `playing`; the
   remaining player can still move, and the absent player gets the current state on return. A move in
   flight while a drop bumps the revision must not be silently lost.
3. Snakes & Ladders and the 89 WebRTC games: freeze on a drop or hidden tab, then resume automatically
   with a 3-2-1 countdown when everyone is back. No Resume taps after a drop.
4. A deliberate pause (menu in a live game) says who paused; either player can resume, same countdown.
5. Grace is 5 minutes for guests and host, server and client together (`party-state`, `party.ts`,
   `session.ts` reconnect window, `lobby.ts` deadline). Survives Durable Object eviction.
6. After 30 s away, the waiting player is offered: keep waiting, choose another game (host), leave;
   host can also remove the absent player.
7. Rematch and result are an overlay on the board, never a lobby screen.
8. Clients cached before the deploy must still parse the roster (schemas are strict): no new required or
   unknown fields for old clients. Hidden information (poker, fleet-hunt, card games) stays per seat.

9. Recovery gaps confirmed at 8728350e (needed for 1-5 to hold):
   - A returning client is closed with terminal 4003 if its old socket is still registered; the client then
     forgets its credentials. A valid secret must take over the seat, and the old socket's late close
     must not mark the member away.
   - `Session.connect` has no deadline for open/auth/first roster. Add a bounded one on first join and
     reconnect, with retry.
   - TURN credentials: 8 requests per seat for the room's lifetime, and the client caches one response for
     the session. Use a rolling limit that still prevents abuse, and refresh before expiry.
   - Host resume needs a `.state` snapshot written only on `pagehide`. Save on state changes and when
     hidden; server tables must resume without a snapshot, since the server holds the match.

## B. Game stage layout

1. While a match exists the screen is only: friend bar, game stage, your bar. No room header, game title,
   score row, seat pills or duplicate turn text. One turn indicator, in the bar of whoever is to move.
2. Bars are about 46px, touch targets at least 44px. Friend above, you below. A bar has avatar, name,
   seat colour, score where the game has one, and status (Reconnecting..., Paused).
   Seat colour equals the piece colour in the active theme. If the profile name is the default "Player",
   show Sun/Star.
3. A menu button opens a bottom sheet: back to game, how to play, room scores, choose another game,
   invite/requests, leave or close room. It pauses live games but not server tables.
4. The stage takes all remaining space. Each game fits it by its own shape; no generic aspect ratio is
   forced and no game is stretched. Games that already draw turn text or scores must not show them twice.
5. 3-5 players (Poker, Snakes & Ladders): one compact row of players instead of two bars.
6. A disconnect changes only the bar's contents. The stage must not move or resize by a pixel.
7. Notifications never cover the board's play area for longer than a brief toast; no overlap with bars'
   controls. Join approvals must never be evicted by later toasts (`notifications.ts` keeps the newest 4)
   and stay reachable inline in the lobby and in the menu.
   Repro (store level, use as a regression test): `notify({id:"approval", persistent:true, ...})`, then
   `notify({text:"Copied"})` four times; `getNotifications()` no longer has "approval". `usePartyAlerts`
   only republishes when `pendingKey` or `canApprove` changes, and `Requests` renders nothing in the lobby.
8. Works at 320x568, 390x664, 390x844, 430x932, landscape phone, tablet and desktop, with safe areas, all
   five themes, reduced motion, and in the Capacitor app. One-phone (split screen) play must not change.

## C. The other 103 games

`assessment.md` in this folder records how every game fits the stage and what each needs.

## Rules for all agents

- Work in this checkout on `main`. Never create a branch or worktree, never commit or push: a separate
  agent owns git. Other agents share the checkout: touch only your files, never revert others' edits.
- Read the root `CLAUDE.md` and `.agents/skills/two-player-game-design`. No new dependencies.
- Never weaken or skip a test. Update tests that assert the old lobby text to the new behaviour.
- Cold Chess JS stays under its existing 100 KB budget test.
- Do not spawn subagents. Report exact commands run and their real results, including failures.

## Stage contract

- Branch on `SeatProps.online === true`. Both room seats use one upright `.duo-face--online` inside the same upright pointer zone. The real `seat` still selects the authorized view. `size` is the available CSS pixel rectangle after insets and bars. Use the same local geometry for drawing and input. Keep the one-phone path unchanged.
- For pairs use `stageInfo(match.slug, match.state?.view)` from `online/stage.ts`. It returns `turn` (p1, p2 or null) and `scores` (p1/p2 numbers or null). Map p2 to the actual guest seat. For server tables use `table.turn` and `stageInfo(table.game, table.view).scores`. For Snakes use `board.turn`. Poker chips and Snakes positions stay in their views. Omit turn outside live play. Never pass match wins as points.
- `TurnPrompt` removes standard turn phrases while preserving check, forced boards and instructions. `GameScore` yields to mapped bar scores. Keep resources, attempts, timers, role and wind. Custom score owners must omit duplicated totals online for both Dice Sheets, Common Symbol, Shield Fleet (keep blocks), Crab Volley and Star Catcher. Other embedded totals stay in the game unless also moved into the mapping.
- Run `bun run e2e stage.spec.ts` in apps-games/two-player. The fixture reserves 46px at each end and checks game content for both seats. Update its playfield selector if the renderer changes.

## Per-game batch rules

- Read `assessment.md` (your rows, your shape's rule, shared changes) and the stage contract above.
- Edit only your games' folders in `two-player-shared/src/games/*`, their own tests, and, only when a public
  field is truly missing from the view, that game's folder in the two-player core package. Never edit
  `online/`, `layout/`, `styles/`, protocol or worker files: report the need instead.
- Online only: branch on `online === true`. One-phone and bot play must stay pixel-identical; prove it with
  before/after captures of the one-phone view.
- Shared-field games draw the whole field through one camera, own end nearest the player, rival shown,
  drawing and pointer input using the same transform, and the legal input region unchanged. Never mount a
  second interactive Seat. Rules, physics and fairness do not change.
- Never reveal information the seat is not already sent and allowed to see. If a view gains a field, a peer
  on the previous build may not send it: handle it missing.
- Keep targets at least 44px where the board allows, nothing clipped or overlapping at 320x568, 390x664,
  390x844 and 844x390, both seats.
- Add behaviour tests: input mapping (a touch lands where it is drawn, for both seats) and that required
  content is visible. Play several moves or a full round in a browser harness, not one static frame.
- Run e2e with your own port: `E2E_PORT=<port> bun run e2e stage.spec.ts`. Look at your captures.

## Landscape phone guidance

During live online play, tall fields display “Turn your phone upright” in a free side margin on coarse-pointer landscape phones. The hint passes touches through, never changes the field dimensions, and disappears on rotation, pause, menu, result or notification. A screen reader receives one polite announcement per mounted game. The hint has no animation or orientation lock. Local split-screen play is unchanged.

The `uprightHint` mapping beside the stage shapes covers 42 games. It excludes the adaptive scenes Cab Dash, Reel Race and Rag Kick and the circular Sushi Snatch board from the P and D groups. Placement accounts for side scores and controls. The landscape tests cover live rotation, taps, unchanged board bounds, Chess, a tablet and a short desktop window.
