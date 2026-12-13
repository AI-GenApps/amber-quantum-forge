# Drop & Fuse — product

## Pitch

A tap-to-drop merge game: drop tiles into five columns, let equal neighbours fuse, and chase chain reactions with a growing combo multiplier.

## Owner decisions (2026-12-13, final)

| # | Decision (owner, final, do not re-ask) |
|---|---|
| O1 | Stack: web, like chess (Vite + Preact 11 + Capacitor 8 on `@web-games/kit`). Delivery: worktrees and a linear gh stack of PRs (base, then one PR per game). Agents merge nothing |
| O2 | v1 scope: full game plus sign-in like chess (Firebase guest, Apple/Google linking), cloud save sync, seeded daily board with a server-validated leaderboard (the server replays the move list with the game core), account deletion, privacy and support pages |
| O3 | No ads, no IAP, no analytics |
| O4 | Offline-first: fully playable with no network; the online UI hides gracefully without env configuration |
| O5 | Originality: do not copy the name, look, art, text or animations of any existing game or brand; never call anything "2048" or "Threes"; original palettes and original celebration effects |
| O6 | Art: Codex image generation first, OpenArt (executor-dezi MCP) as the fallback when Codex output is rejected; commands in `.agents/resources/2026-12-13/merge-games-art-dry-run/README.md`; no stock or downloaded images; no text, logos or watermarks in generated art |
| O7 | Brand: three original store names are proposed; the working name lives only in `apps-games/drop-fuse/src/brand.ts`; the owner confirms the name at the approval gate |
| O8 | TestFlight upload only in mode `testflight` after the owner approves; in build mode nothing is uploaded and no Apple or Firebase resources are created |

## Rules (design of record, G1 may refine and must log any change in `decisions-log.md`)

1. Board: 5 columns x 7 rows. A queue shows the next tile plus a 2-tile preview, drawn from the seeded RNG.
2. Move: tap a column; the next tile drops to the lowest free cell of that column.
3. Fuse: equal tiles touching orthogonally fuse into one tile of the next tier at the landing cell; gravity settles; fusing repeats as a chain reaction.
4. Combo multiplier grows with each link of a chain and resets after the chain ends.
5. Game over when a drop would overflow a column (the column is full).

Core contract: every move is serialisable (`column 0..4`); `applyMove` is pure; the game is fully
determined by `(seed, options, moves)`, which is what the server replays.

## Modes

Classic (endless), Daily Drop (seeded queue, leaderboard).

## Controls

Tap a column or number keys 1 to 5; hold to preview the landing cell.

## Daily board and leaderboard

One shared queue per UTC day; one score per player per day; the server replays the column list. The score is always computed by the server from the replay, never trusted from the client.
A result is accepted for today's UTC date and the day before.

## Look and feel

Palette and theme: Original deep violet and electric lilac with neon-ember accents; tiers drawn as sparks to stars (no numbers copied from any existing game).

Celebrations (merge pops, milestones, game over) are original effects drawn in code, not copies of any existing game.

## Accounts and data

Optional sign-in (Firebase guest, then Apple or Google). Cloud save sync and the daily leaderboard need it; everything else works
offline without it. Account deletion is available in the app and removes the profile, save and leaderboard rows. No ads, no analytics.
